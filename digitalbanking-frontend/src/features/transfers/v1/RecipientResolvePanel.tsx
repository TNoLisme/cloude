import { useEffect, useRef, useState } from "react";
import { Alert, Button, Descriptions, Input } from "antd";
import { Heading, Panel } from "../../../components/shared";
import { ApiError, type ApiClient } from "../../../shared/api/client";
import { resolveRecipient, type Recipient } from "./recipient-api";

/** GAP-02 only. PII lives in local component memory, never React Query, storage, or URL. */
export function RecipientResolvePanel({
  client,
  csrfToken,
  embedded = false,
  disabled = false,
  onVerified,
}: {
  client: ApiClient;
  csrfToken: string;
  embedded?: boolean;
  disabled?: boolean;
  onVerified?: (value?: {
    accountNumber: string;
    recipient: Recipient;
  }) => void;
}) {
  const [number, setNumber] = useState("");
  const [recipient, setRecipient] = useState<Recipient>();
  const [busy, setBusy] = useState(false);
  const [review, setReview] = useState(false);
  const [error, setError] = useState("");
  const [retryAt, setRetryAt] = useState(0);
  const [now, setNow] = useState(0);
  const epoch = useRef(0);
  const active = useRef<AbortController | null>(null);
  useEffect(
    () => () => {
      epoch.current++;
      active.current?.abort();
    },
    [],
  );
  useEffect(() => {
    if (!retryAt) return;
    const timer = setInterval(() => setNow(Date.now()), 250);
    return () => clearInterval(timer);
  }, [retryAt]);
  const wait = Math.max(0, Math.ceil((retryAt - now) / 1000));
  function changeNumber(value: string) {
    epoch.current++;
    active.current?.abort();
    setNumber(value);
    setRecipient(undefined);
    onVerified?.(undefined);
    setReview(false);
    setError("");
    setBusy(false);
  }
  async function verify() {
    if (disabled || busy || wait > 0 || !/^[0-9]{6,20}$/.test(number)) return;
    const version = ++epoch.current;
    const request = new AbortController();
    active.current = request;
    setRecipient(undefined);
    onVerified?.(undefined);
    setReview(false);
    setBusy(true);
    setError("");
    try {
      const result = await resolveRecipient(
        client,
        number,
        csrfToken,
        request.signal,
      );
      if (version === epoch.current) {
        setRecipient(result);
        onVerified?.({ accountNumber: number, recipient: result });
      }
    } catch (failure) {
      if (version !== epoch.current || request.signal.aborted) return;
      if (failure instanceof ApiError && failure.code === "RATE_LIMITED") {
        const raw = failure.meta.retryAfter;
        const seconds = raw && /^[0-9]+$/.test(raw) ? Number(raw) : NaN;
        const date = raw ? Date.parse(raw) : NaN;
        const deadline = Number.isFinite(seconds)
          ? Date.now() + seconds * 1000
          : date;
        if (Number.isFinite(deadline)) {
          setNow(Date.now());
          setRetryAt(deadline);
        }
        setError(
          "Bạn đã kiểm tra quá nhiều lần. Vui lòng chờ trước khi thử lại.",
        );
      } else {
        setError(
          failure instanceof ApiError &&
            failure.code === "RECIPIENT_UNAVAILABLE"
            ? "Không thể xác minh tài khoản nhận."
            : failure instanceof ApiError
              ? failure.message
              : "Không thể xác minh. Vui lòng thử lại.",
        );
      }
    } finally {
      if (version === epoch.current) setBusy(false);
    }
  }
  return (
    <>
      {!embedded && (
        <Heading
          title="Xác minh người nhận"
          sub="Kiểm tra tên người nhận trước khi tiếp tục chuyển tiền."
        />
      )}
      <Panel
        narrow
        title={review ? "Kiểm tra người nhận" : "Thông tin người nhận"}
      >
        <label htmlFor="recipient-account">Số tài khoản người nhận</label>
        <Input
          id="recipient-account"
          value={number}
          disabled={disabled}
          inputMode="numeric"
          autoComplete="off"
          maxLength={20}
          onChange={(event) => changeNumber(event.target.value)}
        />
        <Button
          onClick={() => void verify()}
          loading={busy}
          disabled={disabled || !/^[0-9]{6,20}$/.test(number) || wait > 0}
        >
          Xác minh người nhận
        </Button>
        {wait > 0 && <p role="status">Có thể thử lại sau {wait} giây.</p>}
        {error && <Alert role="alert" type="error" message={error} />}
        {recipient && (
          <Descriptions
            column={1}
            items={[
              {
                key: "name",
                label: "Tên người nhận",
                children: recipient.recipientName,
              },
              {
                key: "number",
                label: "Tài khoản nhận",
                children: recipient.accountNumberMasked,
              },
            ]}
          />
        )}
        {!embedded && (
          <Button disabled={!recipient || busy} onClick={() => setReview(true)}>
            Xem lại người nhận
          </Button>
        )}
        {review && recipient && (
          <Alert
            type="info"
            message="Hãy đối chiếu tên và tài khoản nhận. Thông tin sẽ được kiểm tra lại khi gửi lệnh."
          />
        )}
        {!embedded && (
          <>
            <p>
              Luồng gửi lệnh đang chờ hoàn tất các quyết định về xác thực và
              khôi phục kết quả.
            </p>
            <Button disabled>Gửi lệnh chuyển tiền</Button>
          </>
        )}
      </Panel>
    </>
  );
}
