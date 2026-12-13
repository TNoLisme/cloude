import { z } from "zod";
import {
  ApiError,
  type ApiClient,
  type ApiResponse,
} from "../../../shared/api/client";
import type { components } from "../../../shared/api/generated/openapi";

const path = "/auth/transaction-pin";
export const transactionPinSchema = z.string().regex(/^[0-9]{6}$/);
const statusSchema = z
  .object({
    enabled: z.boolean(),
    configured: z.boolean(),
    locked: z.boolean(),
    lockedUntil: z.iso.datetime({ offset: true }).nullable(),
    remainingAttempts: z.number().int().nonnegative(),
    maxAttempts: z.number().int().positive(),
  })
  .refine(
    (status) =>
      status.remainingAttempts <= status.maxAttempts &&
      status.locked === (status.lockedUntil !== null),
  );

export type TransactionPinStatus = z.infer<typeof statusSchema>;
export type TransactionPinCredential =
  | { currentPin: string }
  | { currentPassword: string };

const proofSchema = z.object({
  pinToken: z.string().regex(/^[A-Za-z0-9_-]{43}$/),
  expiresAt: z.iso.datetime({ offset: true }),
});

function decode<T>(response: ApiResponse<unknown>, schema: z.ZodType<T>) {
  const parsed = schema.safeParse(response.data);
  if (!parsed.success || response.status !== 200)
    throw new ApiError("INVALID_RESPONSE", response);
  return parsed.data;
}

export async function getTransactionPinStatus(
  client: ApiClient,
  signal?: AbortSignal,
) {
  return decode(await client.request(path, { signal }), statusSchema);
}

export async function upsertTransactionPin(
  client: ApiClient,
  csrfToken: string,
  newPin: string,
  credential: TransactionPinCredential,
  signal?: AbortSignal,
) {
  const body: components["schemas"]["TransactionPinUpsertRequest"] = {
    newPin,
    ...credential,
  };
  return decode(
    await client.request(path, {
      method: "POST",
      body,
      csrfToken,
      signal,
    }),
    statusSchema,
  );
}

export async function verifyTransactionPin(
  client: ApiClient,
  csrfToken: string,
  pin: string,
  input: Pick<
    components["schemas"]["TransactionPinVerifyRequest"],
    "sourceAccountId" | "destination" | "amount" | "currency"
  >,
  idempotencyKey: string,
  signal?: AbortSignal,
) {
  const body: components["schemas"]["TransactionPinVerifyRequest"] = {
    pin,
    idempotencyKey,
    sourceAccountId: input.sourceAccountId,
    destination: input.destination,
    amount: input.amount,
    currency: input.currency,
  };
  return decode(
    await client.request(path + "/verify", {
      method: "POST",
      body,
      csrfToken,
      signal,
    }),
    proofSchema,
  );
}

export function transactionPinError(error: unknown, password = false) {
  if (!(error instanceof ApiError)) return "Chưa thể xử lý mã PIN giao dịch.";
  if (error.code === "AUTH_INVALID_CREDENTIALS")
    return password
      ? "Mật khẩu đăng nhập không đúng."
      : "Mã PIN giao dịch không đúng.";
  if (error.code === "AUTH_CHALLENGE_LOCKED")
    return "Mã PIN giao dịch đang tạm khóa.";
  return error.message;
}
