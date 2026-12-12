import { z } from "zod";
import type { AuthResponse } from "../../../shared/auth/contracts";
import { isApiId } from "../../../shared/lib/id";
import { isMoney, moneyToMinorUnits } from "../../../shared/lib/money";
const id = z.string().refine(isApiId);
const note = z.string().max(500);
export const roleCodes = [
  "CUSTOMER",
  "OPERATIONS",
  "ADMIN",
  "AUDITOR",
] as const;
export const roleOperations = [
  "ASSIGN_ROLE",
  "REVOKE_ROLE",
  "GRANT_PRIVILEGE",
  "REVOKE_PRIVILEGE",
] as const;
const base = { targetUserId: id, reason: note.optional() };
export const roleProposalSchema = z.discriminatedUnion("operation", [
  z.strictObject({
    ...base,
    operation: z.literal("ASSIGN_ROLE"),
    roleCode: z.enum(roleCodes),
  }),
  z.strictObject({
    ...base,
    operation: z.literal("REVOKE_ROLE"),
    roleCode: z.enum(roleCodes),
  }),
  z.strictObject({
    ...base,
    operation: z.literal("GRANT_PRIVILEGE"),
    privilegeCode: z.literal("CHECKER"),
  }),
  z.strictObject({
    ...base,
    operation: z.literal("REVOKE_PRIVILEGE"),
    privilegeCode: z.literal("CHECKER"),
  }),
]);
const money = z.string().refine((v) => isMoney(v) && moneyToMinorUnits(v) > 0n);
export const limitProposalSchema = z
  .strictObject({
    customerId: id,
    accountId: id.nullable().optional(),
    perTransactionLimit: money,
    dailyLimit: money,
    currency: z.literal("VND").optional(),
    effectiveFrom: z.iso.datetime({ offset: true }).optional(),
    reason: note.optional(),
  })
  .refine(
    (v) =>
      !isMoney(v.perTransactionLimit) ||
      !isMoney(v.dailyLimit) ||
      moneyToMinorUnits(v.perTransactionLimit) <=
        moneyToMinorUnits(v.dailyLimit),
    {
      message: "Hạn mức mỗi giao dịch không được vượt hạn mức ngày.",
      path: ["perTransactionLimit"],
    },
  );
export const decisionSchema = z.strictObject({
  decision: z.enum(["APPROVE", "REJECT"]),
  decisionNote: note.optional(),
});
export type RequestType = "ROLE_CHANGE" | "LIMIT_CHANGE";
export type Actor = AuthResponse["user"];
export function isSupportedApproval(type: string): type is RequestType {
  return type === "LIMIT_CHANGE" || type === "ROLE_CHANGE";
}
export function canMake(actor: Actor, type: RequestType) {
  return (
    actor.userType === "STAFF" &&
    (actor.roles.includes("ADMIN") ||
      (type === "LIMIT_CHANGE" && actor.roles.includes("OPERATIONS")))
  );
}
export type ApprovalRow = {
  requestType: string;
  status: string;
  maker: { userId: string };
  targetId: string;
};

export function decisionBlockReason(actor: Actor, row: ApprovalRow) {
  if (row.status !== "PENDING")
    return "Yêu cầu không còn ở trạng thái chờ duyệt.";
  if (actor.userId === row.maker.userId)
    return "Bạn là người tạo đề xuất. Một người khác phải duyệt yêu cầu này.";
  if (row.requestType === "ROLE_CHANGE" && actor.userId === row.targetId)
    return "Bạn là người được thay đổi quyền nên không thể duyệt đề xuất này.";
  if (!actor.privileges.includes("CHECKER"))
    return "Bạn chưa được cấp quyền phê duyệt.";
  const admin = actor.roles.includes("ADMIN");
  const operations = actor.roles.includes("OPERATIONS");
  const permitted =
    actor.userType === "STAFF" &&
    !actor.roles.includes("CUSTOMER") &&
    ((admin &&
      (row.requestType === "ROLE_CHANGE" ||
        row.requestType === "RETENTION_HOLD")) ||
      ((admin || operations) &&
        (row.requestType === "LIMIT_CHANGE" ||
          row.requestType === "ACCOUNT_STATUS_CHANGE")));
  if (!permitted) return "Vai trò của bạn không được duyệt loại yêu cầu này.";
  return undefined;
}

export function canDecide(actor: Actor, approval: ApprovalRow) {
  return (
    isSupportedApproval(approval.requestType) &&
    !decisionBlockReason(actor, approval)
  );
}

// Select only declared request fields; never render arbitrary JSON or versions.
export function reviewPayload(type: RequestType, payload: unknown) {
  if (!payload || typeof payload !== "object") return null;
  const source = payload as Record<string, unknown>;
  const fields =
    type === "ROLE_CHANGE"
      ? ["targetUserId", "operation", "roleCode", "privilegeCode", "reason"]
      : [
          "customerId",
          "accountId",
          "perTransactionLimit",
          "dailyLimit",
          "currency",
          "effectiveFrom",
          "reason",
        ];
  const selected = Object.fromEntries(
    fields.filter((k) => source[k] != null).map((k) => [k, source[k]]),
  );
  const result = (
    type === "ROLE_CHANGE" ? roleProposalSchema : limitProposalSchema
  ).safeParse(selected);
  return result.success ? result.data : null;
}
export function reviewApproval(approval: {
  requestType: string;
  targetType: string;
  targetId: string;
  payload: unknown;
}) {
  if (!isSupportedApproval(approval.requestType)) return null;
  const value = reviewPayload(approval.requestType, approval.payload);
  if (!value) return null;
  const fields = value as Record<string, unknown>;
  const targetType =
    approval.requestType === "ROLE_CHANGE"
      ? "APP_USER"
      : fields.accountId
        ? "ACCOUNT"
        : "CUSTOMER";
  const targetId = fields.targetUserId ?? fields.accountId ?? fields.customerId;
  return approval.targetType === targetType && approval.targetId === targetId
    ? value
    : null;
}
