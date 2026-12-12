import { z } from "zod";
import { ApiError, type ApiClient } from "../../../shared/api/client";
import { isApiId } from "../../../shared/lib/id";
import { isMoney, moneyToMinorUnits } from "../../../shared/lib/money";
import {
  v1TransactionPageSchema,
  v1TransactionDetailSchema,
} from "../../history/v1/history-read-api";
import { v1AccountDetailSchema } from "../../accounts/v1/customer-read-api";

export const isStaffReference = (value: string) =>
  /^TXN[0-9]{8}[A-Z0-9]{8,20}$/.test(value);
const instant = z.iso.datetime({ offset: true });
const filterKeys = [
  "customerId",
  "accountId",
  "status",
  "direction",
  "from",
  "to",
  "minAmount",
  "maxAmount",
  "page",
] as const;
export function staffFilters(params: URLSearchParams) {
  const query = new URLSearchParams();
  for (const key of filterKeys) {
    const value = params.get(key);
    if (value) query.set(key, value);
  }
  for (const key of ["customerId", "accountId"])
    if (query.has(key) && !isApiId(query.get(key)))
      throw new TypeError(
        "Mã khách hàng và mã tài khoản phải là dãy số hợp lệ.",
      );
  if (
    query.has("status") &&
    !["PENDING", "COMPLETED", "FAILED"].includes(query.get("status")!)
  )
    throw new TypeError("Trạng thái không hợp lệ.");
  if (
    query.has("direction") &&
    (!query.has("accountId") ||
      !["DEBIT", "CREDIT", "INTERNAL"].includes(query.get("direction")!))
  )
    throw new TypeError("Chọn chiều giao dịch cần có mã tài khoản hợp lệ.");
  for (const key of ["from", "to"])
    if (query.has(key) && !instant.safeParse(query.get(key)).success)
      throw new TypeError("Thời gian phải là ISO có múi giờ.");
  if (
    query.has("from") &&
    query.has("to") &&
    Date.parse(query.get("from")!) >= Date.parse(query.get("to")!)
  )
    throw new TypeError("Thời gian đến phải sau thời gian từ.");
  for (const key of ["minAmount", "maxAmount"])
    if (query.has(key) && !isMoney(query.get(key)))
      throw new TypeError("Số tiền phải không âm, có hai chữ số thập phân.");
  if (
    query.has("minAmount") &&
    query.has("maxAmount") &&
    moneyToMinorUnits(query.get("minAmount")) >
      moneyToMinorUnits(query.get("maxAmount"))
  )
    throw new TypeError("Số tiền tối đa phải từ mức tối thiểu trở lên.");
  const page = query.get("page") ?? "0";
  if (!/^\d+$/.test(page) || !Number.isSafeInteger(Number(page)))
    throw new TypeError("Trang không hợp lệ.");
  query.set("page", page);
  query.set("size", "20");
  return query;
}
async function read<T>(
  client: ApiClient,
  path: string,
  schema: z.ZodType<T>,
  signal: AbortSignal,
  query?: URLSearchParams,
) {
  const response = await client.request(path, { signal, query });
  const parsed = schema.safeParse(response.data);
  if (response.status !== 200 || !parsed.success)
    throw new ApiError("INVALID_RESPONSE", response);
  return parsed.data;
}
export const staffLookupApi = {
  list: (client: ApiClient, params: URLSearchParams, signal: AbortSignal) =>
    read(
      client,
      "/transactions",
      v1TransactionPageSchema,
      signal,
      staffFilters(params),
    ),
  transaction: (client: ApiClient, reference: string, signal: AbortSignal) => {
    if (!isStaffReference(reference)) throw new TypeError("Invalid reference");
    return read(
      client,
      `/transactions/${reference}`,
      v1TransactionDetailSchema,
      signal,
    );
  },
  account: (client: ApiClient, id: string, signal: AbortSignal) => {
    if (!isApiId(id)) throw new TypeError("Invalid account ID");
    return read(client, `/accounts/${id}`, v1AccountDetailSchema, signal);
  },
};
