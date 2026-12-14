import {
  accountStates,
  reasons as reasonNames,
} from "../../../shared/lib/staff-labels";
import { decisionBlockReason } from "./model";
import { useState } from "react";
import { Alert, Button, Descriptions, Space } from "antd";
import { useNavigate } from "react-router-dom";
import { z } from "zod";
import type { AuthResponse } from "../../../shared/auth/contracts";
import { isApiId } from "../../../shared/lib/id";
import type { components } from "../../../shared/api/generated/openapi";
import type { v1ApprovalApi as approvalApi } from "../v2/approval-api";
import {
  ApprovalActionDialog,
  type ApprovalAction,
  type ApprovalTransport,
} from "./ApprovalActionDialog";

type User = AuthResponse["user"];
type Request = components["schemas"]["AccountStatusChangeRequest"];
const statuses = ["ACTIVE", "LOCKED", "CLOSED"] as const;
const reasons = ["SECURITY_REVIEW", "CUSTOMER_REQUEST", "OPERATIONS"] as const;
function mayManage(user: User) {
  return (
    user.userType === "STAFF" &&
    !user.roles.includes("CUSTOMER") &&
    user.roles.some((r) => r === "ADMIN" || r === "OPERATIONS")
  );
}
export function AccountStatusProposal({
  account,
  user,
  ...transport
}: ApprovalTransport & {
  user: User;
  account: { accountId: string; status: Request["status"] };
}) {
  const [status, setStatus] = useState<Request["status"]>(
    account.status === "ACTIVE" ? "LOCKED" : "ACTIVE",
  );
  const [reason, setReason] = useState<Request["reasonCode"]>("OPERATIONS");
  const [action, setAction] = useState<ApprovalAction>();
  const navigate = useNavigate();
  if (!mayManage(user)) return null;
  if (account.status === "CLOSED")
    return <Alert type="info" message="Tài khoản đã đóng, không thể mở lại." />;
  return (
    <section aria-label="Thay đổi trạng thái tài khoản">
      <h2>Thay đổi trạng thái tài khoản</h2>
      <p>
        Chỉ có hiệu lực sau OTP và người duyệt độc lập. Đóng tài khoản yêu cầu
        cả hai số dư bằng 0; không thể mở lại sau khi đóng.
      </p>
      <label htmlFor="account-status-target">Trạng thái đề nghị</label>
      <select
        id="account-status-target"
        value={status}
        onChange={(e) => {
          const result = z.enum(statuses).safeParse(e.target.value);
          if (result.success) setStatus(result.data);
        }}
      >
        {statuses
          .filter((s) => s !== account.status)
          .map((s) => (
            <option key={s} value={s}>
              {accountStates[s]}
            </option>
          ))}
      </select>
      <label htmlFor="account-status-reason">Lý do</label>
      <select
        id="account-status-reason"
        value={reason}
        onChange={(e) => {
          const result = z.enum(reasons).safeParse(e.target.value);
          if (result.success) setReason(result.data);
        }}
      >
        {reasons.map((r) => (
          <option key={r} value={r}>
            {reasonNames[r]}
          </option>
        ))}
      </select>
      <Button
        onClick={() =>
          setAction({
            kind: "create",
            resource: "account-status",
            accountId: account.accountId,
            body: { status, reasonCode: reason },
          })
        }
        disabled={status === account.status}
      >
        Đề xuất trạng thái
      </Button>
      {action && (
        <ApprovalActionDialog
          {...transport}
          action={action}
          review={
            <p>
              Tài khoản #{account.accountId}: {accountStates[account.status]} →{" "}
              {accountStates[status]}; {reasonNames[reason]}. Chưa thay đổi cho
              tới khi có phê duyệt.
            </p>
          }
          onClose={() => setAction(undefined)}
          onDone={(id) => {
            setAction(undefined);
            void navigate(`/staff/approvals/${id}`);
          }}
        />
      )}
    </section>
  );
}
export function AccountStatusDecision({
  detail,
  user,
  onRefresh,
  ...transport
}: ApprovalTransport & {
  detail: Awaited<ReturnType<typeof approvalApi.detail>>;
  user: User;
  onRefresh: () => void;
}) {
  const [action, setAction] = useState<ApprovalAction>();
  const payload = z
    .object({
      accountId: z.string().refine(isApiId),
      previousStatus: z.enum(statuses),
      status: z.enum(statuses),
      reasonCode: z.enum(reasons),
    })
    .safeParse(detail.payload);
  if (
    !payload.success ||
    detail.targetType !== "ACCOUNT" ||
    detail.targetId !== payload.data.accountId
  )
    return (
      <Alert
        type="error"
        message="Đề nghị trạng thái không hợp lệ. Vui lòng tải lại."
      />
    );
  const p = payload.data;
  const blocked = decisionBlockReason(user, detail);
  const mayDecide = !blocked;
  return (
    <>
      <Descriptions
        column={1}
        items={[
          { key: "account", label: "Tài khoản", children: `#${p.accountId}` },
          {
            key: "status",
            label: "Trạng thái",
            children: `${accountStates[p.previousStatus]} → ${accountStates[p.status]}`,
          },
          {
            key: "reason",
            label: "Lý do",
            children: reasonNames[p.reasonCode],
          },
        ]}
      />
      <Alert
        type="info"
        message="Hệ thống kiểm lại phiên bản và số dư lúc áp dụng. Đóng tài khoản là thao tác cuối cùng, không thể mở lại."
      />
      {blocked && <p>{blocked}</p>}
      {mayDecide && (
        <Space>
          {(["APPROVE", "REJECT"] as const).map((decision) => (
            <Button
              key={decision}
              onClick={() =>
                setAction({
                  kind: "decide",
                  resource: "account-status",
                  approvalId: detail.approvalId,
                  body: { decision },
                })
              }
            >
              {decision === "APPROVE"
                ? "Duyệt trạng thái"
                : "Từ chối trạng thái"}
            </Button>
          ))}
        </Space>
      )}
      {action && (
        <ApprovalActionDialog
          {...transport}
          action={action}
          review={
            <p>
              {action.kind === "decide" && action.body.decision === "REJECT"
                ? "Từ chối"
                : "Duyệt"}{" "}
              tài khoản #{p.accountId}: {accountStates[p.previousStatus]} →{" "}
              {accountStates[p.status]}; {reasonNames[p.reasonCode]}
            </p>
          }
          onClose={() => setAction(undefined)}
          onDone={() => {
            setAction(undefined);
            onRefresh();
          }}
        />
      )}
    </>
  );
}
