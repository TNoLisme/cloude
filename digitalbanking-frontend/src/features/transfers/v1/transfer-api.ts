import { z } from "zod";
import type { components } from "../../../shared/api/generated/openapi";
import {
  ApiError,
  type ApiClient,
  type ResponseMeta,
} from "../../../shared/api/client";
import { isApiId } from "../../../shared/lib/id";
import { purposeSchema } from "./transfer-purpose";
import { isMoney, moneyToMinorUnits } from "../../../shared/lib/money";
import {
  isTransferReference,
  transferStatusSchema,
  type TransferStatus,
} from "./transfer-status-api";

const number = z.string().regex(/^[0-9]{6,20}$/);
export const transferAmountSchema = z
  .string()
  .refine((value) => isMoney(value) && moneyToMinorUnits(value) > 0n);
export const transferInputSchema = z
  .strictObject({
    sourceAccountId: z.string().refine(isApiId),
    destination: z.union([
      z.strictObject({ accountId: z.string().refine(isApiId) }),
      z.strictObject({ accountNumber: number }),
    ]),
    amount: transferAmountSchema,
    currency: z.literal("VND"),
    description: z.string().max(255).optional(),
    purposeCategory: purposeSchema.optional(),
    advisoryDraftId: z
      .string()
      .regex(/^[A-Za-z0-9._:-]{1,64}$/)
      .optional(),
  })
  .refine(
    (value) =>
      !("accountId" in value.destination) ||
      value.destination.accountId !== value.sourceAccountId,
  );
export type TransferInput = z.infer<typeof transferInputSchema>;
export const transferChallengeSchema = z
  .object({
    challengeId: z.uuid(),
    purpose: z.literal("TRANSFER_STEP_UP"),
    methods: z.array(z.enum(["OTP", "FIDO", "PASSCODE"])).min(1),
    expiresAt: z.iso.datetime({ offset: true }),
    maxAttempts: z.number().int().positive(),
    remainingAttempts: z.number().int().nonnegative(),
    channel: z.enum(["SMS", "EMAIL", "IN_APP"]).nullable().optional(),
    maskedDestination: z.string().nullable().optional(),
  })
  .refine((value) => value.remainingAttempts <= value.maxAttempts);
export type TransferChallenge = z.infer<typeof transferChallengeSchema>;
const verified = z.object({
  challengeId: z.uuid(),
  status: z.literal("VERIFIED"),
  purpose: z.literal("TRANSFER_STEP_UP"),
  verifiedAt: z.iso.datetime({ offset: true }),
  expiresAt: z.iso.datetime({ offset: true }),
  correlationId: z.string(),
});
export type TransferOutcome =
  | {
      kind: "completed" | "pending";
      receipt: TransferStatus;
      meta: ResponseMeta;
    }
  | {
      kind: "failed";
      reference: string;
      code: string;
      failureCode?: string;
      bodyCorrelationId: string;
      meta: ResponseMeta;
    }
  | { kind: "challenge"; challenge: TransferChallenge; meta: ResponseMeta };

export function createTransferApi(client: ApiClient, csrf: () => string) {
  const metaOf = (value: ResponseMeta): ResponseMeta => ({
    status: value.status,
    correlationId: value.correlationId,
    requestId: value.requestId,
    retryAfter: value.retryAfter,
    idempotentReplayed: value.idempotentReplayed,
  });
  return {
    async create(
      payload: TransferInput,
      key: string,
      signal: AbortSignal,
    ): Promise<TransferOutcome> {
      const input = transferInputSchema.parse(payload);
      try {
        const response = await client.request("/transfers", {
          method: "POST",
          body: input,
          idempotencyKey: key,
          csrfToken: csrf(),
          signal,
        });
        const parsed = transferStatusSchema.safeParse(response.data);
        if (
          !parsed.success ||
          (response.status !== 201 && response.status !== 202) ||
          (response.status === 201 && parsed.data.status !== "COMPLETED") ||
          (response.status === 202 && parsed.data.status !== "PENDING")
        ) {
          throw new ApiError("INVALID_RESPONSE", response);
        }
        return {
          kind: response.status === 201 ? "completed" : "pending",
          receipt: parsed.data,
          meta: metaOf(response),
        };
      } catch (failure) {
        if (!(failure instanceof ApiError)) throw failure;
        if (
          failure.meta.status === 428 &&
          failure.code === "STEP_UP_REQUIRED"
        ) {
          const parsed = transferChallengeSchema.safeParse(
            failure.problem?.challenge,
          );
          if (!parsed.success)
            throw new ApiError("INVALID_RESPONSE", failure.meta);
          return {
            kind: "challenge",
            challenge: parsed.data,
            meta: failure.meta,
          };
        }
        const ref = failure.problem?.reference;
        if (
          failure.meta.status === 422 &&
          typeof ref === "string" &&
          isTransferReference(ref) &&
          failure.problem?.transferStatus === "FAILED"
        ) {
          return {
            kind: "failed",
            reference: ref,
            code: failure.code,
            failureCode:
              typeof failure.problem.failureCode === "string" &&
              /^[A-Z_]{1,64}$/.test(failure.problem.failureCode)
                ? failure.problem.failureCode
                : undefined,
            bodyCorrelationId: failure.problem.correlationId,
            meta: failure.meta,
          };
        }
        throw failure;
      }
    },
    async verify(
      challenge: TransferChallenge,
      otp: string,
      signal: AbortSignal,
    ) {
      if (!/^[0-9]{6,8}$/.test(otp) || !challenge.methods.includes("OTP"))
        throw new TypeError("Invalid OTP proof");
      const response = await client.request("/auth/step-up/verify", {
        method: "POST",
        csrfToken: csrf(),
        signal,
        body: { challengeId: challenge.challengeId, method: "OTP", otp },
      });
      const parsed = verified.safeParse(response.data);
      if (
        response.status !== 200 ||
        !parsed.success ||
        parsed.data.challengeId !== challenge.challengeId
      )
        throw new ApiError("INVALID_RESPONSE", response);
    },
    async resend(challenge: TransferChallenge, signal: AbortSignal) {
      const response = await client.request(
        `/auth/challenges/${challenge.challengeId}/resend`,
        {
          method: "POST",
          csrfToken: csrf(),
          signal,
        },
      );
      const parsed = z
        .object({
          code: z.literal("AUTH_CHALLENGE_REQUIRED"),
          challenge: transferChallengeSchema,
        })
        .safeParse(response.data);
      if (response.status !== 202 || !parsed.success)
        throw new ApiError("INVALID_RESPONSE", response);
      return parsed.data.challenge;
    },
  };
}
export type V1TransferRequest = components["schemas"]["TransferCreateRequest"];
