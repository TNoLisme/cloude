import { z } from "zod";
import type { components } from "../../../shared/api/generated/openapi";
import { ApiError, type ApiClient } from "../../../shared/api/client";

export type Recipient = components["schemas"]["RecipientResolveResponse"];
const recipient = z
  .object({
    recipientName: z.string().min(1).max(255),
    accountNumberMasked: z.string().regex(/^\*{4} \*{4} [0-9]{4}$/),
    accountNumberLast4: z.string().regex(/^[0-9]{4}$/),
    correlationId: z.string().min(1),
  })
  .strict()
  .refine(
    (value) =>
      value.accountNumberMasked === `**** **** ${value.accountNumberLast4}`,
  );

export async function resolveRecipient(
  client: ApiClient,
  accountNumber: string,
  csrfToken: string,
  signal: AbortSignal,
): Promise<Recipient> {
  if (!/^[0-9]{6,20}$/.test(accountNumber))
    throw new TypeError("Invalid account number");
  const response = await client.request("/transfer-recipients/resolve", {
    method: "POST",
    body: { accountNumber },
    csrf: "required",
    csrfToken,
    signal,
  });
  const parsed = recipient.safeParse(response.data);
  if (response.status !== 200 || !parsed.success)
    throw new ApiError("INVALID_RESPONSE", response);
  return parsed.data;
}
