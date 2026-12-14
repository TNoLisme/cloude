import {
  ApiError,
  type ApiClient,
  type ResponseMeta,
} from "../../../shared/api/client";
import {
  createTransferApi,
  transferInputSchema,
  type TransferChallenge,
  type TransferInput,
} from "./transfer-api";
import {
  readTransferStatus,
  isTransferReference,
  type TransferStatus,
} from "./transfer-status-api";
import { type TransferRecoveryGate } from "./transfer-recovery";
import { verifyTransactionPin } from "../../auth/v1/transaction-pin-api";

type Phase =
  | "idle"
  | "admitting"
  | "submitting"
  | "challenge"
  | "verifying"
  | "unknown"
  | "completed"
  | "failed"
  | "rejected"
  | "blocked";
export type TransferState = {
  phase: Phase;
  message?: string;
  code?: string;
  challenge?: TransferChallenge;
  challengeUsable?: boolean;
  reference?: string;
  receipt?: TransferStatus;
  meta?: ResponseMeta;
  bodyCorrelationId?: string;
  pinRefreshRequired?: boolean;
};
export type RetryPolicy = { maxManual: number; withinMs: number };
type Attempt = {
  observeReference(reference: string): void;
  confirmNoCreation(): void;
};
const definitePreT1 = new Set([
  "VALIDATION_ERROR",
  "MALFORMED_REQUEST",
  "REQUEST_TOO_LARGE",
  "UNSUPPORTED_MEDIA_TYPE",
  "AUTH_FORBIDDEN",
  "STEP_UP_CHALLENGE_MISMATCH",
  "ACCOUNT_NOT_FOUND",
  "ACCOUNT_INACTIVE",
  "INSUFFICIENT_BALANCE",
  "LIMIT_EXCEEDED",
]);

function transferFailureMessage(code: string, fallback: string) {
  if (code === "INSUFFICIENT_BALANCE")
    return "Số dư khả dụng không đủ. Hãy kiểm tra số dư tài khoản nguồn.";
  if (code === "LIMIT_EXCEEDED")
    return "Vượt hạn mức chuyển tiền. Hãy kiểm tra hạn mức mỗi giao dịch và hạn mức còn lại trong ngày.";
  return fallback;
}

export function createTransferController(config: {
  client: ApiClient;
  csrf: () => string;
  recovery: TransferRecoveryGate;
  policy: RetryPolicy;
  onTerminal?: () => void;
  now?: () => number;
  wallNow?: () => number;
  key?: () => string;
}) {
  if (
    !Number.isInteger(config.policy.maxManual) ||
    config.policy.maxManual < 0 ||
    !Number.isFinite(config.policy.withinMs) ||
    config.policy.withinMs <= 0
  )
    throw new TypeError("Invalid transfer retry policy");
  const api = createTransferApi(config.client, config.csrf);
  const now = config.now ?? (() => performance.now()),
    wallNow = config.wallNow ?? Date.now;
  const listeners = new Set<() => void>();
  let state: TransferState = { phase: "idle" },
    disposed = false,
    generation = 0;
  let intent:
    | {
        body: TransferInput;
        key: string;
        transactionPinToken?: string;
        started: number;
        manual: number;
        uncertain: boolean;
        reference?: string;
      }
    | undefined;
  let attempt: Attempt | undefined,
    release: (() => void) | undefined,
    busy = false,
    nextAllowed = 0;
  let retryPermitted = true;
  const pending = new Set<AbortController>();
  const emit = (next: TransferState) => {
    if (!disposed) {
      state = next;
      for (const listener of listeners) listener();
    }
  };
  const windowOpen = () =>
    !!intent && now() - intent.started < config.policy.withinMs;
  const waitSeconds = () =>
    Math.max(0, Math.ceil((nextAllowed - now()) / 1000));
  const canRetry = () =>
    state.phase === "unknown" &&
    !busy &&
    retryPermitted &&
    windowOpen() &&
    !!intent &&
    intent.manual < config.policy.maxManual &&
    waitSeconds() === 0;
  const canVerify = () =>
    state.phase === "challenge" &&
    !busy &&
    !!state.challenge &&
    state.challengeUsable !== false &&
    state.challenge.methods.includes("OTP") &&
    state.challenge.remainingAttempts > 0 &&
    wallNow() < Date.parse(state.challenge.expiresAt) &&
    windowOpen() &&
    waitSeconds() === 0;
  const canResend = () =>
    state.phase === "challenge" &&
    !busy &&
    !!state.challenge &&
    state.challenge.methods.includes("OTP") &&
    state.code !== "AUTH_CHALLENGE_LOCKED" &&
    windowOpen() &&
    waitSeconds() === 0;
  function cooldown(failure: ApiError) {
    const value = failure.meta.retryAfter;
    if (!value) return;
    const ms = /^[0-9]+$/.test(value)
      ? Number(value) * 1000
      : Date.parse(value) - wallNow();
    if (Number.isFinite(ms) && ms > 0)
      nextAllowed = Math.max(nextAllowed, now() + ms);
  }
  function signal() {
    const request = new AbortController();
    pending.add(request);
    return request;
  }
  const done = (request: AbortController) => pending.delete(request);
  function finish() {
    intent = undefined;
    release?.();
    release = undefined;
    attempt = undefined;
    try {
      config.onTerminal?.();
    } catch {
      /* A cache refresh failure never changes the financial outcome. */
    }
  }
  function bind(reference: string) {
    if (!intent || !attempt) return;
    if (intent.reference && intent.reference !== reference)
      throw new Error("Transfer reference changed");
    intent.reference = reference;
    attempt.observeReference(reference);
  }
  function knownOutcome(receipt: TransferStatus, meta?: ResponseMeta) {
    bind(receipt.reference);
    try {
      config.recovery.confirmKnownOutcome(receipt);
    } catch {
      /* Keep authoritative result and warning if local storage fails. */
    }
    emit({
      phase: receipt.status === "COMPLETED" ? "completed" : "failed",
      receipt,
      reference: receipt.reference,
      meta,
      bodyCorrelationId: receipt.correlationId,
    });
    finish();
  }
  function failure(error: unknown) {
    if (disposed || !intent) return;
    if (error instanceof ApiError) {
      cooldown(error);
      if (
        intent.transactionPinToken &&
        error.code === "AUTH_CHALLENGE_EXPIRED" &&
        error.meta.status === 410
      ) {
        emit({
          phase: "unknown",
          pinRefreshRequired: true,
          message:
            "Hiệu lực xác thực PIN đã hết. Xác thực lại để gửi cùng yêu cầu.",
          reference: intent.reference,
        });
        return;
      }
      const reference = error.problem?.reference;
      if (typeof reference === "string" && isTransferReference(reference))
        bind(reference);
      if (
        !intent.uncertain &&
        !intent.reference &&
        error.problem?.reference === undefined &&
        error.problem?.transferStatus === undefined &&
        definitePreT1.has(error.code) &&
        [400, 403, 404, 409, 413, 415, 422].includes(error.meta.status)
      ) {
        try {
          attempt?.confirmNoCreation();
        } catch {
          /* Keep warning if storage cannot be cleared. */
        }
        emit({
          phase: "rejected",
          code: error.code,
          message: transferFailureMessage(error.code, error.message),
          meta: error.meta,
          bodyCorrelationId: error.problem?.correlationId,
        });
        finish();
        return;
      }
      intent.uncertain = true;
      if (
        error.meta.status >= 400 &&
        error.meta.status < 500 &&
        error.code !== "IDEMPOTENCY_IN_PROGRESS" &&
        error.meta.status !== 429
      )
        retryPermitted = false;
      emit({
        phase: "unknown",
        code: error.code,
        message: error.message,
        reference: intent.reference,
        meta: error.meta,
        bodyCorrelationId: error.problem?.correlationId,
      });
      return;
    }
    intent.uncertain = true;
    emit({
      phase: "unknown",
      message: "Chưa xác định được kết quả. Không gửi lại bằng yêu cầu mới.",
      reference: intent.reference,
    });
  }
  async function send() {
    if (!intent || !attempt || disposed || busy) return;
    if (!windowOpen()) {
      emit({
        phase: "unknown",
        message:
          "Đã hết thời gian gửi lại trên trang. Hãy kiểm tra kết quả hoặc tra soát.",
        reference: intent.reference,
      });
      return;
    }
    const started = generation,
      request = signal();
    busy = true;
    emit({ phase: "submitting", reference: intent.reference });
    try {
      const outcome = await api.create(
        intent.body,
        intent.key,
        request.signal,
        intent.transactionPinToken,
      );
      if (disposed || started !== generation) return;
      if (outcome.kind === "completed")
        knownOutcome(outcome.receipt, outcome.meta);
      else if (outcome.kind === "pending") {
        bind(outcome.receipt.reference);
        intent.uncertain = true;
        emit({
          phase: "unknown",
          reference: intent.reference,
          receipt: outcome.receipt,
          meta: outcome.meta,
          message:
            "Giao dịch đang xử lý. Kiểm tra trạng thái, không tạo lệnh mới.",
        });
      } else if (outcome.kind === "failed") {
        bind(outcome.reference);
        try {
          config.recovery.confirmKnownOutcome({
            reference: outcome.reference,
            status: "FAILED",
          });
        } catch {
          /* Keep warning on storage error. */
        }
        const code = outcome.failureCode ?? outcome.code;
        emit({
          phase: "failed",
          reference: outcome.reference,
          code,
          meta: outcome.meta,
          bodyCorrelationId: outcome.bodyCorrelationId,
          message: transferFailureMessage(
            code,
            "Hệ thống xác nhận giao dịch thất bại.",
          ),
        });
        finish();
      } else if (outcome.kind === "challenge")
        emit({
          phase: "challenge",
          challenge: outcome.challenge,
          challengeUsable: true,
          meta: outcome.meta,
        });
    } catch (error) {
      if (started === generation) failure(error);
    } finally {
      done(request);
      busy = false;
      if (started === generation) emit({ ...state });
    }
  }
  return {
    getSnapshot: () => state,
    subscribe(listener: () => void) {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    waitSeconds,
    applyPinRateLimit(error: ApiError) {
      if (error.meta.status !== 429) return false;
      cooldown(error);
      return waitSeconds() > 0;
    },
    canRetry,
    canVerify,
    canResend,
    isBusy: () => busy,
    start(
      input: TransferInput,
      options?: { idempotencyKey?: string; transactionPinToken?: string },
    ) {
      if (disposed || state.phase !== "idle" || intent) return;
      const parsed = transferInputSchema.parse({
        ...input,
        description: input.description?.trim() ?? "",
      });
      const body = Object.freeze({
        ...parsed,
        destination: Object.freeze({ ...parsed.destination }),
      });
      intent = {
        body,
        key:
          options?.idempotencyKey ??
          (config.key ?? crypto.randomUUID.bind(crypto))(),
        transactionPinToken: options?.transactionPinToken,
        started: now(),
        manual: 0,
        uncertain: false,
      };
      const started = ++generation;
      emit({ phase: "admitting" });
      const hold = new Promise<void>((resolve) => {
        release = resolve;
      });
      void config.recovery
        .runSubmission(async (scope) => {
          if (disposed || started !== generation) {
            scope.confirmNoCreation();
            return;
          }
          attempt = scope;
          await send();
          await hold;
        })
        .catch((error) => {
          if (disposed || started !== generation) return;
          intent = undefined;
          attempt = undefined;
          release = undefined;
          emit({
            phase: "blocked",
            message:
              error instanceof Error
                ? error.message
                : "Không thể bắt đầu yêu cầu.",
          });
        });
    },
    async retry(pin?: string) {
      if (!canRetry() || !intent) return;
      if (state.pinRefreshRequired) {
        if (!pin) return;
        const started = generation;
        const request = signal();
        busy = true;
        emit({ ...state });
        try {
          const proof = await verifyTransactionPin(
            config.client,
            config.csrf(),
            pin,
            intent.body,
            intent.key,
            request.signal,
          );
          if (disposed || started !== generation || !intent) return;
          intent.transactionPinToken = proof.pinToken;
        } finally {
          done(request);
          busy = false;
          if (started === generation) emit({ ...state });
        }
      }
      if (!canRetry() || !intent) return;
      intent.manual++;
      await send();
    },
    async retryAfterPinDisabled() {
      if (!canRetry() || !intent || !state.pinRefreshRequired) return;
      intent.transactionPinToken = undefined;
      intent.manual++;
      await send();
    },
    async verify(otp: string) {
      if (!canVerify() || !state.challenge) return;
      const challenge = state.challenge,
        started = generation,
        request = signal();
      busy = true;
      emit({ ...state, phase: "verifying", message: undefined });
      try {
        await api.verify(challenge, otp, request.signal);
        if (disposed || started !== generation) return;
        busy = false;
        await send();
      } catch (error) {
        if (disposed || started !== generation) return;
        if (error instanceof ApiError) cooldown(error);
        emit({
          phase: "challenge",
          challenge,
          challengeUsable: !(
            error instanceof ApiError &&
            [
              "AUTH_CHALLENGE_LOCKED",
              "AUTH_ACCOUNT_LOCKED",
              "AUTH_CHALLENGE_EXPIRED",
              "AUTH_OTP_EXPIRED",
              "STEP_UP_CHALLENGE_MISMATCH",
            ].includes(error.code)
          ),
          code: error instanceof ApiError ? error.code : undefined,
          message:
            error instanceof ApiError
              ? error.message
              : "Chưa xác minh được mã OTP.",
        });
      } finally {
        done(request);
        busy = false;
        if (started === generation) emit({ ...state });
      }
    },
    async resend() {
      if (!canResend() || !state.challenge) return;
      const old = state.challenge,
        started = generation,
        request = signal();
      busy = true;
      emit({ ...state });
      try {
        const challenge = await api.resend(old, request.signal);
        if (!disposed && started === generation)
          emit({ phase: "challenge", challenge, challengeUsable: true });
      } catch (error) {
        if (disposed || started !== generation) return;
        if (error instanceof ApiError) cooldown(error);
        emit({
          phase: "challenge",
          challenge: old,
          challengeUsable: false,
          code: error instanceof ApiError ? error.code : undefined,
          message:
            error instanceof ApiError
              ? error.message
              : "Chưa gửi lại được mã OTP.",
        });
      } finally {
        done(request);
        busy = false;
        if (started === generation) emit({ ...state });
      }
    },
    async check() {
      if (
        state.phase !== "unknown" ||
        busy ||
        !intent?.reference ||
        waitSeconds() > 0
      )
        return;
      const started = generation,
        request = signal();
      busy = true;
      emit({ ...state });
      try {
        const receipt = await readTransferStatus(
          config.client,
          intent.reference,
          request.signal,
        );
        if (disposed || started !== generation) return;
        if (receipt.status === "PENDING")
          emit({
            ...state,
            phase: "unknown",
            receipt,
            message: "Giao dịch vẫn đang xử lý.",
          });
        else knownOutcome(receipt);
      } catch (error) {
        if (started === generation) failure(error);
      } finally {
        done(request);
        busy = false;
        if (started === generation) emit({ ...state });
      }
    },
    cancelUncreated() {
      if (
        busy ||
        state.phase !== "challenge" ||
        !intent ||
        intent.uncertain ||
        intent.reference
      )
        return false;
      try {
        attempt?.confirmNoCreation();
      } catch {
        /* Keep warning if storage cannot be cleared. */
      }
      emit({
        phase: "rejected",
        message: "Đã dừng xác minh trên trang; chưa tạo giao dịch.",
      });
      finish();
      return true;
    },
    reset() {
      if (
        !["completed", "failed", "rejected", "blocked"].includes(state.phase) ||
        config.recovery.read() !== "clear"
      )
        return;
      generation++;
      intent = undefined;
      retryPermitted = true;
      nextAllowed = 0;
      emit({ phase: "idle" });
    },
    dispose() {
      disposed = true;
      generation++;
      for (const request of pending) request.abort();
      pending.clear();
      release?.();
      release = undefined;
      intent = undefined;
      attempt = undefined;
      state = { phase: "idle" };
      listeners.clear();
    },
  };
}
export type TransferController = ReturnType<typeof createTransferController>;
