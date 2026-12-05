import { ApiError, type ApiClient } from "../../../shared/api/client";
import {
  stepUpChallengeSchema,
  verifyStepUp,
  fallbackStepUp,
  type StepUpChallenge,
} from "../../../shared/auth/step-up";
import {
  approvalApi,
  approvalSummarySchema,
  approvalDetailSchema,
} from "../v2/approval-api";
import {
  canMake,
  canDecide,
  reviewApproval,
  roleProposalSchema,
  limitProposalSchema,
  decisionSchema,
  type Actor,
  type RequestType,
} from "./model";
import type { ApprovalGuard } from "./guard";
export type Approval = Awaited<ReturnType<typeof approvalApi.detail>>;
type Summary = Omit<Approval, "payload" | "result">;
export type AdminIntent = {
  type: RequestType;
  body: unknown;
  approval?: Approval;
};
export type WriteState = {
  phase: "idle" | "sending" | "challenge" | "unknown" | "done" | "blocked";
  message: string;
  retries: number;
  challenge?: StepUpChallenge;
  result?: Summary;
};
export function createApprovalController(o: {
  client: ApiClient;
  actor: Actor;
  csrfToken: string;
  guard: ApprovalGuard;
  onState: (s: WriteState) => void;
  onDenied: () => void;
  onConflict?: () => void;
  now?: () => number;
  key?: () => string;
}) {
  const now = o.now ?? (() => performance.now());
  let state: WriteState = { phase: "idle", message: "", retries: 0 };
  let intent:
    | {
        type: RequestType;
        body: unknown;
        path: string;
        key: string;
        approvalId?: string;
      }
    | undefined;
  let started = 0,
    waitUntil = 0,
    busy = false,
    disposed = false,
    proof: string | undefined;
  const abort = new AbortController();
  const emit = (patch: Partial<WriteState>) => {
    state = { ...state, ...patch };
    if (!disposed) o.onState(state);
  };
  function retryDelay(v: string | null) {
    if (!v) return 0;
    const n = Number(v);
    return Number.isFinite(n) && n >= 0
      ? n * 1000
      : Math.max(0, Date.parse(v) - Date.now()) || 0;
  }
  async function send() {
    if (!intent || disposed) return;
    emit({
      phase: "sending",
      challenge: undefined,
      message: "Đang gửi yêu cầu…",
    });
    try {
      const r = await o.client.request(intent.path, {
        method: "POST",
        body: intent.body,
        idempotencyKey: intent.key,
        stepUpChallengeId: proof,
        csrfToken: o.csrfToken,
        signal: abort.signal,
      });
      if (disposed) return;
      const parsed = (
        intent.approvalId ? approvalDetailSchema : approvalSummarySchema
      ).safeParse(r.data);
      if (
        r.status !== (intent.approvalId ? 200 : 201) ||
        !parsed.success ||
        parsed.data.requestType !== intent.type ||
        (intent.approvalId && parsed.data.approvalId !== intent.approvalId)
      )
        throw new ApiError("INVALID_RESPONSE", r);
      const sent = intent.body as Record<string, unknown>;
      if (
        intent.approvalId
          ? parsed.data.status !==
              (sent.decision === "APPROVE" ? "APPLIED" : "REJECTED") ||
            parsed.data.checker?.userId !== o.actor.userId
          : parsed.data.status !== "PENDING" ||
            parsed.data.maker.userId !== o.actor.userId ||
            parsed.data.targetId !==
              (sent.targetUserId ?? sent.accountId ?? sent.customerId)
      )
        throw new ApiError("INVALID_RESPONSE", r);
      await o.guard.clear();
      if (disposed) return;
      emit({
        phase: "done",
        message: `Hệ thống trả trạng thái ${parsed.data.status}.`,
        result: parsed.data,
        challenge: undefined,
      });
    } catch (e) {
      if (disposed) return;
      if (e instanceof ApiError && e.meta.status === 428) {
        const c = stepUpChallengeSchema.safeParse(e.problem?.challenge);
        if (
          c.success &&
          c.data.purpose === "SENSITIVE_ACTION" &&
          c.data.methods.some(
            (method) => method === "OTP" || method === "PASSCODE",
          )
        ) {
          proof = undefined;
          emit({
            phase: "challenge",
            challenge: c.data,
            message: "Xác thực để tiếp tục cùng yêu cầu.",
          });
          return;
        }
      }
      if (
        e instanceof ApiError &&
        (e.meta.status === 403 || e.code === "AUTH_SESSION_EXPIRED")
      ) {
        o.guard.dispose();
        intent = undefined;
        proof = undefined;
        o.onDenied();
        emit({
          phase: "blocked",
          result: undefined,
          challenge: undefined,
          message: "Quyền hoặc phiên đã thay đổi. Đã khóa thao tác.",
        });
      } else if (
        e instanceof ApiError &&
        [400, 404, 410, 422, 423].includes(e.meta.status)
      ) {
        emit({
          phase: "blocked",
          challenge: undefined,
          message:
            e.code === "LIMIT_OUT_OF_POLICY"
              ? "Hạn mức nằm ngoài chính sách của hệ thống."
              : "Yêu cầu bị từ chối. Hãy đọc lại dữ liệu trước thao tác mới.",
        });
      } else if (
        e instanceof ApiError &&
        e.meta.status === 409 &&
        e.code !== "IDEMPOTENCY_IN_PROGRESS"
      ) {
        o.onConflict?.();
        emit({
          phase: "blocked",
          challenge: undefined,
          message:
            "Yêu cầu xung đột hoặc đã được xử lý. Hãy đọc lại chi tiết và đối chiếu.",
        });
      } else {
        waitUntil =
          now() + (e instanceof ApiError ? retryDelay(e.meta.retryAfter) : 0);
        emit({
          phase: "unknown",
          challenge: undefined,
          message:
            "Chưa xác định kết quả. Chỉ thử lại cùng yêu cầu hoặc đọc danh sách/chi tiết để đối chiếu.",
        });
      }
    }
  }
  return {
    get state() {
      return state;
    },
    async start(input: AdminIntent) {
      if (busy || disposed || state.phase !== "idle") return;
      busy = true;
      try {
        if (!canMake(o.actor, input.type)) throw new Error("Permission denied");
        let body: unknown,
          path = `/admin/${input.type === "ROLE_CHANGE" ? "roles" : "limits"}`;
        if (input.approval) {
          if (
            input.approval.requestType !== input.type ||
            !canDecide(o.actor, input.approval) ||
            !reviewApproval(input.approval)
          )
            throw new Error("Cannot decide");
          body = decisionSchema.parse(input.body);
          path += `/${input.approval.approvalId}/approve`;
        } else {
          body = (
            input.type === "ROLE_CHANGE"
              ? roleProposalSchema
              : limitProposalSchema
          ).parse(input.body);
          if (
            input.type === "ROLE_CHANGE" &&
            (body as { targetUserId: string }).targetUserId === o.actor.userId
          )
            throw new Error("Self proposal");
        }
        await o.guard.claim();
        if (disposed) return;
        intent = {
          type: input.type,
          body: structuredClone(body),
          path,
          key: (o.key ?? (() => crypto.randomUUID()))(),
          approvalId: input.approval?.approvalId,
        };
        started = now();
        await send();
      } catch {
        emit({
          phase: "blocked",
          message:
            "Không thể mở thao tác. Kiểm tra dữ liệu, quyền hoặc yêu cầu chưa đối chiếu ở tab khác.",
        });
      } finally {
        busy = false;
      }
    },
    async retry() {
      if (busy || disposed || state.phase !== "unknown") return;
      if (now() < waitUntil) {
        emit({ message: "Hãy chờ hết Retry-After trước khi thử lại." });
        return;
      }
      if (state.retries >= 3 || now() - started >= 900_000) {
        emit({
          phase: "blocked",
          message: "Đã hết ngân sách retry. Hãy đối chiếu trước thao tác mới.",
        });
        return;
      }
      busy = true;
      emit({ retries: state.retries + 1 });
      try {
        await send();
      } finally {
        busy = false;
      }
    },
    async verify(code: string) {
      if (busy || disposed || state.phase !== "challenge" || !state.challenge)
        return;
      const c = state.challenge;
      if (now() < waitUntil) {
        emit({ message: "Hãy chờ hết Retry-After trước khi xác thực lại." });
        return;
      }
      if (Date.parse(c.expiresAt) <= Date.now() || now() - started >= 900_000) {
        emit({
          phase: "blocked",
          challenge: undefined,
          message:
            "Xác thực đã hết hạn. Hãy đối chiếu và bắt đầu thao tác mới.",
        });
        return;
      }
      busy = true;
      emit({ phase: "sending", message: "Đang xác thực…" });
      try {
        await verifyStepUp(o.client, o.csrfToken, c, code, abort.signal);
        if (disposed) return;
        proof = c.challengeId;
        await send();
      } catch (e) {
        if (disposed) return;
        if (e instanceof ApiError && e.meta.status === 429)
          waitUntil = now() + retryDelay(e.meta.retryAfter);
        if (
          e instanceof ApiError &&
          (e.meta.status === 403 || e.code === "AUTH_SESSION_EXPIRED")
        ) {
          o.guard.dispose();
          o.onDenied();
          emit({
            phase: "blocked",
            challenge: undefined,
            message: "Phiên hoặc quyền đã thay đổi.",
          });
        } else if (
          e instanceof ApiError &&
          [410, 423, 409].includes(e.meta.status)
        ) {
          emit({
            phase: "blocked",
            challenge: undefined,
            message:
              "Xác thực hết hạn, bị khóa hoặc không còn khớp. Hãy đối chiếu trước thao tác mới.",
          });
        } else
          emit({
            phase: "challenge",
            challenge: c,
            message:
              "Không xác thực được. Kiểm tra mã và thời hạn; chưa gửi lại nghiệp vụ.",
          });
      } finally {
        busy = false;
      }
    },
    async fallback() {
      if (busy || disposed || state.phase !== "challenge" || !state.challenge)
        return;
      busy = true;
      if (now() < waitUntil) {
        busy = false;
        emit({
          message: "Hãy chờ hết Retry-After trước khi chuyển phương thức.",
        });
        return;
      }
      try {
        const c = await fallbackStepUp(
          o.client,
          o.csrfToken,
          state.challenge,
          abort.signal,
        );
        emit({ challenge: c, message: "Đã chuyển sang OTP." });
      } catch (e) {
        if (
          e instanceof ApiError &&
          (e.meta.status === 403 || e.code === "AUTH_SESSION_EXPIRED")
        ) {
          o.guard.dispose();
          o.onDenied();
          emit({
            phase: "blocked",
            challenge: undefined,
            message: "Phiên hoặc quyền đã thay đổi.",
          });
        } else {
          if (e instanceof ApiError && e.meta.status === 429)
            waitUntil = now() + retryDelay(e.meta.retryAfter);
          emit({ message: "Chưa chuyển được sang OTP." });
        }
      } finally {
        busy = false;
      }
    },
    async acknowledge() {
      if (busy || disposed) return;
      try {
        await o.guard.acknowledge();
        intent = undefined;
        proof = undefined;
        emit({
          phase: "idle",
          message: "Đã ghi nhận xác nhận đối chiếu của bạn.",
          retries: 0,
          challenge: undefined,
          result: undefined,
        });
      } catch {
        emit({
          message:
            "Tab khác còn thao tác hoặc không có guard an toàn. Chưa thể mở thao tác mới.",
        });
      }
    },
    dispose() {
      disposed = true;
      abort.abort();
      intent = undefined;
      proof = undefined;
      o.guard.dispose();
    },
  };
}
