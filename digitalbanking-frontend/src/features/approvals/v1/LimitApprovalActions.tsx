import { useEffect, useRef, useState } from "react";
import { Alert, Button, Descriptions, Input, Modal, Select } from "antd";
import { useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "react-router-dom";
import { z } from "zod";
import { ApiError, type ApiClient } from "../../../shared/api/client";
import { isApiId } from "../../../shared/lib/id";
import {
  isMoney,
  moneyToMinorUnits,
  formatMoney,
} from "../../../shared/lib/money";
import { Panel, date } from "../../../components/shared";
import type { components } from "../../../shared/api/generated/openapi";
import type { AuthResponse } from "../../../shared/auth/contracts";
import { approvalApi } from "../v2/approval-api";

type LimitRequest = components["schemas"]["LimitChangeRequest"];
type DecisionRequest = components["schemas"]["LimitApprovalRequest"];
type User = AuthResponse["user"];
type Detail = Awaited<ReturnType<typeof approvalApi.detail>>;
type Transport = { client: ApiClient; csrf: string };
type Action =
  | { kind: "create"; body: LimitRequest }
  | { kind: "decide"; approvalId: string; body: DecisionRequest };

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
  requestType: z.literal("LIMIT_CHANGE"),
  status: z.enum(["PENDING", "APPLIED", "REJECTED"]),
});
const money = z.string().refine(isMoney);
const amounts = z.object({ perTransactionLimit: money, dailyLimit: money });
const reviewSchema = z.object({
  customerId: z.string().refine(isApiId),
  accountId: z.string().refine(isApiId).nullable(),
  current: amounts
    .extend({ version: z.number().int().positive() })
    .nullable()
    .optional(),
  proposed: amounts.extend({
    effectiveFrom: z.iso.datetime({ offset: true }).nullable(),
  }),
  reason: z.string().nullable().optional(),
});

function ActionDialog({
  client,
  csrf,
  action,
  review,
  onClose,
  onDone,
}: Transport & {
  action: Action;
  review: React.ReactNode;
  onClose: () => void;
  onDone: (approvalId: string) => void;
}) {
  const [key] = useState(() => crypto.randomUUID());
  const [challenge, setChallenge] = useState<Challenge>();
  const [otp, setOtp] = useState("");
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState<string>();
  const [retryAt, setRetryAt] = useState(0);
  const [uncertain, setUncertain] = useState(false);
  const [refreshRequired, setRefreshRequired] = useState(false);
  const active = useRef<AbortController | null>(null);
  const proof = useRef<string | undefined>(undefined);
  useEffect(() => () => active.current?.abort(), []);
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
          ? "/admin/limits"
          : `/admin/limits/${action.approvalId}/approve`;
      const response = await client.request(path, {
        method: "POST",
        csrfToken: csrf,
        signal,
        body: action.body,
        idempotencyKey: key,
        stepUpChallenge: proof.current,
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
                  ? "Dịch vụ hạn mức tạm thời không khả dụng. Dữ liệu nhập được giữ lại."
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
          ? "Xác nhận đề xuất hạn mức"
          : "Xác nhận quyết định"
      }
      onCancel={busy || uncertain ? undefined : onClose}
      closable={!busy && !uncertain}
      maskClosable={false}
      keyboard={!busy && !uncertain}
      footer={[
        <Button key="cancel" disabled={busy || uncertain} onClick={onClose}>
          Quay lại
        </Button>,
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

function ReviewAmounts({ value }: { value: z.infer<typeof amounts> }) {
  return (
    <span>
      {formatMoney(value.perTransactionLimit)}/lệnh ·{" "}
      {formatMoney(value.dailyLimit)}/ngày
    </span>
  );
}

export function LimitProposal({
  client,
  csrf,
  customerId,
  accounts,
}: Transport & {
  customerId: string;
  accounts: Array<{ accountId: string; accountNumberMasked: string }>;
}) {
  const navigate = useNavigate();
  const query = useQueryClient();
  const [open, setOpen] = useState(false);
  const [accountId, setAccountId] = useState("");
  const [per, setPer] = useState("");
  const [daily, setDaily] = useState("");
  const [reason, setReason] = useState("");
  const [effectiveFrom, setEffectiveFrom] = useState("");
  const [action, setAction] = useState<Action>();
  const perAmount = money.safeParse(per);
  const dailyAmount = money.safeParse(daily);
  const when = z.iso.datetime({ offset: true }).safeParse(effectiveFrom);
  const eligibleAccount =
    !accountId || accounts.some((account) => account.accountId === accountId);
  const valid =
    perAmount.success &&
    dailyAmount.success &&
    eligibleAccount &&
    moneyToMinorUnits(perAmount.data) > 0n &&
    moneyToMinorUnits(perAmount.data) <= moneyToMinorUnits(dailyAmount.data) &&
    moneyToMinorUnits(perAmount.data) <= 5000000000n &&
    moneyToMinorUnits(dailyAmount.data) <= 10000000000n &&
    (!effectiveFrom || when.success);
  return (
    <Panel title="Hạn mức khách hàng">
      {!open ? (
        <Button onClick={() => setOpen(true)}>Đề xuất hạn mức</Button>
      ) : (
        <form
          onSubmit={(event) => {
            event.preventDefault();
            if (valid)
              setAction({
                kind: "create",
                body: {
                  customerId,
                  accountId: accountId || null,
                  currency: "VND",
                  perTransactionLimit: per,
                  dailyLimit: daily,
                  ...(reason.trim() ? { reason: reason.trim() } : {}),
                  ...(effectiveFrom ? { effectiveFrom } : {}),
                },
              });
          }}
        >
          <Descriptions
            column={1}
            items={[
              { key: "customer", label: "Customer ID", children: customerId },
            ]}
          />
          <label htmlFor="limit-account">Phạm vi hạn mức</label>
          <Select
            id="limit-account"
            value={accountId}
            onChange={setAccountId}
            style={{ display: "block", maxWidth: 360 }}
            options={[
              { value: "", label: "Khách hàng" },
              ...accounts.map((account) => ({
                value: account.accountId,
                label: account.accountNumberMasked,
              })),
            ]}
          />
          <label htmlFor="limit-per">Hạn mức mỗi giao dịch (VND)</label>
          <Input
            id="limit-per"
            inputMode="decimal"
            placeholder="5000000.00"
            value={per}
            onChange={(event) => setPer(event.target.value)}
          />
          <label htmlFor="limit-daily">Hạn mức trong ngày (VND)</label>
          <Input
            id="limit-daily"
            inputMode="decimal"
            placeholder="20000000.00"
            value={daily}
            onChange={(event) => setDaily(event.target.value)}
          />
          <label htmlFor="limit-reason">Lý do</label>
          <Input.TextArea
            id="limit-reason"
            maxLength={500}
            value={reason}
            onChange={(event) => setReason(event.target.value)}
          />
          <label htmlFor="limit-effective">
            Hiệu lực dự kiến (ISO 8601, tùy chọn)
          </label>
          <Input
            id="limit-effective"
            placeholder="2026-12-05T09:00:00+07:00"
            value={effectiveFrom}
            onChange={(event) => setEffectiveFrom(event.target.value)}
          />
          <p>
            Nhập số với hai chữ số thập phân. Trần 50 triệu/lệnh và 100
            triệu/ngày.
          </p>
          <Button
            htmlType="submit"
            type="primary"
            disabled={!valid || Boolean(action)}
          >
            Xem lại đề xuất
          </Button>
        </form>
      )}
      {action?.kind === "create" && (
        <ActionDialog
          client={client}
          csrf={csrf}
          action={action}
          onClose={() => setAction(undefined)}
          onDone={(id) => {
            setAction(undefined);
            void query.invalidateQueries({ queryKey: ["staff-v1"] });
            void navigate(`/staff/approvals/${id}`);
          }}
          review={
            <>
              <p>
                Khách hàng {action.body.customerId}
                {action.body.accountId &&
                  ` · Tài khoản ${action.body.accountId}`}
              </p>
              <ReviewAmounts value={action.body} />
              <p>
                Hiệu lực dự kiến{" "}
                {action.body.effectiveFrom
                  ? date(action.body.effectiveFrom)
                  : "khi được duyệt"}
                .
              </p>
              {action.body.reason && <p>{action.body.reason}</p>}
            </>
          }
        />
      )}
    </Panel>
  );
}

export function LimitDecision({
  client,
  csrf,
  user,
  detail,
  onRefresh,
}: Transport & {
  user: User;
  detail: Detail;
  onRefresh: () => void;
}) {
  const query = useQueryClient();
  const [note, setNote] = useState("");
  const [action, setAction] = useState<Action>();
  const parsed = reviewSchema.safeParse(detail.payload);
  if (detail.requestType !== "LIMIT_CHANGE") return null;
  const payload = parsed.success ? parsed.data : null;
  const targetMatches =
    payload &&
    (detail.targetType === "CUSTOMER"
      ? payload.accountId === null && detail.targetId === payload.customerId
      : detail.targetType === "ACCOUNT" &&
        detail.targetId === payload.accountId);
  const mayDecide =
    targetMatches &&
    payload.current !== undefined &&
    detail.status === "PENDING" &&
    detail.maker.userId !== user.userId &&
    user.privileges.includes("CHECKER");
  return (
    <>
      {targetMatches && (
        <Descriptions
          column={1}
          items={[
            {
              key: "proposal",
              label: "Hạn mức đề xuất",
              children: <ReviewAmounts value={payload.proposed} />,
            },
            {
              key: "effective",
              label: "Hiệu lực dự kiến",
              children: payload.proposed.effectiveFrom
                ? date(payload.proposed.effectiveFrom)
                : "Khi được duyệt",
            },
            ...(payload.current !== undefined
              ? [
                  {
                    key: "current",
                    label: "Hạn mức hiện tại của phạm vi",
                    children: payload.current ? (
                      <ReviewAmounts value={payload.current} />
                    ) : (
                      "Chưa có cấu hình hiệu lực"
                    ),
                  },
                ]
              : []),
            ...(payload.reason
              ? [{ key: "reason", label: "Lý do", children: payload.reason }]
              : []),
          ]}
        />
      )}
      {mayDecide ? (
        <>
          <label htmlFor="limit-decision-note">Ghi chú quyết định</label>
          <Input.TextArea
            id="limit-decision-note"
            maxLength={500}
            value={note}
            onChange={(event) => setNote(event.target.value)}
          />
          {(["APPROVE", "REJECT"] as const).map((decision) => (
            <Button
              key={decision}
              type={decision === "APPROVE" ? "primary" : "default"}
              disabled={Boolean(action)}
              onClick={() =>
                setAction({
                  kind: "decide",
                  approvalId: detail.approvalId,
                  body: {
                    decision,
                    ...(note.trim() ? { decisionNote: note.trim() } : {}),
                  },
                })
              }
            >
              {decision === "APPROVE" ? "Phê duyệt" : "Từ chối"}
            </Button>
          ))}
        </>
      ) : (
        <Button disabled>Duyệt / từ chối</Button>
      )}
      {action?.kind === "decide" && (
        <ActionDialog
          client={client}
          csrf={csrf}
          action={action}
          onClose={() => {
            setAction(undefined);
            onRefresh();
          }}
          onDone={() => {
            setAction(undefined);
            setNote("");
            void query.invalidateQueries({ queryKey: ["staff-v1"] });
          }}
          review={
            <p>
              {action.body.decision === "APPROVE" ? "Phê duyệt" : "Từ chối"}
              {" yêu cầu #"}
              {action.approvalId}.
              {action.body.decisionNote &&
                ` Ghi chú: ${action.body.decisionNote}`}
            </p>
          }
        />
      )}
    </>
  );
}
