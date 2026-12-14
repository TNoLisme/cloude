import { useEffect, useId, useRef, useState } from "react";
import { Alert, Button, Input } from "antd";
import { Panel, date } from "../../../components/shared";
import { ApiError, type ApiClient } from "../../../shared/api/client";
import {
  getTransactionPinStatus,
  transactionPinError,
  transactionPinSchema,
  upsertTransactionPin,
  type TransactionPinStatus,
} from "./transaction-pin-api";

type Connection = { client: ApiClient; csrfToken: string };

export function TransactionPinForm({
  client,
  csrfToken,
  status,
  onSaved,
  onCancel,
}: Connection & {
  status: TransactionPinStatus;
  onSaved: (status: TransactionPinStatus) => void;
  onCancel: () => void;
}) {
  const id = useId();
  const [method, setMethod] = useState<"pin" | "password">(
    status.configured && !status.locked ? "pin" : "password",
  );
  const [current, setCurrent] = useState("");
  const [pin, setPin] = useState("");
  const [confirm, setConfirm] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const request = useRef<AbortController | null>(null);
  useEffect(() => () => request.current?.abort(), []);

  const clear = () => {
    setCurrent("");
    setPin("");
    setConfirm("");
  };

  async function submit() {
    if (request.current) return;
    if (!transactionPinSchema.safeParse(pin).success || pin !== confirm) {
      setError("Nhập mã PIN mới gồm 6 chữ số và xác nhận đúng mã này.");
      clear();
      return;
    }
    if (method === "pin" && current === pin) {
      setError("Mã PIN mới phải khác mã PIN hiện tại.");
      clear();
      return;
    }
    const abort = new AbortController();
    request.current = abort;
    clear();
    setError("");
    setBusy(true);
    try {
      const result = await upsertTransactionPin(
        client,
        csrfToken,
        pin,
        method === "pin"
          ? { currentPin: current }
          : { currentPassword: current },
        abort.signal,
      );
      if (!abort.signal.aborted) onSaved(result);
    } catch (failure) {
      if (!abort.signal.aborted) {
        setError(transactionPinError(failure, method === "password"));
        if (
          failure instanceof ApiError &&
          failure.code === "AUTH_CHALLENGE_LOCKED"
        )
          setMethod("password");
      }
    } finally {
      request.current = null;
      if (!abort.signal.aborted) setBusy(false);
    }
  }

  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        void submit();
      }}
    >
      {status.configured && (
        <div>
          <label htmlFor={id + "-method"}>Xác thực bằng</label>
          <select
            id={id + "-method"}
            value={method}
            disabled={busy}
            onChange={(event) => {
              clear();
              setError("");
              setMethod(event.target.value === "pin" ? "pin" : "password");
            }}
          >
            <option value="pin">Mã PIN hiện tại</option>
            <option value="password">Mật khẩu đăng nhập</option>
          </select>
        </div>
      )}
      <div>
        <label htmlFor={id + "-current"}>
          {method === "pin" ? "Mã PIN hiện tại" : "Mật khẩu đăng nhập"}
        </label>
        <Input
          id={id + "-current"}
          type="password"
          inputMode={method === "pin" ? "numeric" : undefined}
          autoComplete={method === "pin" ? "off" : "current-password"}
          maxLength={method === "pin" ? 6 : 128}
          value={current}
          disabled={busy}
          onChange={(event) => setCurrent(event.target.value)}
        />
      </div>
      <div>
        <label htmlFor={id + "-new"}>Mã PIN mới</label>
        <Input
          id={id + "-new"}
          type="password"
          inputMode="numeric"
          maxLength={6}
          autoComplete="off"
          value={pin}
          disabled={busy}
          onChange={(event) => setPin(event.target.value)}
        />
      </div>
      <div>
        <label htmlFor={id + "-confirm"}>Xác nhận mã PIN mới</label>
        <Input
          id={id + "-confirm"}
          type="password"
          inputMode="numeric"
          maxLength={6}
          autoComplete="off"
          value={confirm}
          disabled={busy}
          onChange={(event) => setConfirm(event.target.value)}
        />
      </div>
      {error && <Alert role="alert" type="error" message={error} />}
      <Button
        type="primary"
        htmlType="submit"
        loading={busy}
        disabled={
          !current ||
          !pin ||
          !confirm ||
          (method === "pin" && !transactionPinSchema.safeParse(current).success)
        }
      >
        Lưu mã PIN
      </Button>
      <Button
        disabled={busy}
        onClick={() => {
          clear();
          onCancel();
        }}
      >
        Quay lại
      </Button>
    </form>
  );
}

export function TransactionPinPanel({ client, csrfToken }: Connection) {
  const [status, setStatus] = useState<TransactionPinStatus>();
  const [error, setError] = useState("");
  const [editing, setEditing] = useState(false);
  const [reload, setReload] = useState(0);

  useEffect(() => {
    const request = new AbortController();
    void getTransactionPinStatus(client, request.signal)
      .then((value) => {
        if (!request.signal.aborted) setStatus(value);
      })
      .catch((failure) => {
        if (!request.signal.aborted) setError(transactionPinError(failure));
      });
    return () => request.abort();
  }, [client, reload]);

  if (status && !status.enabled) return null;
  return (
    <Panel title="Mã PIN giao dịch">
      {error ? (
        <>
          <Alert role="alert" type="error" message={error} />
          <Button
            onClick={() => {
              setError("");
              setReload((value) => value + 1);
            }}
          >
            Tải lại trạng thái PIN
          </Button>
        </>
      ) : !status ? (
        <p role="status">Đang tải trạng thái PIN.</p>
      ) : (
        <>
          <p role="status">
            {status.locked && status.lockedUntil
              ? `Đang tạm khóa đến ${date(status.lockedUntil)}`
              : status.configured
                ? "Đã thiết lập"
                : "Chưa thiết lập"}
          </p>
          {editing ? (
            <TransactionPinForm
              client={client}
              csrfToken={csrfToken}
              status={status}
              onSaved={(value) => {
                setStatus(value);
                setEditing(false);
              }}
              onCancel={() => {
                setEditing(false);
                setReload((value) => value + 1);
              }}
            />
          ) : (
            <Button onClick={() => setEditing(true)}>
              {status.configured
                ? "Đổi mã PIN giao dịch"
                : "Thiết lập mã PIN giao dịch"}
            </Button>
          )}
        </>
      )}
    </Panel>
  );
}
