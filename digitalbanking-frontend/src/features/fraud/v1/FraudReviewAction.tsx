import { useEffect, useRef, useState } from "react";
import { Alert, Button, Input, Modal, Select } from "antd";
import { ApiError, type ApiClient } from "../../../shared/api/client";
import {
  fraudReviewApi,
  isReviewable,
  type FraudDecision,
  type ReviewFlag,
} from "./fraud-review-api";

const effects: Record<FraudDecision, string> = {
  ALLOW: "Đánh dấu cờ là ALLOWED.",
  BLOCK: "Đánh dấu cờ là BLOCKED. Giao dịch và số dư không thay đổi.",
  ESCALATE: "Chuyển cờ sang UNDER_REVIEW để tiếp tục thẩm định.",
  CLOSE: "Đóng cờ với trạng thái CLOSED.",
};
export type ReviewGuard = {
  flag: ReviewFlag;
  kind: "unknown" | "conflict";
};

type Props = {
  flag: ReviewFlag;
  client: ApiClient;
  csrfToken: string;
  ending: boolean;
  guard: ReviewGuard | undefined;
  onGuard: (guard?: ReviewGuard) => void;
  onObserved: (flag: ReviewFlag) => void;
  onDenied: () => void;
};

export function FraudReviewAction({
  flag,
  client,
  csrfToken,
  ending,
  guard,
  onGuard,
  onObserved,
  onDenied,
}: Props) {
  const [open, setOpen] = useState(false);
  const [decision, setDecision] = useState<FraudDecision>();
  const [notes, setNotes] = useState("");
  const [message, setMessage] = useState("");
  const [pending, setPending] = useState(false);
  const [retryAt, setRetryAt] = useState(0);
  const request = useRef<AbortController | null>(null);

  useEffect(() => () => request.current?.abort(), []);
  useEffect(() => {
    if (!retryAt) return;
    const timer = window.setTimeout(
      () => setRetryAt(0),
      Math.max(0, retryAt - Date.now()),
    );
    return () => window.clearTimeout(timer);
  }, [retryAt]);

  function close() {
    setOpen(false);
    setDecision(undefined);
    setNotes("");
    setMessage("");
  }

  function denied(error: unknown) {
    if (error instanceof ApiError && error.meta.status === 403) {
      close();
      onDenied();
      return true;
    }
    return false;
  }

  async function reconcile(saved: ReviewGuard, signal: AbortSignal) {
    try {
      const observed = await fraudReviewApi.readBack(
        client,
        saved.flag,
        signal,
      );
      if (signal.aborted) return;
      if (!observed) {
        setMessage(
          "Chưa đối chiếu được cờ. Hãy kiểm tra lại trước khi gửi quyết định.",
        );
        return;
      }
      onObserved(observed);
      const verified = saved.kind === "conflict" || !isReviewable(observed);
      if (verified) onGuard();
      setMessage(
        verified
          ? `Trạng thái đọc từ hệ thống: ${observed.status}.`
          : "Cờ đã được đọc lại nhưng kết quả gửi vẫn chưa xác định. Chưa thể gửi lại.",
      );
    } catch (error) {
      if (!signal.aborted && !denied(error)) {
        setMessage(
          "Không thể đọc lại cờ. Hãy đối chiếu trước khi gửi quyết định.",
        );
      }
    }
  }

  async function run(work: (signal: AbortSignal) => Promise<void>) {
    if (request.current || ending) return;
    const controller = new AbortController();
    request.current = controller;
    setPending(true);
    try {
      await work(controller.signal);
    } finally {
      if (!controller.signal.aborted) setPending(false);
      request.current = null;
    }
  }

  function submit() {
    if (
      !decision ||
      !isReviewable(flag) ||
      guard ||
      retryAt ||
      notes.length > 500
    )
      return;
    void run(async (signal) => {
      const saved: ReviewGuard = { flag, kind: "unknown" };
      onGuard(saved);
      setMessage("");
      try {
        const reviewed = await fraudReviewApi.review(
          client,
          flag,
          decision,
          notes,
          csrfToken,
          signal,
        );
        if (signal.aborted) return;
        onObserved(reviewed);
        onGuard();
        close();
        setMessage(`Đã ghi nhận quyết định ${decision}.`);
      } catch (error) {
        if (signal.aborted || denied(error)) return;
        const status = error instanceof ApiError ? error.meta.status : 0;
        if (status === 401) {
          close();
          return;
        }
        if (
          status === 400 ||
          status === 422 ||
          (error instanceof ApiError && error.code === "CSRF_REQUIRED")
        ) {
          onGuard();
          setMessage(
            "Yêu cầu bị từ chối. Hãy kiểm tra ghi chú hoặc khôi phục phiên.",
          );
          return;
        }
        if (error instanceof ApiError && status === 429) {
          onGuard();
          const header = error.meta.retryAfter;
          const deadline =
            header && /^\d+$/.test(header)
              ? Date.now() + Number(header) * 1000
              : Date.parse(header ?? "");
          if (Number.isFinite(deadline) && deadline > Date.now()) {
            setRetryAt(Math.min(deadline, Date.now() + 2_147_483_647));
          }
          setMessage(
            "Đã vượt hạn mức yêu cầu. Vui lòng chờ trước khi thử lại.",
          );
          return;
        }
        close();
        const recovery =
          status === 409 ? { ...saved, kind: "conflict" as const } : saved;
        onGuard(recovery);
        setMessage(
          status === 409
            ? "Có xung đột khi thẩm định. Đang đọc lại cờ."
            : "Kết quả gửi chưa xác định. Đang đối chiếu với hệ thống.",
        );
        await reconcile(recovery, signal);
      }
    });
  }

  return (
    <>
      {!open && message && (
        <Alert type={guard ? "warning" : "info"} message={message} />
      )}
      {guard && !open ? (
        <Button
          disabled={ending}
          loading={pending}
          onClick={() => void run((signal) => reconcile(guard, signal))}
        >
          Đối chiếu cờ với hệ thống
        </Button>
      ) : (
        isReviewable(flag) && (
          <Button
            disabled={ending || pending || !!retryAt}
            onClick={() => {
              setMessage("");
              setOpen(true);
            }}
          >
            Thẩm định cờ rủi ro
          </Button>
        )
      )}
      <Modal
        title="Xác nhận thẩm định cờ rủi ro"
        open={open && !ending}
        onCancel={close}
        onOk={submit}
        okText="Xác nhận quyết định"
        cancelText="Hủy"
        confirmLoading={pending}
        closable={!pending}
        keyboard={!pending}
        maskClosable={!pending}
        okButtonProps={{
          disabled: !decision || !!guard || !!retryAt || notes.length > 500,
        }}
        cancelButtonProps={{ disabled: pending }}
      >
        <p>
          Cờ #{flag.flagId} · {flag.transferReference}
        </p>
        {message && <Alert type="warning" message={message} />}
        <Select
          aria-label="Quyết định thẩm định"
          placeholder="Chọn quyết định"
          value={decision}
          disabled={pending}
          onChange={setDecision}
          options={(Object.keys(effects) as FraudDecision[]).map((value) => ({
            value,
            label: value,
          }))}
          style={{ width: "100%" }}
        />
        {decision && <p>{effects[decision]}</p>}
        <label htmlFor="fraud-review-notes">
          Ghi chú nội bộ (không bắt buộc)
        </label>
        <Input.TextArea
          id="fraud-review-notes"
          value={notes}
          maxLength={500}
          disabled={pending}
          showCount
          onChange={(event) => setNotes(event.target.value)}
        />
        <p>Không nhập thông tin cá nhân hoặc thông tin xác thực.</p>
      </Modal>
    </>
  );
}
