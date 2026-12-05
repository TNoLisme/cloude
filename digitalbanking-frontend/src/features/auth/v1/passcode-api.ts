import { z } from "zod";
import { ApiError, type ApiClient } from "../../../shared/api/client";
import { stepUpChallengeSchema } from "../../../shared/auth/step-up";
const instant = z.iso.datetime({ offset: true });
const contextDevice = z.strictObject({
  deviceRef: z.uuid(),
  deviceName: z.string(),
  deviceFingerprint: z.string().min(1),
  expiresAt: instant,
});
const context = z
  .strictObject({
    available: z.boolean(),
    registered: z.boolean(),
    device: contextDevice.nullable(),
  })
  .refine(
    (v) =>
      v.registered === (v.device !== null) && (!v.registered || v.available),
  );
const summary = z.strictObject({
  deviceRef: z.uuid(),
  deviceName: z.string(),
  expiresAt: instant,
  lastUsedAt: instant.nullable(),
  current: z.boolean(),
});
const list = z.strictObject({
  items: z.array(summary),
  canManage: z.boolean(),
});
const result = z.strictObject({
  status: z.enum(["REGISTERED", "RESET", "REVOKED"]),
  device: summary.nullable(),
});
const challenge = z.object({ challenge: stepUpChallengeSchema });
export type PasscodeDeviceContext = z.infer<typeof context>;
export type PasscodeDeviceSummary = z.infer<typeof summary>;
export type PasscodeOperation = "REGISTER" | "RESET" | "REVOKE";
export function passcodeApi(client: ApiClient) {
  async function read<T>(
    path: string,
    status: number,
    schema: z.ZodType<T>,
    signal: AbortSignal,
    body?: unknown,
    post = false,
  ) {
    const response = await client.request(path, {
      signal,
      method: post || body !== undefined ? "POST" : "GET",
      ...(body === undefined ? {} : { body }),
    });
    const parsed = schema.safeParse(response.data);
    if (response.status !== status || !parsed.success)
      throw new ApiError("INVALID_RESPONSE", response);
    return parsed.data;
  }
  return {
    context: (signal: AbortSignal) =>
      read("/auth/passcode/device", 200, context, signal),
    list: (signal: AbortSignal) =>
      read("/auth/passcode/devices", 200, list, signal),
    async begin(
      operation: PasscodeOperation,
      deviceName: string,
      targetDeviceRef: string | undefined,
      signal: AbortSignal,
    ) {
      const value = await read(
        "/auth/passcode/operations",
        202,
        challenge,
        signal,
        {
          operation,
          ...(operation === "REVOKE" ? { targetDeviceRef } : { deviceName }),
        },
      );
      if (
        value.challenge.purpose !== "SENSITIVE_ACTION" ||
        !value.challenge.methods.includes("OTP")
      )
        throw new TypeError("Passcode lifecycle requires fresh OTP");
      return value.challenge;
    },
    complete: (
      id: string,
      otp: string,
      passcode: string | undefined,
      signal: AbortSignal,
    ) =>
      read(`/auth/passcode/operations/${id}/complete`, 200, result, signal, {
        otp,
        ...(passcode === undefined ? {} : { passcode }),
      }),
    async resend(id: string, signal: AbortSignal) {
      return (
        await read(
          `/auth/challenges/${id}/resend`,
          202,
          challenge,
          signal,
          undefined,
          true,
        )
      ).challenge;
    },
  };
}
