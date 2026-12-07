import { afterEach, describe, expect, it, vi } from "vitest";
import { createV1Session, createV2Session } from "./session";
const native = vi.hoisted(() => ({ proof: vi.fn() }));
vi.mock("./webauthn", () => ({
  nativeAvailable: () => true,
  deviceHint: () => "11111111-2222-4333-8444-555555555555",
  assertCredential: native.proof,
}));
const auth = {
  user: {
    userId: "1001",
    customerId: "2001",
    userType: "CUSTOMER",
    displayName: "Synthetic",
    roles: ["CUSTOMER"],
    privileges: [],
  },
  session: {
    idleExpiresAt: "2026-12-05T14:15:00Z",
    absoluteExpiresAt: "2026-12-05T22:00:00Z",
    csrfToken: "csrf-proof",
    deviceTrusted: true,
  },
  correlationId: "native-flow",
};
const proof = {
  challengeId: "11111111-2222-4333-8444-555555555556",
  fido: { credentialId: "test-credential", signature: "test-signature" },
};
const json = (data: unknown, status: number) =>
  new Response(JSON.stringify(data), {
    status,
    headers: { "Content-Type": "application/json" },
  });
afterEach(() => vi.clearAllMocks());
describe("native credential login lifecycle", () => {
  it("accepts only the signed finish response through the existing v1 session pipeline", async () => {
    native.proof.mockResolvedValue(proof);
    const fetcher = vi
      .fn()
      .mockResolvedValueOnce(json({ challenge: {} }, 202))
      .mockResolvedValueOnce(json(auth, 200));
    const session = createV1Session({
      baseUrl: "/api/v1",
      fetch: fetcher,
      onSessionCleared: vi.fn(),
    });
    try {
      await session.loginWithDevice("QA-USER");
      expect(session.getSnapshot().auth?.session.deviceTrusted).toBe(true);
      expect(fetcher).toHaveBeenCalledTimes(2);
      const sent = JSON.parse(fetcher.mock.calls[1][1].body);
      expect(sent).toEqual({
        username: "qa-user",
        deviceRef: "11111111-2222-4333-8444-555555555555",
        ...proof,
      });
      expect(sent.password).toBeUndefined();
      expect(sent.passcode).toBeUndefined();
    } finally {
      session.dispose();
    }
  });
  it("aborts the native ceremony and never submits a late proof after the session changes", async () => {
    let finish!: (value: typeof proof) => void;
    let signal: AbortSignal | undefined;
    native.proof.mockImplementation((_challenge: unknown, s: AbortSignal) => {
      signal = s;
      return new Promise((resolve) => {
        finish = resolve;
      });
    });
    const fetcher = vi.fn().mockResolvedValue(json({ challenge: {} }, 202));
    const session = createV1Session({
      baseUrl: "/api/v1",
      fetch: fetcher,
      onSessionCleared: vi.fn(),
    });
    const attempt = session.loginWithDevice("qa-user");
    const rejected = expect(attempt).rejects.toMatchObject({
      name: "AbortError",
    });
    await vi.waitFor(() => expect(native.proof).toHaveBeenCalled());
    session.restartLogin();
    expect(signal?.aborted).toBe(true);
    finish(proof);
    await rejected;
    expect(fetcher).toHaveBeenCalledTimes(1);
    expect(session.getSnapshot().phase).toBe("anonymous");
    session.dispose();
  });
  it("keeps native credentials out of the separate v2 preview contract", async () => {
    const fetcher = vi.fn();
    const session = createV2Session({
      baseUrl: "/api/v2",
      fetch: fetcher,
      onSessionCleared: vi.fn(),
    });
    try {
      await expect(session.loginWithDevice("qa-user")).rejects.toThrow(
        "WEBAUTHN_UNAVAILABLE",
      );
      expect(fetcher).not.toHaveBeenCalled();
    } finally {
      session.dispose();
    }
  });
});
