import { useState } from "react";
import { Alert, Button, Descriptions, Space } from "antd";
import { z } from "zod";
import type { AuthResponse } from "../../../shared/auth/contracts";
import type { v1ApprovalApi as approvalApi } from "../v2/approval-api";
import {
  ApprovalActionDialog,
  type ApprovalAction,
  type ApprovalTransport,
} from "./ApprovalActionDialog";
export function RetentionDecision({
  detail,
  user,
  onRefresh,
  ...transport
}: ApprovalTransport & {
  detail: Awaited<ReturnType<typeof approvalApi.detail>>;
  user: AuthResponse["user"];
  onRefresh: () => void;
}) {
  const [action, setAction] = useState<ApprovalAction>();
  const payload = z
    .object({
      operation: z.enum(["PLACE", "RELEASE"]),
      holdId: z.string().uuid(),
      scopeType: z.enum([
        "CUSTOMER",
        "ACCOUNT",
        "TRANSFER",
        "AUDIT_LOG",
        "DATA_SCOPE",
      ]),
      scopeId: z.string().max(64),
      reasonCode: z.enum(["INVESTIGATION", "DISPUTE", "LEGAL_REQUEST"]),
    })
    .safeParse(detail.payload);
  if (!payload.success)
    return (
      <Alert
        type="error"
        message="Payload legal hold không hợp lệ. Vui lòng tải lại."
      />
    );
  const p = payload.data;
  const mayDecide =
    user.userType === "STAFF" &&
    user.roles.includes("ADMIN") &&
    !user.roles.includes("CUSTOMER") &&
    user.privileges.includes("CHECKER") &&
    detail.maker.userId !== user.userId &&
    detail.status === "PENDING";
  return (
    <>
      <Descriptions
        column={1}
        items={[
          {
            key: "operation",
            label: "Thao tác",
            children:
              p.operation === "PLACE" ? "Đặt legal hold" : "Gỡ legal hold",
          },
          {
            key: "scope",
            label: "Phạm vi",
            children: `${p.scopeType}: ${p.scopeId}`,
          },
          { key: "hold", label: "Hold ID", children: p.holdId },
          { key: "reason", label: "Lý do", children: p.reasonCode },
        ]}
      />
      <Alert
        type="info"
        message="Mọi legal hold đang hiệu lực chặn toàn bộ archive. Dữ liệu gốc luôn được giữ nguyên."
      />
      {mayDecide && (
        <Space>
          {(["APPROVE", "REJECT"] as const).map((decision) => (
            <Button
              key={decision}
              onClick={() =>
                setAction({
                  kind: "decide",
                  resource: "retention/holds",
                  approvalId: detail.approvalId,
                  body: { decision },
                })
              }
            >
              {decision === "APPROVE"
                ? "Duyệt legal hold"
                : "Từ chối legal hold"}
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
                ? "Từ chối đề nghị"
                : "Xác nhận áp dụng đề nghị"}{" "}
              {p.operation}: {p.scopeType} {p.scopeId}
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
