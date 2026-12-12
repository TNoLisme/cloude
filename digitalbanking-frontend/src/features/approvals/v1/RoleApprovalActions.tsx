import {
  roleNames,
  roleActions as operations,
} from "../../../shared/lib/staff-labels";
import { BackButton } from "../../../shared/ui/BackAction";
import {
  ArrowRightOutlined,
  SafetyOutlined,
  TeamOutlined,
} from "@ant-design/icons";
import { decisionBlockReason } from "./model";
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

import styles from "./RoleApprovalActions.module.css";

type User = AuthResponse["user"];
type Detail = Awaited<ReturnType<typeof approvalApi.detail>>;
type RoleRequest = components["schemas"]["RoleChangeRequest"];
type Operation = RoleRequest["operation"];
type Role = components["schemas"]["RoleCode"];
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
        className={styles.form}
        onSubmit={(event) => {
          event.preventDefault();
          if (valid) setReview(createBody(operation, targetId, role, reason));
        }}
      >
        <div className={styles.layout}>
          <div className={styles.sections}>
            <fieldset className={styles.section}>
              <legend className={styles.legend}>
                <span className={styles.number}>01</span>Nhân viên
              </legend>
              <p className={styles.description}>
                Chọn nhân viên cần điều chỉnh quyền truy cập.
              </p>
              <div className={styles.field}>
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
                    {directory.isFetching
                      ? "Đang tải nhân viên…"
                      : "Chọn nhân viên"}
                  </option>
                  {targets.map((item) => (
                    <option key={item.userId} value={item.userId}>
                      {item.userId} ·{" "}
                      {item.roleCodes
                        .map((code) => roleNames[code])
                        .join(", ") || "Chưa gán vai trò"}
                      {item.privilegeCodes.length ? " · Có quyền duyệt" : ""}
                    </option>
                  ))}
                </select>
              </div>
              <div className={styles.pagination}>
                <BackButton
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
                </BackButton>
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
            </fieldset>
            <fieldset className={styles.section}>
              <legend className={styles.legend}>
                <span className={styles.number}>02</span>Nội dung thay đổi
              </legend>
              <p className={styles.description}>
                Chọn thao tác và vai trò hoặc đặc quyền tương ứng.
              </p>
              <div className={styles.fields}>
                <div className={styles.field}>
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
                </div>
                {roleChange ? (
                  <div className={styles.field}>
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
                            {roleNames[value]}
                          </option>
                        ))}
                    </select>
                  </div>
                ) : (
                  <div className={styles.field}>
                    <span className={styles.fieldLabel}>Đặc quyền</span>
                    <div className={styles.readonly}>Phê duyệt</div>
                  </div>
                )}
              </div>
            </fieldset>
            <fieldset className={styles.section}>
              <legend className={styles.legend}>
                <span className={styles.number}>03</span>Lý do đề xuất
              </legend>
              <p id="role-reason-help" className={styles.description}>
                Nêu lý do để người duyệt có cơ sở xem xét. Không nhập thông tin
                nhạy cảm.
              </p>
              <div className={styles.field}>
                <label htmlFor="role-reason">
                  Lý do{" "}
                  <span className={styles.optional}>(không bắt buộc)</span>
                </label>
                <Input.TextArea
                  id="role-reason"
                  aria-describedby="role-reason-help"
                  rows={4}
                  showCount
                  placeholder="Nhập lý do thay đổi vai trò hoặc đặc quyền…"
                  maxLength={500}
                  value={reason}
                  onChange={(event) => setReason(event.target.value)}
                />
              </div>
            </fieldset>
          </div>
          <aside
            className={styles.summary}
            aria-labelledby="role-summary-title"
          >
            <span className={styles.summaryIcon}>
              <TeamOutlined aria-hidden="true" />
            </span>
            <h3 id="role-summary-title">Tóm tắt đề xuất</h3>
            <p className={styles.description}>
              Kiểm tra thông tin trước khi chuyển sang bước xem lại.
            </p>
            <dl className={styles.summaryList}>
              <div>
                <dt>Nhân viên</dt>
                <dd>{valid ? `#${targetId}` : "Chưa chọn nhân viên"}</dd>
              </div>
              <div>
                <dt>Thao tác</dt>
                <dd>{operations[operation]}</dd>
              </div>
              <div>
                <dt>{roleChange ? "Vai trò" : "Đặc quyền"}</dt>
                <dd>{roleChange ? roleNames[role] : "Phê duyệt"}</dd>
              </div>
            </dl>
            <div className={styles.approvalNote}>
              <SafetyOutlined aria-hidden="true" />
              <p>Thay đổi quyền cần được người duyệt độc lập phê duyệt.</p>
            </div>
          </aside>
        </div>
        {targetId === user.userId && (
          <Alert
            type="warning"
            message="Không thể tạo đề xuất cho chính mình."
          />
        )}
        <div className={styles.footer}>
          <p>Kiểm tra nhân viên và nội dung thay đổi trước khi tiếp tục.</p>
          <Button
            icon={<ArrowRightOutlined aria-hidden="true" />}
            iconPosition="end"
            htmlType="submit"
            type="primary"
            disabled={!valid || Boolean(review)}
          >
            Xem lại đề xuất
          </Button>
        </div>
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
                {"roleCode" in review && ` · ${roleNames[review.roleCode]}`}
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
  const blocked = decisionBlockReason(user, detail);
  const allow = payload && !blocked;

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
              children: payload.roleCode
                ? roleNames[payload.roleCode]
                : "Phê duyệt",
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
        <>
          <p id="approval-block-reason">
            {blocked ?? "Chưa đủ thông tin để duyệt đề xuất này."}
          </p>
          <Button disabled aria-describedby="approval-block-reason">
            Duyệt / từ chối
          </Button>
        </>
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
