import { decisionBlockReason } from "./model";
import { useState } from "react";
import { Button, Descriptions, Input, Select } from "antd";
import { useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "react-router-dom";
import { z } from "zod";
import { isApiId } from "../../../shared/lib/id";
import {
  isMoney,
  wholeVndToMoney,
  moneyToMinorUnits,
  formatMoney,
} from "../../../shared/lib/money";
import { Panel, date } from "../../../components/shared";
import type { AuthResponse } from "../../../shared/auth/contracts";
import { v1ApprovalApi as approvalApi } from "../v2/approval-api";
import {
  ApprovalActionDialog,
  type ApprovalTransport,
  type ApprovalAction,
} from "./ApprovalActionDialog";

type User = AuthResponse["user"];
type Detail = Awaited<ReturnType<typeof approvalApi.detail>>;
type Action =
  | Extract<ApprovalAction, { kind: "create"; resource: "limits" }>
  | (Extract<ApprovalAction, { kind: "decide" }> & { resource: "limits" });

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
}: ApprovalTransport & {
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
  const perAmount = money.safeParse(wholeVndToMoney(per));
  const dailyAmount = money.safeParse(wholeVndToMoney(daily));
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
                resource: "limits",
                body: {
                  customerId,
                  accountId: accountId || null,
                  currency: "VND",
                  perTransactionLimit: wholeVndToMoney(per)!,
                  dailyLimit: wholeVndToMoney(daily)!,
                  ...(reason.trim() ? { reason: reason.trim() } : {}),
                  ...(effectiveFrom ? { effectiveFrom } : {}),
                },
              });
          }}
        >
          <Descriptions
            column={1}
            items={[
              { key: "customer", label: "Mã khách hàng", children: customerId },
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
            inputMode="numeric"
            placeholder="5000000"
            value={per}
            onChange={(event) => setPer(event.target.value)}
          />
          <label htmlFor="limit-daily">Hạn mức trong ngày (VND)</label>
          <Input
            id="limit-daily"
            inputMode="numeric"
            placeholder="20000000"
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
          <p>Nhập số nguyên VND. Trần 50 triệu/lệnh và 100 triệu/ngày.</p>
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
        <ApprovalActionDialog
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
}: ApprovalTransport & {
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
  const blocked = decisionBlockReason(user, detail);
  const mayDecide = targetMatches && payload.current !== undefined && !blocked;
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
                  resource: "limits",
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
        <>
          <p id="approval-block-reason">
            {blocked ?? "Chưa đủ thông tin để duyệt đề xuất này."}
          </p>
          <Button disabled aria-describedby="approval-block-reason">
            Duyệt / từ chối
          </Button>
        </>
      )}
      {action?.kind === "decide" && (
        <ApprovalActionDialog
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
