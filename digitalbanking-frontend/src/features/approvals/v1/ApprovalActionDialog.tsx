import { BackButton } from "../../../shared/ui/BackAction";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { Alert, Button, Input, Modal } from "antd";
import { z } from "zod";
import { ApiError, type ApiClient } from "../../../shared/api/client";
import { isApiId } from "../../../shared/lib/id";
import { date } from "../../../components/shared";
import type { components } from "../../../shared/api/generated/openapi";

export type ApprovalTransport = { client: ApiClient; csrf: string };
type DecisionRequest = components["schemas"]["LimitApprovalRequest"];
export type ApprovalAction =
  | {
      kind: "create";
      resource: "account-status";
      accountId: string;
      body: components["schemas"]["AccountStatusChangeRequest"];
    }
  | {
      kind: "create";
      resource: "limits";
      body: components["schemas"]["LimitChangeRequest"];
    }
  | {
      kind: "create";
      resource: "roles";
      body: components["schemas"]["RoleChangeRequest"];
    }
  | {
      kind: "create";
      resource: "retention/holds";
      body: components["schemas"]["RetentionHoldRequest"];
    }
  | {
      kind: "decide";
      resource: "limits" | "roles" | "retention/holds" | "account-status";
      approvalId: string;
      body: DecisionRequest;
    };

const challengeSchema = z.object({
  challengeId: z.uuid(),
  purpose: z.literal("SENSITIVE_ACTION"),
  methods: z.array(z.enum(["OTP", "PASSCODE", "FIDO"])),
  expiresAt: z.iso.datetime({ offset: true }),
  maskedDestination: z.string().nullable().optional(),
});
type Challenge = z.infer<typeof challengeSchema>;
const verifiedSchema = z.object({
  challengeId: z.uuid(),
  status: z.literal("VERIFIED"),
  purpose: z.literal("SENSITIVE_ACTION"),
});
const receiptSchema = z.object({
  approvalId: z.string().refine(isApiId),
  requestType: z.enum([
    "LIMIT_CHANGE",
    "ROLE_CHANGE",
    "RETENTION_HOLD",
    "ACCOUNT_STATUS_CHANGE",
  ]),
  status: z.enum(["PENDING", "APPLIED", "REJECTED"]),
});
export function ApprovalActionDialog({
  client,
  csrf,
  action,
  review,
  onClose,
  onDone,
}: ApprovalTransport & {
  action: ApprovalAction;
  review: ReactNode;
  onClose: () => void;
  onDone: (approvalId: string) => void;
}) {
  const [key] = useState(() => crypto.randomUUID());
  const [returnFocus] = useState(() =>
    document.activeElement instanceof HTMLElement
      ? document.activeElement
      : null,
  );
  const [challenge, setChallenge] = useState<Challenge>();
  const [otp, setOtp] = useState("");
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState<string>();
  const [retryAt, setRetryAt] = useState(0);
  const [uncertain, setUncertain] = useState(false);
  const [refreshRequired, setRefreshRequired] = useState(false);
  const active = useRef<AbortController | null>(null);
  const proof = useRef<string | undefined>(undefined);
  useEffect(
    () => () => {
      active.current?.abort();
      // Callers unmount this conditional dialog on close, before Ant Design's afterClose runs.
      requestAnimationFrame(() => {
        if (!returnFocus?.isConnected || returnFocus.matches(":disabled"))
          return;
        const competingDialog = [
          ...document.querySelectorAll<HTMLElement>('[role="dialog"]'),
        ].some(
          (dialog) =>
            dialog.getClientRects().length > 0 && !dialog.contains(returnFocus),
        );
        if (!competingDialog) returnFocus.focus();
      });
    },
    [returnFocus],
  );
  useEffect(() => {
    if (!retryAt) return;
    const timer = setTimeout(
      () => setRetryAt(0),
      Math.max(0, retryAt - Date.now()),
    );
    return () => clearTimeout(timer);
  }, [retryAt]);

  async function submit() {
    if (active.current || refreshRequired || retryAt > Date.now()) return;
    const request = new AbortController();
    active.current = request;
    const signal = request.signal;
    setBusy(true);
    setFailure(undefined);
    let posting = false;
    try {
      if (challenge && !proof.current && !uncertain) {
        if (Date.parse(challenge.expiresAt) <= Date.now()) {
          setChallenge(undefined);
          setFailure("Mã đã hết hạn. Gửi lại để yêu cầu mã mới.");
          return;
        }
        if (!/^[0-9]{6,8}$/.test(otp) || !challenge.methods.includes("OTP"))
          return;
        const response = await client.request("/auth/step-up/verify", {
          method: "POST",
          csrfToken: csrf,
          signal,
          body: { challengeId: challenge.challengeId, method: "OTP", otp },
        });
        const verified = verifiedSchema.safeParse(response.data);
        if (
          response.status !== 200 ||
          !verified.success ||
          verified.data.challengeId !== challenge.challengeId
        )
          throw new ApiError("INVALID_RESPONSE", response);
        proof.current = verified.data.challengeId;
      }
      posting = true;
      const path =
        action.kind === "create"
          ? action.resource === "account-status"
            ? `/admin/accounts/${action.accountId}/status`
            : `/admin/${action.resource}`
          : `/admin/${action.resource}/${action.approvalId}/approve`;
      const response = await client.request(path, {
        method: "POST",
        csrfToken: csrf,
        signal,
        body: action.body,
        idempotencyKey: key,
        stepUpChallengeId: proof.current,
      });
      const receipt = receiptSchema.safeParse(response.data);
      const expected =
        action.kind === "create"
          ? "PENDING"
          : action.body.decision === "APPROVE"
            ? "APPLIED"
            : "REJECTED";
      if (
        response.status !== (action.kind === "create" ? 201 : 200) ||
        !receipt.success ||
        receipt.data.requestType !==
          (action.resource === "limits"
            ? "LIMIT_CHANGE"
            : action.resource === "roles"
              ? "ROLE_CHANGE"
              : action.resource === "account-status"
                ? "ACCOUNT_STATUS_CHANGE"
                : "RETENTION_HOLD") ||
        receipt.data.status !== expected ||
        (action.kind === "decide" &&
          receipt.data.approvalId !== action.approvalId)
      ) {
        throw new ApiError("INVALID_RESPONSE", response);
      }
      onDone(receipt.data.approvalId);
    } catch (error) {
      if (signal.aborted) return;
      if (
        error instanceof ApiError &&
        error.meta.status === 428 &&
        error.code === "STEP_UP_REQUIRED"
      ) {
        const parsed = challengeSchema.safeParse(error.problem?.challenge);
        if (parsed.success && parsed.data.methods.includes("OTP")) {
          proof.current = undefined;
          setChallenge(parsed.data);
          setUncertain(false);
          return;
        }
      }
      if (error instanceof ApiError) {
        const delay = error.meta.retryAfter;
        if (
          (error.meta.status === 429 ||
            error.code === "IDEMPOTENCY_IN_PROGRESS") &&
          delay
        ) {
          const until = /^\d+$/.test(delay)
            ? Date.now() + Number(delay) * 1000
            : Date.parse(delay);
          if (Number.isFinite(until) && until > Date.now()) setRetryAt(until);
        }
        if (
          posting &&
          (error.meta.status === 0 ||
            error.code === "INVALID_RESPONSE" ||
            error.code === "IDEMPOTENCY_IN_PROGRESS" ||
            error.meta.status >= 500)
        ) {
          setUncertain(true);
        }
        if (
          error.meta.status === 403 ||
          (error.meta.status === 409 &&
            error.code !== "IDEMPOTENCY_IN_PROGRESS")
        ) {
          setUncertain(false);
          setRefreshRequired(true);
        }
        if (
          !posting &&
          [
            "AUTH_CHALLENGE_EXPIRED",
            "AUTH_OTP_EXPIRED",
            "AUTH_CHALLENGE_LOCKED",
          ].includes(error.code)
        )
          setChallenge(undefined);
        setFailure(
          error.code === "LIMIT_OUT_OF_POLICY"
            ? "Giá trị vượt trần chính sách hạn mức."
            : error.meta.status === 403
              ? "Bạn không có quyền thực hiện thao tác này."
              : error.code === "ROLE_CONFLICT" ||
                  error.code === "APPROVAL_ALREADY_DECIDED"
                ? "Yêu cầu đã thay đổi. Hãy tải lại trước khi quyết định."
                : error.meta.status === 503
                  ? action.resource === "limits"
                    ? "Dịch vụ hạn mức tạm thời không khả dụng. Dữ liệu nhập được giữ lại."
                    : "Dịch vụ phân quyền tạm thời không khả dụng. Dữ liệu nhập được giữ lại."
                  : error.message,
        );
      } else {
        setFailure("Không thể hoàn tất thao tác.");
      }
    } finally {
      active.current = null;
      if (!signal.aborted) {
        setOtp("");
        setBusy(false);
      }
    }
  }

  const enterOtp = Boolean(challenge && !uncertain && !proof.current);
  return (
    <Modal
      open
      title={
        action.kind === "create"
          ? action.resource === "limits"
            ? "Xác nhận đề xuất hạn mức"
            : action.resource === "roles"
              ? "Xác nhận đề xuất phân quyền"
              : action.resource === "account-status"
                ? "Xác nhận đề xuất trạng thái"
                : "Xác nhận đề nghị legal hold"
          : "Xác nhận quyết định"
      }
      onCancel={busy || uncertain ? undefined : onClose}
      closable={!busy && !uncertain}
      maskClosable={false}
      keyboard={!busy && !uncertain}
      footer={[
        <BackButton key="cancel" disabled={busy || uncertain} onClick={onClose}>
          Quay lại
        </BackButton>,
        <Button
          key="submit"
          type="primary"
          loading={busy}
          disabled={
            retryAt > 0 ||
            refreshRequired ||
            (enterOtp && !/^\d{6,8}$/.test(otp))
          }
          onClick={() => void submit()}
        >
          {enterOtp
            ? "Xác minh OTP"
            : failure
              ? "Thử lại cùng yêu cầu"
              : "Xác nhận"}
        </Button>,
      ]}
    >
      {review}
      {failure && <Alert type="error" message={failure} showIcon />}
      {retryAt > 0 && (
        <p role="status">
          Có thể thử lại sau {date(new Date(retryAt).toISOString())}.
        </p>
      )}
      {enterOtp && (
        <>
          <label htmlFor="limit-approval-otp">Mã OTP</label>
          <Input
            id="limit-approval-otp"
            value={otp}
            inputMode="numeric"
            autoComplete="one-time-code"
            maxLength={8}
            onChange={(event) => setOtp(event.target.value)}
            disabled={busy}
          />
          {challenge?.maskedDestination && (
            <p>Gửi tới {challenge.maskedDestination}.</p>
          )}
        </>
      )}
    </Modal>
  );
}
