import { z } from "zod";
import { ApiError, type ApiClient } from "../api/client";

export const stepUpChallengeSchema = z
  .object({
    challengeId: z.uuid(),
    purpose: z.enum(["TRANSFER_STEP_UP", "SENSITIVE_ACTION"]),
    methods: z.array(z.enum(["OTP", "PASSCODE", "FIDO"])).min(1),
    expiresAt: z.iso.datetime({ offset: true }),
    maxAttempts: z.number().int().positive(),
    remainingAttempts: z.number().int().nonnegative(),
    channel: z.enum(["SMS", "EMAIL", "IN_APP"]).nullable().optional(),
    maskedDestination: z.string().nullable().optional(),
  })
  .refine((value) => value.remainingAttempts <= value.maxAttempts);
export type StepUpChallenge = z.infer<typeof stepUpChallengeSchema>;
const verified = z.object({
  challengeId: z.uuid(),
  status: z.literal("VERIFIED"),
  purpose: z.enum(["TRANSFER_STEP_UP", "SENSITIVE_ACTION"]),
  verifiedAt: z.iso.datetime({ offset: true }),
  expiresAt: z.iso.datetime({ offset: true }),
  correlationId: z.string(),
});
export async function verifyStepUp(
  client: ApiClient,
  csrfToken: string | undefined,
  challenge: StepUpChallenge,
  code: string,
  signal: AbortSignal,
) {
  const method = challenge.methods.includes("PASSCODE") ? "PASSCODE" : "OTP";
  if (!/^[0-9]{6,8}$/.test(code) || !challenge.methods.includes(method))
    throw new TypeError("Invalid step-up credential");
  const response = await client.request("/auth/step-up/verify", {
    method: "POST",
    csrfToken,
    signal,
    body: {
      challengeId: challenge.challengeId,
      method,
      ...(method === "PASSCODE" ? { passcode: code } : { otp: code }),
    },
  });
  const parsed = verified.safeParse(response.data);
  if (
    response.status !== 200 ||
    !parsed.success ||
    parsed.data.challengeId !== challenge.challengeId ||
    parsed.data.purpose !== challenge.purpose
  )
    throw new ApiError("INVALID_RESPONSE", response);
  return parsed.data;
}
export async function fallbackStepUp(
  client: ApiClient,
  csrfToken: string | undefined,
  challenge: StepUpChallenge,
  signal: AbortSignal,
) {
  const response = await client.request(
    `/auth/challenges/${challenge.challengeId}/method`,
    { method: "POST", csrfToken, signal, body: { method: "OTP" } },
  );
  const parsed = z
    .object({ challenge: stepUpChallengeSchema })
    .safeParse(response.data);
  if (
    response.status !== 202 ||
    !parsed.success ||
    parsed.data.challenge.challengeId !== challenge.challengeId ||
    parsed.data.challenge.purpose !== challenge.purpose ||
    !parsed.data.challenge.methods.includes("OTP")
  )
    throw new ApiError("INVALID_RESPONSE", response);
  return parsed.data.challenge;
}
