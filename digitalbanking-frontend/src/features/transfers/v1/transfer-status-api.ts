import { z } from "zod";
import { ApiError, type ApiClient } from "../../../shared/api/client";
import { isApiId } from "../../../shared/lib/id";
import { isMoney } from "../../../shared/lib/money";

export const isTransferReference = (value: string) =>
  /^TXN[0-9]{8}[A-Z0-9]{8,20}$/.test(value);
const account = z.object({
  accountId: z.string().refine(isApiId),
  accountNumberMasked: z.string().regex(/^\*{4} \*{4} [0-9]{4}$/),
  accountNumberLast4: z.string().regex(/^[0-9]{4}$/),
});
export const transferStatusSchema = z.object({
  reference: z.string().refine(isTransferReference),
  status: z.enum(["PENDING", "COMPLETED", "FAILED"]),
  amount: z.string().refine(isMoney),
  currency: z.literal("VND"),
  sourceAccount: account,
  destinationAccount: account,
  correlationId: z.string().min(1),
  createdAt: z.iso.datetime({ offset: true }),
  completedAt: z.iso.datetime({ offset: true }).nullish().catch(undefined),
  failedAt: z.iso.datetime({ offset: true }).nullish().catch(undefined),
});
export type TransferStatus = z.infer<typeof transferStatusSchema>;
/** GET only, one call per user action. No lookup-by-key, automatic retry, or optimistic outcome. */
export async function readTransferStatus(
  client: ApiClient,
  reference: string,
  signal: AbortSignal,
) {
  if (!isTransferReference(reference))
    throw new TypeError("Invalid transfer reference");
  const response = await client.request(`/transfers/${reference}`, { signal });
  const parsed = transferStatusSchema.safeParse(response.data);
  if (
    response.status !== 200 ||
    !parsed.success ||
    parsed.data.reference !== reference
  ) {
    throw new ApiError("INVALID_RESPONSE", response);
  }
  return parsed.data;
}
