import { entities, reasons } from "../../../shared/lib/staff-labels";
import { decisionBlockReason } from "./model";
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
        message="Nội dung yêu cầu giữ dữ liệu không hợp lệ. Vui lòng tải lại."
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
          {
            key: "operation",
            label: "Thao tác",
            children:
              p.operation === "PLACE"
                ? "Đặt lệnh giữ dữ liệu"
                : "Gỡ lệnh giữ dữ liệu",
          },
          {
            key: "scope",
            label: "Phạm vi",
            children: `${entities[p.scopeType]}: ${p.scopeId}`,
          },
          { key: "hold", label: "Mã lệnh giữ dữ liệu", children: p.holdId },
          { key: "reason", label: "Lý do", children: reasons[p.reasonCode] },
        ]}
      />
      <Alert
        type="info"
        message="Mọi lệnh giữ dữ liệu đang hiệu lực tạm dừng việc chuyển dữ liệu vào kho lưu trữ. Dữ liệu gốc luôn được giữ nguyên."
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
                  resource: "retention/holds",
                  approvalId: detail.approvalId,
                  body: { decision },
                })
              }
            >
              {decision === "APPROVE"
                ? "Duyệt lệnh giữ dữ liệu"
                : "Từ chối lệnh giữ dữ liệu"}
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
              {p.operation === "PLACE" ? "đặt lệnh giữ" : "gỡ lệnh giữ"} ·{" "}
              {entities[p.scopeType]} {p.scopeId}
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
