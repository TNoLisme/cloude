import { flagStates, flagDecisions } from "../../../shared/lib/staff-labels";
import { useEffect, useRef, useState } from "react";
import { Alert, Button, Input, Modal } from "antd";
import { ApiError, type ApiClient } from "../../../shared/api/client";
import type { components } from "../../../shared/api/generated/openapi";
import { fraudApi, fraudFlagSchema, type FraudFlag } from "../v2/fraud-api";

type Review = components["schemas"]["FraudReviewRequest"];
const decisions = {
  ALLOW: { label: flagDecisions.ALLOW, status: "ALLOWED" },
  BLOCK: { label: flagDecisions.BLOCK, status: "BLOCKED" },
  ESCALATE: { label: flagDecisions.ESCALATE, status: "UNDER_REVIEW" },
  CLOSE: { label: flagDecisions.CLOSE, status: "CLOSED" },
} as const satisfies Record<
  Review["decision"],
  { label: string; status: FraudFlag["status"] }
>;

export const isReviewable = (flag: FraudFlag) =>
  flag.status === "OPEN" || flag.status === "UNDER_REVIEW";

export function FraudReviewDialog({
  flag,
  client,
  csrf,
  onClose,
  onStatus,
}: {
  flag: FraudFlag;
  client: ApiClient;
  csrf: string;
  onClose: () => void;
  onStatus: (current: FraudFlag) => void;
}) {
  const [decision, setDecision] = useState<Review["decision"]>("ALLOW");
  const [notes, setNotes] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [mustRead, setMustRead] = useState(false);
  const [retryAt, setRetryAt] = useState(0);
  const [forbidden, setForbidden] = useState(false);
  const active = useRef<AbortController | null>(null);
  useEffect(() => () => active.current?.abort(), []);
  useEffect(() => {
    if (!retryAt) return;
    const timer = setTimeout(
      () => setRetryAt(0),
      Math.max(0, retryAt - Date.now()),
    );
    return () => clearTimeout(timer);
  }, [retryAt]);

  async function run(readOnly: boolean) {
    if (
      active.current ||
      forbidden ||
      retryAt > Date.now() ||
      (!readOnly && (mustRead || !isReviewable(flag)))
    )
      return;
    const request = new AbortController();
    active.current = request;
    const signal = request.signal;
    setBusy(true);
    setError("");
    try {
      if (readOnly) {
        const result = await fraudApi.list(
          client,
          {
            reference: flag.transferReference,
            ruleCode: flag.rule.code,
            page: 0,
            size: 100,
          },
          signal,
        );
        const current = result.items.find(
          (item) => item.flagId === flag.flagId,
        );
        if (!current) {
          setError(
            "Không tìm thấy cờ trong phạm vi hiện tại. Hãy kiểm tra lại danh sách.",
          );
          return;
        }
        onStatus(current);
        setMustRead(false);
        setError(
          "Đã đọc lại trạng thái trên máy chủ. Kiểm tra kết quả trước khi quyết định tiếp.",
        );
        return;
      }
      const body: Review = {
        decision,
        ...(notes.trim() ? { notes: notes.trim() } : {}),
      };
      const response = await client.request(
        `/fraud-flags/${flag.flagId}/review`,
        {
          method: "POST",
          csrfToken: csrf,
          signal,
          body,
        },
      );
      const parsed = fraudFlagSchema.safeParse(response.data);
      if (
        response.status !== 200 ||
        !parsed.success ||
        parsed.data.flagId !== flag.flagId ||
        parsed.data.transferReference !== flag.transferReference ||
        parsed.data.decision !== decision ||
        parsed.data.status !== decisions[decision].status
      )
        throw new ApiError("INVALID_RESPONSE", response);
      onStatus(parsed.data);
      onClose();
    } catch (failure) {
      if (signal.aborted) return;
      if (failure instanceof ApiError) {
        const status = failure.meta.status;
        if (
          !readOnly &&
          (status === 0 ||
            status === 409 ||
            status >= 500 ||
            failure.code === "INVALID_RESPONSE")
        )
          setMustRead(true);
        if (status === 401 || status === 403 || status === 404)
          setForbidden(true);
        const header = failure.meta.retryAfter;
        if (status === 429 && header) {
          const until = /^\d+$/.test(header)
            ? Date.now() + Number(header) * 1000
            : Date.parse(header);
          if (Number.isFinite(until) && until > Date.now()) setRetryAt(until);
        }
        setError(
          status === 409
            ? "Trạng thái cờ đã đổi. Hãy đọc lại trước khi tiếp tục."
            : !readOnly &&
                (status === 0 ||
                  status >= 500 ||
                  failure.code === "INVALID_RESPONSE")
              ? "Kết quả chưa được xác nhận. Hãy đọc lại trạng thái trước khi gửi quyết định."
              : failure.message,
        );
      } else setError("Không thể hoàn tất yêu cầu.");
    } finally {
      active.current = null;
      if (!signal.aborted) setBusy(false);
    }
  }

  const canClose = !busy && (!mustRead || forbidden);
  return (
    <Modal
      open
      title="Xác nhận thẩm định cờ"
      onCancel={canClose ? onClose : undefined}
      closable={canClose}
      maskClosable={false}
      keyboard={canClose}
      footer={[
        <Button key="cancel" onClick={onClose} disabled={!canClose}>
          Đóng
        </Button>,
        <Button
          key="submit"
          type="primary"
          loading={busy}
          disabled={
            forbidden || retryAt > 0 || (!mustRead && !isReviewable(flag))
          }
          onClick={() => void run(mustRead)}
        >
          {mustRead ? "Đọc lại trạng thái" : "Xác nhận quyết định"}
        </Button>,
      ]}
    >
      <p>
        Cờ #{flag.flagId} · {flag.transferReference} · {flagStates[flag.status]}
      </p>
      <label htmlFor="fraud-decision">Quyết định</label>
      <select
        id="fraud-decision"
        value={decision}
        disabled={busy || mustRead || !isReviewable(flag)}
        onChange={(event) =>
          setDecision(event.target.value as Review["decision"])
        }
      >
        {Object.entries(decisions).map(([value, option]) => (
          <option key={value} value={value}>
            {option.label}
          </option>
        ))}
      </select>
      <label htmlFor="fraud-notes">Ghi chú nội bộ</label>
      <Input.TextArea
        id="fraud-notes"
        value={notes}
        maxLength={500}
        disabled={busy || mustRead}
        onChange={(event) => setNotes(event.target.value)}
      />
      <p>
        Quyết định chỉ cập nhật cờ. Giao dịch đã hoàn tất, số dư và sổ cái giữ
        nguyên.
      </p>
      {error && <Alert type="warning" message={error} showIcon />}
      {retryAt > 0 && (
        <p role="status">Đợi hết thời gian giới hạn trước khi thử lại.</p>
      )}
    </Modal>
  );
}
