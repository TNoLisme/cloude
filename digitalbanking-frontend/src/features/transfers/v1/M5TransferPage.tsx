import { AccountNumberField } from "../../../shared/ui/AccountNumberField";
import { ownerNumber } from "../../../shared/lib/owner-number";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Alert, Button, Descriptions, Form, Input, Select } from "antd";
import { Heading, Panel, date } from "../../../components/shared";
import { formatMoney, wholeVndToMoney } from "../../../shared/lib/money";
import styles from "./TransferForm.module.css";
import summaryStyles from "./TransferSummary.module.css";
import {
  ArrowLeftOutlined,
  ClockCircleOutlined,
  MobileOutlined,
} from "@ant-design/icons";
import otpStyles from "../../../shared/ui/OtpChallenge.module.css";
import { OtpCodeInput } from "../../../shared/ui/OtpCodeInput";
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
import { purposeLabels, type TransferPurpose } from "./transfer-purpose";
import { transferRecovery } from "./transfer-recovery";
import { TransferReceipt } from "./TransferReceipt";
import { Icon } from "../../../components/icons";
import { CooldownNotice } from "../../../shared/ui/feedback";
import { ApiError } from "../../../shared/api/client";
import { TransactionPinForm } from "../../auth/v1/TransactionPinPanel";
import {
  getTransactionPinStatus,
  transactionPinError,
  transactionPinSchema,
  verifyTransactionPin,
  type TransactionPinStatus,
} from "../../auth/v1/transaction-pin-api";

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
  const [showSource, setShowSource] = useState(false);
  const [showDestination, setShowDestination] = useState(false);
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
  const [pinStep, setPinStep] = useState<{
    status: TransactionPinStatus;
    key: string;
    retry: boolean;
  }>();
  const [pin, setPin] = useState("");
  const [pinError, setPinError] = useState("");
  const [pinBusy, setPinBusy] = useState(false);
  const pinRequest = useRef<AbortController | null>(null);
  useEffect(() => () => pinRequest.current?.abort(), []);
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
  const destinations = active.filter((a) => a.accountId !== source);
  const editing = state.phase === "idle" && !review;
  // Keep the user's input separate from the exact Money string sent to the API.
  const apiAmount = wholeVndToMoney(amount) ?? "";
  const amountInvalid =
    amountTouched && !transferAmountSchema.safeParse(apiAmount).success;
  const parsed = transferInputSchema.safeParse({
    sourceAccountId: source,
    destination: own
      ? { accountId: destination }
      : { accountNumber: verified?.accountNumber },
    amount: apiAmount,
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
  const otpSeconds = Math.max(
    0,
    Math.ceil(
      (Date.parse(state.challenge?.expiresAt ?? "") - Date.now()) / 1000,
    ) || 0,
  );
  const otpCountdown = `${String(Math.floor(otpSeconds / 60)).padStart(2, "0")}:${String(otpSeconds % 60).padStart(2, "0")}`;
  const page = useRef<HTMLDivElement>(null);
  const previousStep = useRef<string | null>(null);
  const step = pinStep
    ? "pin"
    : challenge
      ? "challenge"
      : state.phase === "idle"
        ? review
          ? "review"
          : "editing"
        : ["completed", "failed"].includes(state.phase)
          ? "result"
          : state.phase;
  useEffect(() => {
    if (
      step === "editing" &&
      previousStep.current &&
      previousStep.current !== "editing"
    ) {
      document.getElementById("transfer-amount")?.focus();
    } else if (
      ["review", "pin", "challenge", "unknown", "result"].includes(step)
    ) {
      page.current
        ?.querySelector<HTMLElement>(`[data-transfer-step="${step}"] h2`)
        ?.focus();
    }
    previousStep.current = step;
  }, [step]);
  const pinLocked =
    !!pinStep?.status.lockedUntil &&
    Date.parse(pinStep.status.lockedUntil) > Date.now();
  const waitSeconds = controller.waitSeconds();
  const pinDisabled = pinBusy || pinLocked || waitSeconds > 0;

  async function runPinAction(action: (signal: AbortSignal) => Promise<void>) {
    if (pinRequest.current || controller.waitSeconds() > 0) return;
    const request = new AbortController();
    pinRequest.current = request;
    setPinBusy(true);
    setPinError("");
    try {
      await action(request.signal);
    } catch (error) {
      if (request.signal.aborted) return;
      if (error instanceof ApiError) {
        if (controller.applyPinRateLimit(error)) return;
        const remaining = error.problem?.remainingAttempts;
        const until = error.problem?.lockedUntil;
        const lockedUntil =
          typeof until === "string" && Number.isFinite(Date.parse(until))
            ? until
            : null;
        setPinStep((current) => {
          if (!current) return current;
          const { status } = current;
          const hasCount =
            typeof remaining === "number" &&
            Number.isInteger(remaining) &&
            remaining >= 0 &&
            remaining <= status.maxAttempts;
          if (!hasCount && !lockedUntil) return current;
          return {
            ...current,
            status: {
              ...status,
              remainingAttempts: hasCount
                ? remaining
                : status.remainingAttempts,
              locked: !!lockedUntil,
              lockedUntil,
            },
          };
        });
        if (lockedUntil && pinStep) return;
      }
      setPinError(transactionPinError(error));
    } finally {
      pinRequest.current = null;
      if (!request.signal.aborted) setPinBusy(false);
    }
  }

  function openPin(retry = false) {
    if (!review) return;
    return runPinAction(async (signal) => {
      const status = await getTransactionPinStatus(reader.client, signal);
      if (signal.aborted) return;
      if (status.enabled) {
        setPinStep({ status, key: crypto.randomUUID(), retry });
      } else if (retry) {
        await controller.retryAfterPinDisabled();
      } else {
        advisoryMemory.current = undefined;
        controller.start(review);
      }
    });
  }

  function confirmPin() {
    if (
      pinDisabled ||
      !review ||
      !pinStep ||
      !transactionPinSchema.safeParse(pin).success
    )
      return;
    setPin("");
    return runPinAction(async (signal) => {
      if (pinStep.retry) {
        await controller.retry(pin);
      } else {
        const proof = await verifyTransactionPin(
          reader.client,
          csrf.current,
          pin,
          review,
          pinStep.key,
          signal,
        );
        if (signal.aborted) return;
        advisoryMemory.current = undefined;
        controller.start(review, {
          idempotencyKey: pinStep.key,
          transactionPinToken: proof.pinToken,
        });
      }
      if (!signal.aborted) setPinStep(undefined);
    });
  }

  function closePin() {
    setPin("");
    setPinError("");
    setPinStep(undefined);
  }

  const readyHint = accounts.isPending
    ? "Đang tải tài khoản nguồn."
    : accounts.isError
      ? "Hãy tải lại danh sách tài khoản để tiếp tục."
      : !active.length
        ? "Chưa có tài khoản VND đang hoạt động để chuyển tiền."
        : !active.some((a) => a.accountId === source)
          ? "Chọn tài khoản nguồn để tiếp tục."
          : own &&
              !active.some(
                (a) => a.accountId === destination && a.accountId !== source,
              )
            ? "Chọn tài khoản nhận khác tài khoản nguồn."
            : !own && !verified
              ? "Nhập số tài khoản và chờ xác minh người nhận."
              : !transferAmountSchema.safeParse(apiAmount).success
                ? "Nhập số tiền hợp lệ lớn hơn 0 để tiếp tục."
                : quota.isError
                  ? "Chưa thể chuẩn bị giao dịch. Hãy thử lại."
                  : !quota.data
                    ? "Đang chuẩn bị giao dịch."
                    : !parsed.success
                      ? "Kiểm tra lại thông tin chuyển tiền."
                      : "Thông tin đã sẵn sàng. Tiếp tục để xem lại trước khi chuyển tiền.";
  const paymentFields = (
    <>
      <div className={styles.field}>
        <label htmlFor="transfer-amount">Số tiền (VND)</label>
        <Form.Item
          validateStatus={amountInvalid ? "error" : undefined}
          help={
            amountInvalid && (
              <span id="transfer-amount-help" role="alert">
                Nhập số tiền hợp lệ lớn hơn 0, ví dụ 20000.
              </span>
            )
          }
        >
          <Input
            id="transfer-amount"
            aria-required="true"
            inputMode="numeric"
            suffix="VND"
            placeholder="20000"
            aria-describedby={
              amountInvalid ? "transfer-amount-help" : undefined
            }
            aria-invalid={amountInvalid}
            value={amount}
            disabled={!editing}
            onBlur={() => setAmountTouched(true)}
            onChange={(event) => setAmount(event.target.value)}
          />
        </Form.Item>
      </div>
      <div className={styles.field}>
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
      </div>
      <div className={styles.field}>
        <label htmlFor="transfer-description">Nội dung</label>
        <Input.TextArea
          id="transfer-description"
          maxLength={255}
          rows={3}
          value={description}
          disabled={!editing}
          onChange={(event) => setDescription(event.target.value)}
        />
      </div>
      {quota.isError && (
        <Alert
          type="error"
          message="Chưa thể chuẩn bị giao dịch. Vui lòng thử lại."
          action={<Button onClick={() => void quota.refetch()}>Thử lại</Button>}
        />
      )}
      {!review && (
        <div className={styles.submit}>
          <p id="transfer-readiness" className="field-feedback">
            {readyHint}
          </p>
          <Button
            type="primary"
            block
            disabled={!ready}
            aria-describedby="transfer-readiness"
            onClick={() => {
              if (parsed.success && ready) {
                setShowSource(false);
                setShowDestination(false);
                setReview({
                  ...parsed.data,
                  advisoryDraftId: crypto.randomUUID(),
                });
              }
            }}
          >
            Tiếp tục
          </Button>
        </div>
      )}
    </>
  );
  return (
    <div ref={page} className={styles.page}>
      <Heading title="Chuyển tiền" sub="Chuyển tiền trong Digital Banking." />
      <ol className={styles.steps} aria-label="Tiến trình chuyển tiền">
        {["Thông tin", "Xem lại", "Kết quả"].map((label, index) => {
          const current =
            step === "editing"
              ? 0
              : [
                    "review",
                    "pin",
                    "challenge",
                    "admitting",
                    "submitting",
                    "verifying",
                  ].includes(step)
                ? 1
                : 2;
          return (
            <li
              key={label}
              aria-current={current === index ? "step" : undefined}
            >
              <span>{index + 1}</span>
              {label}
            </li>
          );
        })}
      </ol>
      {state.phase === "idle" && !pinStep && (
        <>
          <div hidden={!!review} className={styles.editor}>
            <Panel narrow title="Thông tin chuyển tiền">
              {accounts.isPending && (
                <p role="status">Đang tải tài khoản nguồn.</p>
              )}
              {accounts.data && !active.length && (
                <p>Chưa có tài khoản VND đang hoạt động để chuyển tiền.</p>
              )}
              {accounts.isFetching && !accounts.isPending && (
                <p role="status">Đang cập nhật tài khoản nguồn.</p>
              )}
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
              <div className={styles.field}>
                <label htmlFor="transfer-source">Tài khoản nguồn</label>
                <AccountNumberField
                  visible={showSource}
                  onChange={setShowSource}
                  subject="số tài khoản nguồn"
                  canReveal={active.length > 0}
                >
                  <Select
                    key={String(showSource)}
                    id="transfer-source"
                    optionRender={({ label }) => (
                      <span className={styles.sourceOption}>{label}</span>
                    )}
                    aria-required="true"
                    style={{ width: "100%" }}
                    disabled={!editing}
                    value={source || undefined}
                    onChange={(id) => {
                      setSource(id);
                      setShowDestination(false);
                    }}
                    options={active.map((a, index) => ({
                      value: a.accountId,
                      label: `${ownerNumber(a, showSource, active.length > 1 ? index + 1 : undefined)} · ${formatMoney(a.availableBalance)}`,
                    }))}
                  />
                </AccountNumberField>
              </div>
              <div className={styles.field}>
                <label htmlFor="transfer-kind">Hình thức chuyển</label>
                <Select
                  id="transfer-kind"
                  style={{ width: "100%" }}
                  disabled={!editing}
                  value={own ? "own" : "bank"}
                  onChange={(v) => {
                    setOwn(v === "own");
                    setShowDestination(false);
                    setDestination("");
                    setVerified(undefined);
                  }}
                  options={[
                    { value: "bank", label: "Qua số tài khoản" },
                    { value: "own", label: "Giữa tài khoản của tôi" },
                  ]}
                />
              </div>
              {own && (
                <div className={styles.field}>
                  <label htmlFor="transfer-destination">Tài khoản nhận</label>
                  <AccountNumberField
                    visible={showDestination}
                    onChange={setShowDestination}
                    subject="số tài khoản nhận"
                    canReveal={destinations.length > 0}
                  >
                    <Select
                      key={String(showDestination)}
                      id="transfer-destination"
                      aria-required="true"
                      style={{ width: "100%" }}
                      disabled={!editing}
                      value={destination || undefined}
                      onChange={setDestination}
                      options={destinations.map((a) => ({
                        value: a.accountId,
                        label: ownerNumber(
                          a,
                          showDestination,
                          active.length > 1 ? active.indexOf(a) + 1 : undefined,
                        ),
                      }))}
                    />
                  </AccountNumberField>
                </div>
              )}
              {!own && (
                <RecipientResolvePanel
                  embedded
                  autoVerify
                  disabled={!editing}
                  client={reader.client}
                  csrfToken={csrfToken}
                  onVerified={setVerified}
                >
                  {paymentFields}
                </RecipientResolvePanel>
              )}
              {own && paymentFields}
            </Panel>
          </div>
          {review && (
            <div data-transfer-step="review">
              <Panel narrow title="Xem lại giao dịch">
                <div className={summaryStyles.summary}>
                  <div className={summaryStyles.amountBlock}>
                    <span>Số tiền chuyển</span>
                    <p className={summaryStyles.amount}>
                      {formatMoney(review.amount)}
                    </p>
                  </div>
                  <Descriptions
                    className={summaryStyles.details}
                    layout="vertical"
                    colon={false}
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
                        key: "purpose",
                        label: "Mục đích chuyển tiền",
                        children:
                          purposeLabels[review.purposeCategory ?? "UNKNOWN"],
                      },
                      {
                        key: "desc",
                        label: "Nội dung",
                        children: review.description || "Không có nội dung",
                      },
                    ]}
                  />
                </div>
                {import.meta.env.VITE_ADVISORY_SCENARIOS === "true" && (
                  <PreTransferAdvisoryPanel
                    client={reader.client}
                    csrfToken={csrfToken}
                    draft={review}
                    memory={advisoryMemory}
                  />
                )}
                {pinError && (
                  <Alert role="alert" type="error" message={pinError} />
                )}
                <div className={styles.reviewActions}>
                  <Button
                    disabled={pinBusy}
                    onClick={() => {
                      setPinError("");
                      setReview(undefined);
                    }}
                  >
                    Sửa thông tin
                  </Button>
                  <Button
                    type="primary"
                    disabled={pinBusy || waitSeconds > 0}
                    loading={pinBusy}
                    onClick={() => void openPin()}
                  >
                    Xác nhận chuyển tiền
                  </Button>
                </div>
              </Panel>
            </div>
          )}
        </>
      )}
      {pinStep && review && (
        <div data-transfer-step="pin">
          {pinStep.status.configured ? (
            <Panel narrow title="Xác thực mã PIN giao dịch">
              <p className={styles.reviewAmount}>
                {formatMoney(review.amount)}
              </p>
              <p>
                Người nhận:{" "}
                {own ? "Tài khoản của tôi" : verified?.recipient.recipientName}
              </p>
              <form
                onSubmit={(event) => {
                  event.preventDefault();
                  void confirmPin();
                }}
              >
                <div className={styles.field}>
                  <label htmlFor="transfer-pin">Mã PIN giao dịch</label>
                  <Input
                    id="transfer-pin"
                    type="password"
                    inputMode="numeric"
                    autoComplete="off"
                    maxLength={6}
                    value={pin}
                    disabled={pinDisabled}
                    aria-describedby="transfer-pin-attempts"
                    onChange={(event) => setPin(event.target.value)}
                  />
                  <p id="transfer-pin-attempts" role="status">
                    {pinLocked && pinStep.status.lockedUntil
                      ? `Đang tạm khóa đến ${date(pinStep.status.lockedUntil)}.`
                      : `Số lần thử còn lại: ${pinStep.status.lockedUntil ? pinStep.status.maxAttempts : pinStep.status.remainingAttempts}.`}
                  </p>
                </div>
                {pinError && (
                  <Alert role="alert" type="error" message={pinError} />
                )}
                <div className={styles.reviewActions}>
                  <Button disabled={pinBusy} onClick={closePin}>
                    Quay lại
                  </Button>
                  <Button
                    type="primary"
                    htmlType="submit"
                    loading={pinBusy}
                    disabled={
                      pinDisabled ||
                      !transactionPinSchema.safeParse(pin).success
                    }
                  >
                    Xác nhận PIN
                  </Button>
                </div>
              </form>
            </Panel>
          ) : (
            <Panel narrow title="Thiết lập mã PIN giao dịch">
              <TransactionPinForm
                client={reader.client}
                csrfToken={csrfToken}
                status={pinStep.status}
                onSaved={(status) => setPinStep({ ...pinStep, status })}
                onCancel={closePin}
              />
            </Panel>
          )}
        </div>
      )}
      {["admitting", "submitting", "verifying"].includes(state.phase) && (
        <p role="status">Đang xử lý, vui lòng chờ.</p>
      )}
      {state.message && !pinStep && (
        <Alert
          role="alert"
          type={state.phase === "unknown" ? "warning" : "info"}
          message={state.message}
        />
      )}
      {challenge && (
        <section
          className={otpStyles.transfer}
          data-transfer-step="challenge"
          aria-labelledby="transfer-otp-title"
        >
          <div
            className={otpStyles.countdown}
            role="timer"
            aria-label="Thời gian còn lại của mã OTP"
            data-expired={otpSeconds === 0}
          >
            <ClockCircleOutlined aria-hidden="true" />
            <span>Còn lại</span>
            <strong>{otpCountdown}</strong>
          </div>
          <div className={otpStyles.card}>
            <header className={otpStyles.header}>
              <div className={otpStyles.illustration} aria-hidden="true">
                <MobileOutlined className={otpStyles.phone} />
                <span className={otpStyles.bubble}>•••</span>
              </div>
              <h2 id="transfer-otp-title" tabIndex={-1}>
                Xác thực chuyển tiền
              </h2>
              <p>
                Nhập mã OTP gửi tới{" "}
                <strong>
                  {state.challenge?.maskedDestination ??
                    "kênh xác thực đã đăng ký"}
                </strong>{" "}
                để xác nhận chuyển tiền.
              </p>
            </header>
            <div className={otpStyles.status} role="status" aria-live="polite">
              {otpSeconds === 0
                ? "Mã OTP đã hết hạn. Vui lòng gửi lại mã nếu được phép hoặc hủy xác minh."
                : null}
            </div>
            <form
              onSubmit={(event) => {
                event.preventDefault();
                if (!otp || !controller.canVerify()) return;
                const value = otp;
                setOtp("");
                void controller.verify(value);
              }}
              aria-busy={controller.isBusy()}
            >
              <label htmlFor="transfer-otp">Mã OTP</label>
              <OtpCodeInput
                id="transfer-otp"
                value={otp}
                disabled={!controller.canVerify()}
                onChange={(e) => setOtp(e.target.value)}
              />
              <Button
                className={otpStyles.submit}
                type="primary"
                htmlType="submit"
                block
                loading={state.phase === "verifying"}
                disabled={!otp || !controller.canVerify()}
              >
                Xác minh OTP
              </Button>
            </form>
            <div className={otpStyles.actions}>
              <Button
                type="link"
                disabled={!controller.canResend()}
                onClick={() => {
                  setOtp("");
                  void controller.resend();
                }}
              >
                Gửi lại OTP
              </Button>
              <Button
                type="link"
                disabled={controller.isBusy()}
                onClick={() => {
                  setOtp("");
                  controller.cancelUncreated();
                }}
              >
                Hủy xác minh
              </Button>
            </div>
          </div>
        </section>
      )}
      {state.phase === "unknown" && !pinStep && (
        <div data-transfer-step="unknown">
          <div className="banking-status-icon">
            <Icon name="history" />
          </div>
          <Panel narrow title="Chưa xác định kết quả">
            <p>
              Giao dịch đang được kiểm tra. Hãy kiểm tra trạng thái trước khi
              chuyển tiền lần nữa.
            </p>
            {pinError && <Alert role="alert" type="error" message={pinError} />}
            <Button
              disabled={!controller.canRetry() || pinBusy}
              onClick={() =>
                void (state.pinRefreshRequired
                  ? openPin(true)
                  : controller.retry())
              }
            >
              {state.pinRefreshRequired
                ? "Xác thực lại mã PIN"
                : "Thử lại giao dịch"}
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
        </div>
      )}
      <CooldownNotice seconds={waitSeconds} />
      {["completed", "failed"].includes(state.phase) && state.reference && (
        <div data-transfer-step="result">
          <TransferReceipt
            key={state.reference}
            client={reader.client}
            userId={userId}
            reference={state.reference}
            status={state.phase === "completed" ? "COMPLETED" : "FAILED"}
            receipt={state.receipt}
          />
        </div>
      )}
      {["completed", "failed", "rejected", "blocked"].includes(state.phase) && (
        <div className={summaryStyles.nextTransaction}>
          <Button
            type="primary"
            size="large"
            icon={<ArrowLeftOutlined aria-hidden="true" />}
            onClick={() => {
              setReview(undefined);
              setOtp("");
              controller.reset();
            }}
          >
            Thực hiện giao dịch khác
          </Button>
        </div>
      )}
    </div>
  );
}
