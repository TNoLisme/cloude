import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { Alert, Button, Checkbox, Descriptions, Input } from "antd";
import { Link } from "react-router-dom";
import { Heading, Panel, date } from "../../../components/shared";
import { ApiError, type ApiClient } from "../../../shared/api/client";
import { formatMoney } from "../../../shared/lib/money";
import {
  isTransferReference,
  readTransferStatus,
  type TransferStatus,
} from "./transfer-status-api";
import {
  transferRecovery,
  type TransferRecoveryGate,
} from "./transfer-recovery";

export function TransferRecoveryNotice({
  gate = transferRecovery,
}: {
  gate?: TransferRecoveryGate;
}) {
  const state = useSyncExternalStore(
    gate.subscribe,
    gate.read,
    () => "unavailable" as const,
  );
  if (state === "clear") return null;
  return (
    <Alert
      type="warning"
      showIcon
      message={
        state === "unavailable"
          ? "Không đọc được trạng thái cần đối chiếu."
          : "Có yêu cầu chuyển tiền cần kiểm tra kết quả."
      }
      description={
        <>
          <p>
            Chưa xác định kết quả không có nghĩa là giao dịch thất bại. Hãy đối
            chiếu trước khi tạo lệnh mới.
          </p>
          <Link to="/customer/transfers/recovery">
            Kiểm tra kết quả chuyển tiền
          </Link>
        </>
      }
    />
  );
}

export function TransferRecoveryView({
  client,
  gate = transferRecovery,
}: {
  client: ApiClient;
  gate?: TransferRecoveryGate;
}) {
  const state = useSyncExternalStore(
    gate.subscribe,
    gate.read,
    () => "unavailable" as const,
  );
  const [reference, setReference] = useState(
    () => gate.currentReference() ?? "",
  );
  const [result, setResult] = useState<TransferStatus>();
  const [busy, setBusy] = useState(false);
  const [confirmed, setConfirmed] = useState(false);
  const [error, setError] = useState("");
  const [retryAt, setRetryAt] = useState(0);
  const [now, setNow] = useState(0);
  const wait = Math.max(0, Math.ceil((retryAt - now) / 1000));
  useEffect(() => {
    if (!retryAt) return;
    const timer = setInterval(() => {
      const time = Date.now();
      setNow(time);
      if (time >= retryAt) clearInterval(timer);
    }, 250);
    return () => clearInterval(timer);
  }, [retryAt]);
  const epoch = useRef(0);
  const pending = useRef<AbortController | null>(null);
  useEffect(
    () => () => {
      epoch.current++;
      pending.current?.abort();
    },
    [],
  );
  function changeReference(value: string) {
    epoch.current++;
    pending.current?.abort();
    setReference(value);
    setResult(undefined);
    setConfirmed(false);
    setError("");
    setBusy(false);
  }
  async function check() {
    if (busy || wait > 0 || !isTransferReference(reference)) return;
    const version = ++epoch.current;
    const request = new AbortController();
    pending.current = request;
    setResult(undefined);
    setConfirmed(false);
    setError("");
    setBusy(true);
    try {
      const value = await readTransferStatus(client, reference, request.signal);
      if (version !== epoch.current) return;
      setResult(value);
      try {
        gate.confirmKnownOutcome(value);
      } catch {
        setError(
          "Đã đọc được kết quả từ hệ thống nhưng chưa cập nhật được cảnh báo đối chiếu trên trình duyệt.",
        );
      }
    } catch (failure) {
      if (version !== epoch.current || request.signal.aborted) return;
      if (failure instanceof ApiError && failure.meta.status === 429) {
        const raw = failure.meta.retryAfter;
        const deadline =
          raw && /^[0-9]+$/.test(raw)
            ? Date.now() + Number(raw) * 1000
            : raw
              ? Date.parse(raw)
              : NaN;
        if (Number.isFinite(deadline)) {
          setNow(Date.now());
          setRetryAt(deadline);
        }
      }
      setError(
        failure instanceof ApiError && failure.meta.status === 404
          ? "Chưa tìm thấy giao dịch theo mã này. Điều đó không chứng minh yêu cầu trước chưa được thực hiện."
          : failure instanceof ApiError
            ? failure.message
            : "Không thể kiểm tra kết quả lúc này.",
      );
    } finally {
      if (version === epoch.current) setBusy(false);
    }
  }
  async function acknowledge() {
    if (!confirmed || busy || result?.status === "PENDING") return;
    setError("");
    setBusy(true);
    try {
      await gate.acknowledgeReconciledOutcome();
      setConfirmed(false);
    } catch {
      setError(
        "Chưa thể kết thúc đối chiếu. Có thể một yêu cầu đang gửi ở tab khác hoặc trạng thái chưa lưu được.",
      );
    } finally {
      setBusy(false);
    }
  }
  return (
    <>
      <Heading
        title="Kiểm tra kết quả chuyển tiền"
        sub="Đọc kết quả từ hệ thống hoặc đối chiếu yêu cầu chưa rõ kết quả."
      />
      <Panel title="Tra cứu bằng mã giao dịch">
        <Alert
          type="info"
          message="Mất kết nối hoặc hết thời gian chờ không có nghĩa tiền chưa được chuyển."
          description="Không tìm thấy trong lịch sử cũng chưa chứng minh yêu cầu trước không được thực hiện. Không tự gửi lại khi kết quả chưa rõ."
        />
        <label htmlFor="recovery-reference">Mã giao dịch</label>
        <Input
          id="recovery-reference"
          value={reference}
          autoComplete="off"
          onChange={(event) => changeReference(event.target.value)}
        />
        <Button
          onClick={() => void check()}
          disabled={!isTransferReference(reference) || wait > 0}
          loading={busy}
        >
          Kiểm tra trạng thái
        </Button>
        {wait > 0 && <p role="status">Có thể kiểm tra lại sau {wait} giây.</p>}
        <p>
          <Link to="/customer/history">Mở lịch sử giao dịch</Link>
        </p>
        {error && <Alert role="alert" type="error" message={error} />}
        {result && (
          <Descriptions
            column={1}
            items={[
              {
                key: "reference",
                label: "Mã giao dịch",
                children: result.reference,
              },
              {
                key: "status",
                label: "Trạng thái",
                children:
                  result.status === "COMPLETED"
                    ? "Hoàn tất"
                    : result.status === "FAILED"
                      ? "Thất bại"
                      : "Đang xử lý — tiếp tục đối chiếu",
              },
              {
                key: "amount",
                label: "Số tiền",
                children: formatMoney(result.amount),
              },
              {
                key: "source",
                label: "Nguồn",
                children: result.sourceAccount.accountNumberMasked,
              },
              {
                key: "destination",
                label: "Đích",
                children: result.destinationAccount.accountNumberMasked,
              },
              {
                key: "correlation",
                label: "Mã đối chiếu",
                children: result.correlationId,
              },
              {
                key: "created",
                label: "Thời điểm tạo",
                children: date(result.createdAt),
              },
            ]}
          />
        )}
        {state !== "clear" && (
          <>
            <Alert
              type="warning"
              message="Yêu cầu cũ vẫn cần được đối chiếu."
              description="Nếu không biết mã giao dịch, hãy đối chiếu lịch sử hoặc liên hệ nhân viên hỗ trợ. Chỉ kết thúc đối chiếu sau khi đã xác định được kết quả của đúng yêu cầu cũ."
            />
            <Checkbox
              checked={confirmed}
              onChange={(event) => setConfirmed(event.target.checked)}
              disabled={
                state === "unavailable" || result?.status === "PENDING" || busy
              }
            >
              Tôi đã xác định được kết quả của yêu cầu cũ qua lịch sử hoặc tra
              soát.
            </Checkbox>
            <p>
              Đây là xác nhận của bạn, không thực hiện, hủy hoặc gửi lại giao
              dịch.
            </p>
            <Button
              disabled={
                !confirmed ||
                state === "unavailable" ||
                result?.status === "PENDING" ||
                busy
              }
              onClick={() => void acknowledge()}
            >
              Kết thúc đối chiếu
            </Button>
          </>
        )}
      </Panel>
    </>
  );
}
