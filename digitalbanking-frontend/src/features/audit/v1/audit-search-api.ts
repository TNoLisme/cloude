import { isMoney } from "../../../shared/lib/money";
import { z } from "zod";
import { ApiError, type ApiClient } from "../../../shared/api/client";
import { isApiId } from "../../../shared/lib/id";

const id = z.string().refine(isApiId);
const instant = z.iso.datetime({ offset: true });
export const outcomes = ["SUCCESS", "FAILURE", "REJECTED"] as const;
const summary = z.object({
  auditId: id,
  occurredAt: instant,
  recordedAt: instant,
  actor: z.object({
    type: z.enum(["USER", "SYSTEM"]),
    userId: id.nullable().optional(),
    role: z.string(),
  }),
  action: z.string(),
  entity: z.object({ type: z.string(), id: z.string() }),
  correlationId: z.string(),
  amount: z.string().refine(isMoney).nullable().optional(),
  currency: z.literal("VND").nullable().optional(),
  outcome: z.enum(outcomes),
  recordHash: z.string(),
  prevHash: z.string().nullable().optional(),
  hashVersion: z.number().int().min(1),
});
const detail = summary.extend({
  requestId: z.string().nullable().optional(),
  afterState: z
    .object({
      reasonCode: z
        .string()
        .regex(/^[A-Za-z][A-Za-z0-9_:-]{0,63}$/)
        .optional(),
    })
    .nullable()
    .optional(),
});
const page = z.object({
  items: z.array(summary),
  page: z.object({
    number: z.number().int().nonnegative(),
    size: z.number().int().min(1).max(100),
    totalElements: z.number().int().nonnegative(),
    totalPages: z.number().int().nonnegative(),
    first: z.boolean(),
    last: z.boolean(),
  }),
  asOf: instant,
});
export const auditFilterSchema = z
  .object({
    reference: z
      .string()
      .regex(/^TXN[0-9]{8}[A-Z0-9]{8,20}$/)
      .optional(),
    correlationId: z.string().max(64).optional(),
    actorUserId: id.optional(),
    actorType: z.enum(["USER", "SYSTEM"]).optional(),
    action: z.string().max(64).optional(),
    entityType: z.string().max(32).optional(),
    entityId: z.string().max(64).optional(),
    outcome: z.enum(outcomes).optional(),
    from: instant.optional(),
    to: instant.optional(),
  })
  .refine((v) => !v.from || !v.to || Date.parse(v.from) < Date.parse(v.to), {
    message: "Thời điểm kết thúc phải sau thời điểm bắt đầu.",
  });
export type AuditSearchFilters = z.infer<typeof auditFilterSchema>;
export type AuditFilters = AuditSearchFilters & { page: number; size?: number };
export function auditFilterQuery(filters: AuditSearchFilters) {
  const query = new URLSearchParams();
  for (const [key, value] of Object.entries(auditFilterSchema.parse(filters)))
    if (value) query.set(key, value);
  return query;
}
export const auditApi = {
  search: async (
    client: ApiClient,
    filters: AuditFilters,
    signal: AbortSignal,
  ) => {
    const size = filters.size ?? 20;
    if (
      !Number.isInteger(filters.page) ||
      filters.page < 0 ||
      !Number.isInteger(size) ||
      size < 1 ||
      size > 100
    )
      throw new TypeError("Invalid pagination");
    const query = auditFilterQuery(filters);
    query.set("page", String(filters.page));
    query.set("size", String(size));
    const response = await client.request("/audit", { query, signal });
    const parsed = page.safeParse(response.data);
    if (response.status !== 200 || !parsed.success)
      throw new ApiError("INVALID_RESPONSE", response);
    return parsed.data;
  },
  detail: async (client: ApiClient, auditId: string, signal: AbortSignal) => {
    if (!isApiId(auditId)) throw new TypeError("Invalid audit ID");
    const response = await client.request(`/audit/${auditId}`, { signal });
    const parsed = detail.safeParse(response.data);
    if (response.status !== 200 || !parsed.success)
      throw new ApiError("INVALID_RESPONSE", response);
    return parsed.data;
  },
};
