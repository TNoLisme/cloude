import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import { Alert, Button, Descriptions, Form, Input, Select } from "antd";
import { Heading, Panel, date } from "../../../components/shared";
import type { createV1CustomerReadApi } from "../../accounts/v1/customer-read-api";
import type { createV1LimitsReadApi } from "../../limits/v1/limits-read-api";
import { RecipientResolvePanel } from "./RecipientResolvePanel";
import type { Recipient } from "./recipient-api";
import {
  transferAmountSchema,
  transferInputSchema,
  type TransferInput,
} from "./transfer-api";
import { createTransferController } from "./transfer-controller";
import {
  PreTransferAdvisoryPanel,
  type AdvisoryMemory,
} from "./PreTransferAdvisoryPanel";
import { transferRecovery } from "./transfer-recovery";
import { purposeLabels, type TransferPurpose } from "./transfer-purpose";

// FE owner approval, chat 28/11/2026. OTP continuation is not an error retry.
export const M5_RETRY_POLICY = Object.freeze({
  maxManual: 3,
  withinMs: 15 * 60 * 1000,
});

export function M5TransferPage({
  reader,
  limits,
  csrfToken,
  userId,
}: {
  reader: ReturnType<typeof createV1CustomerReadApi>;
  limits: ReturnType<typeof createV1LimitsReadApi>;
  csrfToken: string;
  userId: string;
}) {
  const cache = useQueryClient();
  const csrf = useRef(csrfToken);
  useEffect(() => {
    csrf.current = csrfToken;
  }, [csrfToken]);
  const [controller] = useState(() =>
    createTransferController({
      client: reader.client,
      csrf: () => csrf.current,
      recovery: transferRecovery,
      policy: M5_RETRY_POLICY,
      onTerminal: () => {
        reader.invalidate();
        limits.invalidate();
        void cache.invalidateQueries({ queryKey: ["v1", userId] });
      },
    }),
  );
  useEffect(() => () => controller.dispose(), [controller]);
  const state = useSyncExternalStore(
    controller.subscribe,
    controller.getSnapshot,
  );
  const [, tick] = useState(0);
  useEffect(() => {
    const timer = setInterval(() => tick((n) => n + 1), 1000);
    return () => clearInterval(timer);
  }, []);
  const [source, setSource] = useState("");
  const [own, setOwn] = useState(false);
  const [destination, setDestination] = useState("");
  const [verified, setVerified] = useState<{
    accountNumber: string;
    recipient: Recipient;
  }>();
  const [amount, setAmount] = useState("");
  const [amountTouched, setAmountTouched] = useState(false);
  const [description, setDescription] = useState("");
  const [purposeCategory, setPurposeCategory] =
    useState<TransferPurpose>("UNKNOWN");
  const [review, setReview] = useState<TransferInput>();
  const advisoryMemory = useRef<AdvisoryMemory | undefined>(undefined);
  const [otp, setOtp] = useState("");
  const accounts = useQuery({
    queryKey: ["v1", userId, "transfer-accounts"],
    queryFn: ({ signal }) => reader.accounts(signal),
    retry: false,
  });
  const quota = useQuery({
    queryKey: ["v1", userId, "transfer-limits", source],
    queryFn: ({ signal }) => limits.get(source, signal),
    enabled: !!source,
    retry: false,
  });
  const active =
    accounts.data?.items.filter(
      (a) => a.status === "ACTIVE" && a.currency === "VND",
    ) ?? [];
  const editing = state.phase === "idle" && !review;
  const amountInvalid =
    amountTouched && !transferAmountSchema.safeParse(amount).success;
  const parsed = transferInputSchema.safeParse({
    sourceAccountId: source,
    destination: own
      ? { accountId: destination }
      : { accountNumber: verified?.accountNumber },
    amount,
    currency: "VND",
    description: description.trim(),
    ...(purposeCategory === "UNKNOWN" ? {} : { purposeCategory }),
  });
  const ready =
    parsed.success &&
    active.some((a) => a.accountId === source) &&
    (!own ||
      active.some(
        (a) => a.accountId === destination && a.accountId !== source,
      )) &&
    !quota.isError &&
    !!quota.data;
  const challenge = state.phase === "challenge" || state.phase === "verifying";
  const receipt = state.receipt;
  const completed = state.phase === "completed";
  const terminalAt = completed ? receipt?.completedAt : receipt?.failedAt;
  const receiptTimeLabel = terminalAt
    ? completed
      ? "Thời điểm hoàn tất"
      : "Thời điểm thất bại"
    : "Thời điểm tạo";
  return (
    <>
      <Heading
        title="Chuyển tiền"
        sub="Chuyển giữa tài khoản của tôi hoặc trong ngân hàng."
      />
      {state.phase === "idle" && (
        <>
          <Panel narrow title="Thông tin chuyển tiền">
            {accounts.isError && (
              <Alert
                type="error"
                message="Không tải được tài khoản."
                action={
                  <Button onClick={() => void accounts.refetch()}>
                    Tải lại
                  </Button>
                }
              />
            )}
            <label htmlFor="transfer-source">Tài khoản nguồn</label>
            <Select
              id="transfer-source"
              style={{ width: "100%" }}
              disabled={!editing}
              value={source || undefined}
              onChange={setSource}
              options={active.map((a) => ({
                value: a.accountId,
                label: `${a.accountNumberMasked} · ${a.availableBalance} VND`,
              }))}
            />
            <label htmlFor="transfer-kind">Loại chuyển tiền</label>
            <Select
              id="transfer-kind"
              style={{ width: "100%" }}
              disabled={!editing}
              value={own ? "own" : "bank"}
              onChange={(v) => {
                setOwn(v === "own");
                setDestination("");
                setVerified(undefined);
              }}
              options={[
                { value: "bank", label: "Trong ngân hàng" },
                { value: "own", label: "Giữa tài khoản của tôi" },
              ]}
            />
            {own && (
              <>
                <label htmlFor="transfer-destination">Tài khoản nhận</label>
                <Select
                  id="transfer-destination"
                  style={{ width: "100%" }}
                  disabled={!editing}
                  value={destination || undefined}
                  onChange={setDestination}
                  options={active
                    .filter((a) => a.accountId !== source)
                    .map((a) => ({
                      value: a.accountId,
                      label: a.accountNumberMasked,
                    }))}
                />
              </>
            )}
            <Form.Item
              label="Số tiền (VND)"
              htmlFor="transfer-amount"
              layout="vertical"
              validateStatus={amountInvalid ? "error" : undefined}
              help={
                <span
                  id="transfer-amount-help"
                  role={amountInvalid ? "alert" : undefined}
                >
                  {amountInvalid
                    ? "Nhập số tiền lớn hơn 0 và có đúng hai chữ số sau dấu chấm. Ví dụ 20000.00."
                    : "Dùng dấu chấm và hai chữ số thập phân. Ví dụ 20000.00."}
                </span>
              }
            >
              <Input
                id="transfer-amount"
                inputMode="decimal"
                aria-describedby="transfer-amount-help"
                aria-invalid={amountInvalid}
                value={amount}
                disabled={!editing}
                onBlur={() => setAmountTouched(true)}
                onChange={(e) => setAmount(e.target.value)}
              />
            </Form.Item>
            <label htmlFor="transfer-purpose">
              Mục đích chuyển tiền (tùy chọn)
            </label>
            <Select
              id="transfer-purpose"
              value={purposeCategory}
              disabled={!editing}
              onChange={setPurposeCategory}
              options={Object.entries(purposeLabels).map(([value, label]) => ({
                value,
                label,
              }))}
            />
            <label htmlFor="transfer-description">Nội dung</label>
            <Input
              aria-describedby="transfer-description-warning"
              id="transfer-description"
              maxLength={255}
              value={description}
              disabled={!editing}
              onChange={(e) => setDescription(e.target.value)}
            />
            <p id="transfer-description-warning">
              Không nhập mật khẩu, OTP, CCCD hoặc thông tin bí mật vào nội dung
              chuyển tiền.
            </p>
            {quota.data && (
              <p>
                Hạn mức mỗi giao dịch:{" "}
                {quota.data.effectivePerTransactionLimit ?? "Không có dữ liệu"};
                còn lại trong ngày:{" "}
                {quota.data.effectiveRemainingDaily ?? "Không có dữ liệu"} VND.
                BE kiểm tra lại khi gửi.
              </p>
            )}
            {quota.isError && (
              <Alert
                type="error"
                message="Không tải được hạn mức."
                action={
                  <Button onClick={() => void quota.refetch()}>Tải lại</Button>
                }
              />
            )}
          </Panel>
          {!own && (
            <RecipientResolvePanel
              embedded
              disabled={!editing}
              client={reader.client}
              csrfToken={csrfToken}
              onVerified={setVerified}
            />
          )}
          {!review && (
            <Button
              type="primary"
              disabled={!ready}
              onClick={() => {
                if (parsed.success && ready)
                  setReview({
                    ...parsed.data,
                    advisoryDraftId: crypto.randomUUID(),
                  });
              }}
            >
              Xem lại giao dịch
            </Button>
          )}
          {review && (
            <Panel narrow title="Xem lại giao dịch">
              <Descriptions
                column={1}
                items={[
                  {
                    key: "source",
                    label: "Từ tài khoản",
                    children: active.find(
                      (a) => a.accountId === review.sourceAccountId,
                    )?.accountNumberMasked,
                  },
                  {
                    key: "recipient",
                    label: "Người nhận",
                    children: own
                      ? "Tài khoản của tôi"
                      : verified?.recipient.recipientName,
                  },
                  {
                    key: "dest",
                    label: "Tài khoản nhận",
                    children: own
                      ? active.find((a) => a.accountId === destination)
                          ?.accountNumberMasked
                      : verified?.recipient.accountNumberMasked,
                  },
                  {
                    key: "amount",
                    label: "Số tiền",
                    children: `${review.amount} VND`,
                  },
                  {
                    key: "desc",
                    label: "Nội dung",
                    children: review.description,
                  },
                  {
                    key: "purpose",
                    label: "Mục đích chuyển tiền",
                    children:
                      purposeLabels[review.purposeCategory ?? "UNKNOWN"],
                  },
                ]}
              />
              {import.meta.env.VITE_ADVISORY_SCENARIOS === "true" && (
                <PreTransferAdvisoryPanel
                  client={reader.client}
                  csrfToken={csrfToken}
                  draft={review}
                  memory={advisoryMemory}
                />
              )}
              <Button onClick={() => setReview(undefined)}>
                Sửa thông tin
              </Button>
              <Button
                type="primary"
                onClick={() => {
                  advisoryMemory.current = undefined;
                  controller.start(review);
                }}
              >
                Xác nhận chuyển tiền
              </Button>
            </Panel>
          )}
        </>
      )}
      {["admitting", "submitting", "verifying"].includes(state.phase) && (
        <p role="status">Đang xử lý, vui lòng chờ.</p>
      )}
      {state.message && (
        <Alert
          role="alert"
          type={state.phase === "unknown" ? "warning" : "info"}
          message={state.message}
        />
      )}
      {challenge && (
        <Panel narrow title="Xác thực chuyển tiền">
          <p>
            Mã OTP hết hạn lúc {state.challenge?.expiresAt}. Phương thức được hỗ
            trợ trên trang: OTP.
          </p>
          <label htmlFor="transfer-otp">Mã OTP</label>
          <Input
            id="transfer-otp"
            value={otp}
            autoComplete="one-time-code"
            inputMode="numeric"
            disabled={!controller.canVerify()}
            onChange={(e) => setOtp(e.target.value)}
          />
          <Button
            disabled={!otp || !controller.canVerify()}
            onClick={() => {
              const value = otp;
              setOtp("");
              void controller.verify(value);
            }}
          >
            Xác minh OTP
          </Button>
          <Button
            disabled={!controller.canResend()}
            onClick={() => {
              setOtp("");
              void controller.resend();
            }}
          >
            Gửi lại OTP
          </Button>
          <Button
            disabled={controller.isBusy()}
            onClick={() => {
              setOtp("");
              controller.cancelUncreated();
            }}
          >
            Dừng xác minh trên trang
          </Button>
        </Panel>
      )}
      {state.phase === "unknown" && (
        <Panel narrow title="Chưa xác định kết quả">
          <p>
            Không tạo lệnh mới để thay thế. Chỉ gửi lại cùng lệnh trong giới hạn
            đã chốt.
          </p>
          <Button
            disabled={!controller.canRetry()}
            onClick={() => void controller.retry()}
          >
            Gửi lại cùng lệnh
          </Button>
          <Button
            disabled={
              !state.reference ||
              controller.isBusy() ||
              controller.waitSeconds() > 0
            }
            onClick={() => void controller.check()}
          >
            Kiểm tra trạng thái
          </Button>
        </Panel>
      )}
      {controller.waitSeconds() > 0 && (
        <p role="status">Có thể thử lại sau {controller.waitSeconds()} giây.</p>
      )}
      {["completed", "failed"].includes(state.phase) && (
        <Panel
          narrow
          title={completed ? "Chuyển tiền thành công" : "Giao dịch thất bại"}
        >
          <p>Mã giao dịch: {state.reference}</p>
          {receipt && (
            <>
              <p>
                Số tiền: {receipt.amount} {receipt.currency}
              </p>
              <p>
                {receiptTimeLabel}:{" "}
                <time dateTime={terminalAt ?? receipt.createdAt}>
                  {date(terminalAt ?? receipt.createdAt)}
                </time>
              </p>
              <p>
                Tài khoản nguồn:{" "}
                <span>{receipt.sourceAccount.accountNumberMasked}</span>
              </p>
              <p>
                Tài khoản nhận:{" "}
                <span>{receipt.destinationAccount.accountNumberMasked}</span>
              </p>
            </>
          )}
          {state.code && <p>Mã kết quả: {state.code}</p>}
        </Panel>
      )}
      {state.meta?.correlationId && (
        <p>Mã hỗ trợ của yêu cầu: {state.meta.correlationId}</p>
      )}
      {state.bodyCorrelationId && (
        <p>Mã đối chiếu kết quả gốc: {state.bodyCorrelationId}</p>
      )}
      {["completed", "failed", "rejected", "blocked"].includes(state.phase) && (
        <Button
          onClick={() => {
            setReview(undefined);
            setOtp("");
            controller.reset();
          }}
        >
          Về form chuyển tiền
        </Button>
      )}
      <p>
        <Link to="/customer/transfers/recovery">
          Đối chiếu kết quả / tra soát
        </Link>{" "}
        · <Link to="/customer/history">Lịch sử giao dịch</Link>
      </p>
    </>
  );
}
