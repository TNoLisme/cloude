import { ApiError, type ApiClient } from "../../../shared/api/client";
import type { operations } from "../../../shared/api/generated/openapi";
import { auditFilterKeys, type AppliedAuditFilters } from "./audit-filters";

type ExportQuery = NonNullable<
  operations["exportAudit"]["parameters"]["query"]
>;
export type AuditExportFormat = NonNullable<ExportQuery["format"]>;
export const MAX_AUDIT_EXPORT_ROWS = 10_000;

const formats = {
  CSV: { contentType: "text/csv", extension: "csv" },
  JSONL: { contentType: "application/x-ndjson", extension: "jsonl" },
} as const;

export async function exportAudit(
  client: ApiClient,
  options: {
    reference: string;
    filters?: AppliedAuditFilters;
    format: AuditExportFormat;
    maxRows: number;
    signal: AbortSignal;
  },
) {
  const { reference, format, maxRows, signal } = options;
  if (
    !Number.isInteger(maxRows) ||
    maxRows < 1 ||
    maxRows > MAX_AUDIT_EXPORT_ROWS
  )
    throw new RangeError("Invalid audit export row limit");

  const query = new URLSearchParams({ format, maxRows: String(maxRows) });
  if (reference) query.set("reference", reference);
  for (const key of auditFilterKeys) {
    const value = options.filters?.[key];
    if (value) query.set(key, value);
  }
  const { contentType, extension } = formats[format];
  const response = await client.download("/audit/export", {
    query,
    contentType,
    signal,
  });
  const { blob, disposition } = response.data;
  // The v1 contract returns a quoted ASCII attachment name. Reject paths,
  // control characters, extra extensions and unrecognized dispositions.
  const filename =
    /^attachment\s*;\s*filename="(audit-[a-z0-9-]{1,80}\.(?:csv|jsonl))"$/i.exec(
      disposition.trim(),
    )?.[1];
  if (!filename?.toLowerCase().endsWith(`.${extension}`)) {
    throw new ApiError("INVALID_RESPONSE", response);
  }
  return { blob, filename };
}
