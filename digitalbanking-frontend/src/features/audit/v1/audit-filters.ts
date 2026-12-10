import { z } from "zod";
import { isApiId } from "../../../shared/lib/id";

export const auditFilterKeys = [
  "reference",
  "correlationId",
  "actorUserId",
  "action",
  "from",
  "to",
] as const;
type Key = (typeof auditFilterKeys)[number];
export type AppliedAuditFilters = Partial<Record<Key, string>>;
const trace = /^[A-Za-z0-9._:-]{1,64}$/;
const instant = z.iso.datetime({ offset: true });
const vietnamOffset = 7 * 60 * 60 * 1000;

export function validAuditFilters(filters: AppliedAuditFilters): boolean {
  for (const key of ["reference", "correlationId", "action"] as const)
    if (filters[key] && !trace.test(filters[key])) return false;
  if (filters.actorUserId && !isApiId(filters.actorUserId)) return false;
  for (const key of ["from", "to"] as const)
    if (filters[key] && !instant.safeParse(filters[key]).success) return false;
  const now = Date.now();
  const from = filters.from ? Date.parse(filters.from) : now - 30 * 86400000;
  const to = filters.to ? Date.parse(filters.to) : now;
  return to > from && to - from <= 366 * 86400000;
}

export function toAuditInstant(value: string): string {
  const offset = value ? value + ":00+07:00" : "";
  return offset && instant.safeParse(offset).success
    ? new Date(offset).toISOString()
    : value;
}

export function fromAuditInstant(value?: string): string {
  return value && instant.safeParse(value).success
    ? new Date(Date.parse(value) + vietnamOffset).toISOString().slice(0, 16)
    : "";
}

export function readAuditFilters(params: URLSearchParams): AppliedAuditFilters {
  const filters: AppliedAuditFilters = {};
  for (const key of auditFilterKeys) {
    const value = params.get(key);
    if (value) filters[key] = value;
  }
  return filters;
}

export function auditFilterSearch(filters: AppliedAuditFilters, page: number) {
  const params = new URLSearchParams();
  for (const key of auditFilterKeys) {
    const value = filters[key];
    if (value) params.set(key, value);
  }
  if (page) params.set("page", String(page));
  return params.size ? "?" + params.toString() : "";
}
