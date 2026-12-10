import { SafetyOutlined } from "@ant-design/icons";
import { useState } from "react";
import { Alert, Button, Descriptions, Input } from "antd";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "react-router-dom";
import { z } from "zod";
import { Panel } from "../../../components/shared";
import { isApiId } from "../../../shared/lib/id";
import type { AuthResponse } from "../../../shared/auth/contracts";
import type { components } from "../../../shared/api/generated/openapi";
import { ApiError } from "../../../shared/api/client";
import type { v1ApprovalApi as approvalApi } from "../v2/approval-api";
import {
  ApprovalActionDialog,
  type ApprovalTransport,
  type ApprovalAction,
} from "./ApprovalActionDialog";

type User = AuthResponse["user"];
type Detail = Awaited<ReturnType<typeof approvalApi.detail>>;
type RoleRequest = components["schemas"]["RoleChangeRequest"];
type Operation = RoleRequest["operation"];
type Role = components["schemas"]["RoleCode"];
const operations: Record<Operation, string> = {
  ASSIGN_ROLE: "Gán vai trò",
  REVOKE_ROLE: "Thu hồi vai trò",
  GRANT_PRIVILEGE: "Cấp đặc quyền CHECKER",
  REVOKE_PRIVILEGE: "Thu hồi đặc quyền CHECKER",
};
const roleCodes = ["CUSTOMER", "OPERATIONS", "ADMIN", "AUDITOR"] as const;
const roleCodeSchema = z.enum(roleCodes);
const operationSchema = z.enum([
  "ASSIGN_ROLE",
  "REVOKE_ROLE",
  "GRANT_PRIVILEGE",
  "REVOKE_PRIVILEGE",
]);
const directorySchema = z.object({
  items: z
    .array(
      z.object({
        userId: z.string().refine(isApiId),
        roleCodes: z.array(roleCodeSchema),
        privilegeCodes: z.array(z.literal("CHECKER")),
        version: z.number().int().nonnegative(),
      }),
    )
    .max(50),
  hasMore: z.boolean(),
  nextAfter: z.string().refine(isApiId).nullable(),
});
const payloadSchema = z
  .object({
    targetUserId: z.string().refine(isApiId),
    operation: operationSchema,
    roleCode: roleCodeSchema.nullish(),
    privilegeCode: z.literal("CHECKER").nullish(),
    reason: z.string().nullish(),
  })
  .refine((value) =>
    value.operation === "ASSIGN_ROLE" || value.operation === "REVOKE_ROLE"
      ? Boolean(value.roleCode && !value.privilegeCode)
      : value.privilegeCode === "CHECKER" && !value.roleCode,
  );

export function canManageRoles(user: User): boolean {
  return (
    user.userType === "STAFF" &&
    !user.roles.includes("CUSTOMER") &&
    user.roles.includes("ADMIN")
  );
}

function createBody(
  operation: Operation,
  targetUserId: string,
  roleCode: Role,
  reason: string,
): RoleRequest {
  const details = {
    targetUserId,
    ...(reason.trim() ? { reason: reason.trim() } : {}),
  };
  switch (operation) {
    case "ASSIGN_ROLE":
      return { ...details, operation, roleCode };
    case "REVOKE_ROLE":
      return { ...details, operation, roleCode };
    case "GRANT_PRIVILEGE":
      return { ...details, operation, privilegeCode: "CHECKER" };
    case "REVOKE_PRIVILEGE":
      return { ...details, operation, privilegeCode: "CHECKER" };
  }
}

export function RoleProposal({
  client,
  csrf,
  user,
}: ApprovalTransport & { user: User }) {
  const [target, setTarget] = useState("");
  const [after, setAfter] = useState("0");
  const [operation, setOperation] = useState<Operation>("ASSIGN_ROLE");
  const [role, setRole] = useState<Role>("OPERATIONS");
  const [reason, setReason] = useState("");
  const [review, setReview] = useState<RoleRequest>();
  const navigate = useNavigate();
  const query = useQueryClient();
  const directory = useQuery({
    queryKey: ["staff-v1", user.userId, "role-targets", after],
    queryFn: async ({ signal }) => {
      const receipt = await client.request("/admin/users", {
        signal,
        query: new URLSearchParams({ after, size: "20" }),
      });
      const parsed = directorySchema.safeParse(receipt.data);
      if (receipt.status !== 200 || !parsed.success)
        throw new ApiError("INVALID_RESPONSE", receipt);
      return parsed.data;
    },
    staleTime: 0,
  });
  const roleChange = operation === "ASSIGN_ROLE" || operation === "REVOKE_ROLE";
  const targetId = target.trim();
  const targets =
    directory.data?.items.filter(
      (item) =>
        item.userId !== user.userId && !item.roleCodes.includes("CUSTOMER"),
    ) ?? [];
  const valid =
    isApiId(targetId) &&
    targets.some((item) => item.userId === targetId) &&
    directory.isSuccess &&
    !directory.isFetching;

  return (
    <Panel
      icon={<SafetyOutlined aria-hidden="true" />}
      title="Đề xuất thay đổi quyền"
    >
      <Alert
        type="info"
        message="Chọn nhân viên từ danh sách được phép quản lý. Thay đổi cần người duyệt độc lập."
      />
      {directory.isError && (
        <Alert
          type="error"
          message="Không tải được danh sách nhân viên."
          action={
            <Button onClick={() => void directory.refetch()}>Thử lại</Button>
          }
        />
      )}
      <form
        onSubmit={(event) => {
          event.preventDefault();
          if (valid) setReview(createBody(operation, targetId, role, reason));
        }}
      >
        <label htmlFor="role-target">Mã người dùng</label>
        <select
          id="role-target"
          value={target}
          onChange={(event) => setTarget(event.target.value)}
          disabled={
            directory.isFetching || directory.isError || Boolean(review)
          }
          aria-busy={directory.isFetching}
        >
          <option value="">
            {directory.isFetching ? "Đang tải nhân viên…" : "Chọn nhân viên"}
          </option>
          {targets.map((item) => (
            <option key={item.userId} value={item.userId}>
              {item.userId} · {item.roleCodes.join(", ") || "Chưa gán vai trò"}
              {item.privilegeCodes.length ? " · CHECKER" : ""}
            </option>
          ))}
        </select>
        <div>
          <Button
            disabled={
              after === "0" ||
              directory.isFetching ||
              directory.isError ||
              Boolean(review)
            }
            onClick={() => {
              setTarget("");
              setAfter("0");
            }}
          >
            Về đầu danh sách
          </Button>
          <Button
            disabled={
              !directory.data?.hasMore ||
              directory.isError ||
              !directory.data.nextAfter ||
              directory.isFetching ||
              Boolean(review)
            }
            onClick={() => {
              const next = directory.data?.nextAfter;
              if (next) {
                setTarget("");
                setAfter(next);
              }
            }}
          >
            Nhân viên tiếp theo
          </Button>
        </div>
        <label htmlFor="role-operation">Thao tác</label>
        <select
          id="role-operation"
          value={operation}
          onChange={(event) =>
            setOperation(operationSchema.parse(event.target.value))
          }
        >
          {Object.entries(operations).map(([value, label]) => (
            <option key={value} value={value}>
              {label}
            </option>
          ))}
        </select>
        {roleChange && (
          <>
            <label htmlFor="role-code">Vai trò</label>
            <select
              id="role-code"
              value={role}
              onChange={(event) =>
                setRole(roleCodeSchema.parse(event.target.value))
              }
            >
              {roleCodes
                .filter((value) => value !== "CUSTOMER")
                .map((value) => (
                  <option key={value} value={value}>
                    {value}
                  </option>
                ))}
            </select>
          </>
        )}
        <label htmlFor="role-reason">Lý do</label>
        <Input.TextArea
          id="role-reason"
          maxLength={500}
          value={reason}
          onChange={(event) => setReason(event.target.value)}
        />
        {targetId === user.userId && (
          <Alert
            type="warning"
            message="Không thể tạo đề xuất cho chính mình."
          />
        )}
        <Button
          htmlType="submit"
          type="primary"
          disabled={!valid || Boolean(review)}
        >
          Xem lại đề xuất
        </Button>
      </form>
      {review && (
        <ApprovalActionDialog
          client={client}
          csrf={csrf}
          action={{ kind: "create", resource: "roles", body: review }}
          onClose={() => setReview(undefined)}
          onDone={(id) => {
            void query.invalidateQueries({ queryKey: ["staff-v1"] });
            void navigate(`/staff/approvals/${id}`);
          }}
          review={
            <>
              <p>Người dùng {review.targetUserId}</p>
              <p>
                {operations[review.operation]}
                {"roleCode" in review && ` · ${review.roleCode}`}
              </p>
              {review.reason && <p>{review.reason}</p>}
            </>
          }
        />
      )}
    </Panel>
  );
}

export function RoleDecision({
  detail,
  user,
  client,
  csrf,
  onRefresh,
}: ApprovalTransport & {
  detail: Detail;
  user: User;
  onRefresh: () => void;
}) {
  const [note, setNote] = useState("");
  const [action, setAction] =
    useState<Extract<ApprovalAction, { kind: "decide" }>>();
  const query = useQueryClient();
  const parsed = payloadSchema.safeParse(detail.payload);
  const payload =
    parsed.success &&
    detail.targetType === "APP_USER" &&
    detail.targetId === parsed.data.targetUserId
      ? parsed.data
      : undefined;
  const allow =
    payload &&
    canManageRoles(user) &&
    user.privileges.includes("CHECKER") &&
    detail.status === "PENDING" &&
    detail.maker.userId !== user.userId &&
    payload.targetUserId !== user.userId;

  return (
    <>
      {payload && (
        <Descriptions
          column={1}
          items={[
            {
              key: "operation",
              label: "Thao tác đề xuất",
              children: operations[payload.operation],
            },
            {
              key: "code",
              label: "Giá trị",
              children: payload.roleCode ?? payload.privilegeCode,
            },
            ...(payload.reason
              ? [{ key: "reason", label: "Lý do", children: payload.reason }]
              : []),
          ]}
        />
      )}
      {allow ? (
        <>
          <label htmlFor="role-decision-note">Ghi chú quyết định</label>
          <Input.TextArea
            id="role-decision-note"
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
                  resource: "roles",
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
      {action && (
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
              {action.body.decision === "APPROVE" ? "Phê duyệt" : "Từ chối"} yêu
              cầu #{detail.approvalId}
              {payload &&
                ` · ${operations[payload.operation]} · Người dùng ${payload.targetUserId}`}
              .
              {action.body.decisionNote &&
                ` Ghi chú: ${action.body.decisionNote}`}
            </p>
          }
        />
      )}
    </>
  );
}
