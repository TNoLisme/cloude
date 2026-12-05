import { expect, it, vi } from "vitest";
import { createApiClient } from "../api/client";
import { fallbackStepUp, verifyStepUp, type StepUpChallenge } from "./step-up";

const challenge: StepUpChallenge = {
  challengeId: "11111111-2222-4333-8444-555555555555",
  purpose: "SENSITIVE_ACTION",
  methods: ["PASSCODE"],
  maxAttempts: 5,
  remainingAttempts: 3,
  expiresAt: "2099-01-01T00:05:00Z",
};
const verified = {
  challengeId: challenge.challengeId,
  purpose: challenge.purpose,
  status: "VERIFIED",
  verifiedAt: "2099-01-01T00:04:00Z",
  expiresAt: challenge.expiresAt,
  correlationId: "step-up-test",
};
it("verifies a sensitive action using only the advertised passcode method and CSRF", async () => {
  const fetcher = vi
    .fn<typeof fetch>()
    .mockResolvedValue(Response.json(verified));
  const client = createApiClient({ baseUrl: "/api/v1", fetch: fetcher });
  await verifyStepUp(
    client,
    "csrf-test",
    challenge,
    "001234",
    new AbortController().signal,
  );
  const [path, options] = fetcher.mock.calls[0];
  expect(path).toBe("/api/v1/auth/step-up/verify");
  expect(options?.credentials).toBe("include");
  expect(new Headers(options?.headers).get("X-CSRF-Token")).toBe("csrf-test");
  expect(JSON.parse(options?.body as string)).toEqual({
    challengeId: challenge.challengeId,
    method: "PASSCODE",
    passcode: "001234",
  });
  client.dispose();
});
it("rejects verification for a different purpose without accepting it as authorization", async () => {
  const client = createApiClient({
    baseUrl: "/api/v1",
    fetch: vi
      .fn<typeof fetch>()
      .mockResolvedValue(
        Response.json({ ...verified, purpose: "TRANSFER_STEP_UP" }),
      ),
  });
  await expect(
    verifyStepUp(
      client,
      "csrf-test",
      challenge,
      "001234",
      new AbortController().signal,
    ),
  ).rejects.toMatchObject({ code: "INVALID_RESPONSE" });
  client.dispose();
});
it("rejects a fallback response for another challenge", async () => {
  const client = createApiClient({
    baseUrl: "/api/v1",
    fetch: vi.fn<typeof fetch>().mockResolvedValue(
      Response.json(
        {
          challenge: {
            ...challenge,
            challengeId: "22222222-2222-4333-8444-555555555555",
            methods: ["OTP"],
          },
        },
        { status: 202 },
      ),
    ),
  });
  await expect(
    fallbackStepUp(
      client,
      "csrf-test",
      challenge,
      new AbortController().signal,
    ),
  ).rejects.toMatchObject({ code: "INVALID_RESPONSE" });
  client.dispose();
});
it("does not silently send an OTP for an unsupported FIDO-only challenge", async () => {
  const fetcher = vi.fn<typeof fetch>();
  const client = createApiClient({ baseUrl: "/api/v1", fetch: fetcher });
  await expect(
    verifyStepUp(
      client,
      "csrf-test",
      { ...challenge, methods: ["FIDO"] },
      "001234",
      new AbortController().signal,
    ),
  ).rejects.toBeInstanceOf(TypeError);
  expect(fetcher).not.toHaveBeenCalled();
  client.dispose();
});
