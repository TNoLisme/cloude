import { afterEach, expect, it, vi } from "vitest";
import { createApiClient } from "../../../shared/api/client";
import { createTransferController } from "./transfer-controller";
import {
  createTransferRecoveryGate,
  TRANSFER_REVIEW_FLAG,
} from "./transfer-recovery";
const ref = "TXN20261128ABCDEFGH",
  challengeId = "11111111-2222-4333-8444-555555555555";
const payload = {
  sourceAccountId: "1",
  destination: { accountNumber: "000000000012" },
  amount: "2000.00",
  currency: "VND" as const,
  description: " QA ",
};
const receipt = {
  reference: ref,
  status: "COMPLETED",
  amount: "2000.00",
  currency: "VND",
  sourceAccount: {
    accountId: "1",
    accountNumberMasked: "**** **** 0011",
    accountNumberLast4: "0011",
  },
  destinationAccount: {
    accountId: "2",
    accountNumberMasked: "**** **** 0012",
    accountNumberLast4: "0012",
  },
  correlationId: "original",
  createdAt: "2026-11-28T00:00:00Z",
};
const challenge = {
  challengeId,
  purpose: "TRANSFER_STEP_UP",
  methods: ["OTP"],
  maxAttempts: 5,
  remainingAttempts: 5,
  expiresAt: "2099-01-01T00:05:00Z",
};
function problem(code: string, status: number, extra = {}) {
  return Response.json(
    {
      type: "https://fixture.invalid/error",
      title: "Fixture",
      status,
      code,
      detail: "Fixture",
      instance: "/api/v1/transfers",
      correlationId: "original",
      timestamp: "2026-11-28T00:00:00Z",
      retryable: true,
      ...extra,
    },
    { status, headers: { "Retry-After": "2" } },
  );
}
const disposables: (() => void)[] = [];
afterEach(() => {
  for (const dispose of disposables.splice(0)) dispose();
});

function setup(fetcher: typeof fetch) {
  const storage = new Map<string, string>();
  let mono = 0;
  const recovery = createTransferRecoveryGate({
    storage: () => ({
      getItem: (key) => storage.get(key) ?? null,
      setItem: (key, value) => {
        storage.set(key, value);
      },
      removeItem: (key) => {
        storage.delete(key);
      },
    }),
    exclusive: async (run) => run(),
  });
  const terminal = vi.fn();
  const client = createApiClient({ baseUrl: "/api/v1", fetch: fetcher });
  const keys = vi.fn(() => crypto.randomUUID());
  // Numeric values are an explicit test vector, not a release default; the FE policy is injected.
  const controller = createTransferController({
    client,
    csrf: () => "fixture-csrf",
    recovery,
    policy: { maxManual: 3, withinMs: 15 * 60_000 },
    key: keys,
    now: () => mono,
    onTerminal: terminal,
  });
  disposables.push(() => {
    controller.dispose();
    client.dispose();
  });
  return {
    controller,
    recovery,
    storage,
    terminal,
    keys,
    advance: (ms: number) => {
      mono += ms;
    },
  };
}
it("blocks double submit and sends one immutable payload/key with CSRF after 428/OTP verification", async () => {
  const fetcher = vi
    .fn<typeof fetch>()
    .mockResolvedValueOnce(problem("STEP_UP_REQUIRED", 428, { challenge }))
    .mockResolvedValueOnce(
      Response.json({
        challengeId,
        status: "VERIFIED",
        purpose: "TRANSFER_STEP_UP",
        verifiedAt: "2026-11-28T00:00:00Z",
        expiresAt: "2099-01-01T00:05:00Z",
        correlationId: "verify",
      }),
    )
    .mockResolvedValueOnce(
      Response.json(receipt, {
        status: 201,
        headers: { "X-Correlation-ID": "current" },
      }),
    );
  const { controller, recovery, keys, storage } = setup(fetcher);
  controller.start(payload);
  controller.start(payload);
  await vi.waitFor(() =>
    expect(controller.getSnapshot().phase).toBe("challenge"),
  );
  expect([...storage.entries()]).toEqual([[TRANSFER_REVIEW_FLAG, "1"]]);
  expect(keys).toHaveBeenCalledTimes(1);
  await controller.verify("123456");
  expect(controller.getSnapshot().phase).toBe("completed");
  const first = fetcher.mock.calls[0][1],
    retry = fetcher.mock.calls[2][1];
  expect(first?.body).toBe(retry?.body);
  expect(JSON.parse(String(first?.body)).description).toBe("QA");
  expect(new Headers(first?.headers).get("Idempotency-Key")).toBe(
    new Headers(retry?.headers).get("Idempotency-Key"),
  );
  expect(new Headers(retry?.headers).get("X-Step-Up-Challenge")).toBeNull();
  expect(new Headers(retry?.headers).get("X-CSRF-Token")).toBe("fixture-csrf");
  expect(JSON.parse(String(fetcher.mock.calls[1][1]?.body))).toEqual({
    challengeId,
    method: "OTP",
    otp: "123456",
  });
  expect(recovery.read()).toBe("clear");
  expect(controller.getSnapshot().meta).not.toHaveProperty("data");
});
it("retains unknown and replays the same key/body after a lost response", async () => {
  const fetcher = vi
    .fn<typeof fetch>()
    .mockRejectedValueOnce(new TypeError("network"))
    .mockResolvedValueOnce(
      Response.json(receipt, {
        status: 201,
        headers: { "Idempotent-Replayed": "true", "X-Correlation-ID": "retry" },
      }),
    );
  const { controller, recovery } = setup(fetcher);
  controller.start(payload);
  await vi.waitFor(() =>
    expect(controller.getSnapshot().phase).toBe("unknown"),
  );
  expect(recovery.read()).toBe("review-required");
  await controller.retry();
  expect(controller.getSnapshot().phase).toBe("completed");
  expect(controller.getSnapshot().meta?.idempotentReplayed).toBe(true);
  expect(controller.getSnapshot().bodyCorrelationId).toBe("original");
  expect(controller.getSnapshot().meta?.correlationId).toBe("retry");
  expect(fetcher.mock.calls[0][1]?.body).toBe(fetcher.mock.calls[1][1]?.body);
  expect(
    new Headers(fetcher.mock.calls[0][1]?.headers).get("Idempotency-Key"),
  ).toBe(new Headers(fetcher.mock.calls[1][1]?.headers).get("Idempotency-Key"));
});
it("keeps 422 terminal replay FAILED and never turns it into a success toast", async () => {
  const fetcher = vi.fn<typeof fetch>().mockResolvedValue(
    problem("FRAUD_BLOCKED", 422, {
      reference: ref,
      transferStatus: "FAILED",
      failureCode: "FRAUD_BLOCKED",
    }),
  );
  const { controller, recovery, terminal } = setup(fetcher);
  controller.start(payload);
  await vi.waitFor(() => expect(controller.getSnapshot().phase).toBe("failed"));
  expect(controller.getSnapshot().reference).toBe(ref);
  expect(recovery.read()).toBe("clear");
  expect(terminal).toHaveBeenCalledTimes(1);
});
it.each([
  ["INSUFFICIENT_BALANCE", "Số dư khả dụng không đủ"],
  ["LIMIT_EXCEEDED", "Vượt hạn mức"],
])(
  "explains %s before creation and on a failed receipt",
  async (code, reason) => {
    const fetcher = vi
      .fn<typeof fetch>()
      .mockResolvedValueOnce(problem(code, 422))
      .mockResolvedValueOnce(
        problem("TRANSFER_FAILED", 422, {
          reference: ref,
          transferStatus: "FAILED",
          failureCode: code,
        }),
      );
    const { controller } = setup(fetcher);
    for (const phase of ["rejected", "failed"]) {
      controller.start({ ...payload, amount: "15000000.00" });
      await vi.waitFor(() =>
        expect(controller.getSnapshot().phase).toBe(phase),
      );
      expect(controller.getSnapshot().message).toContain(reason);
      controller.reset();
    }
  },
);
it("separates pre-T1 rejection from unknown, and refuses a malformed terminal proof", async () => {
  const fetcher = vi
    .fn<typeof fetch>()
    .mockResolvedValueOnce(problem("INSUFFICIENT_BALANCE", 422))
    .mockResolvedValueOnce(
      problem("INSUFFICIENT_BALANCE", 422, {
        reference: "bad-reference",
        transferStatus: "FAILED",
      }),
    );
  const { controller, recovery } = setup(fetcher);
  controller.start(payload);
  await vi.waitFor(() =>
    expect(controller.getSnapshot().phase).toBe("rejected"),
  );
  expect(recovery.read()).toBe("clear");
  controller.reset();
  controller.start(payload);
  await vi.waitFor(() =>
    expect(controller.getSnapshot().phase).toBe("unknown"),
  );
  expect(recovery.read()).toBe("review-required");
});
it("honors in-progress Retry-After and stops retrying a conflict", async () => {
  const fetcher = vi
    .fn<typeof fetch>()
    .mockResolvedValueOnce(problem("IDEMPOTENCY_IN_PROGRESS", 409))
    .mockResolvedValueOnce(problem("IDEMPOTENCY_CONFLICT", 409));
  const { controller, advance } = setup(fetcher);
  controller.start(payload);
  await vi.waitFor(() =>
    expect(controller.getSnapshot().phase).toBe("unknown"),
  );
  expect(controller.canRetry()).toBe(false);
  await controller.retry();
  expect(fetcher).toHaveBeenCalledTimes(1);
  advance(2001);
  await controller.retry();
  expect(controller.getSnapshot().code).toBe("IDEMPOTENCY_CONFLICT");
  expect(controller.canRetry()).toBe(false);
});
it("limits manual retries by injected monotonic policy without generating a replacement key", async () => {
  const fetcher = vi
    .fn<typeof fetch>()
    .mockRejectedValue(new TypeError("network"));
  const { controller, keys, advance } = setup(fetcher);
  controller.start(payload);
  await vi.waitFor(() =>
    expect(controller.getSnapshot().phase).toBe("unknown"),
  );
  for (let n = 0; n < 3; n++) await controller.retry();
  expect(controller.canRetry()).toBe(false);
  await controller.retry();
  expect(fetcher).toHaveBeenCalledTimes(4);
  expect(keys).toHaveBeenCalledTimes(1);
  advance(16 * 60_000);
  expect(controller.canRetry()).toBe(false);
});
it("expires the monotonic retry window even when manual retries remain", async () => {
  const fetcher = vi
    .fn<typeof fetch>()
    .mockRejectedValue(new TypeError("network"));
  const { controller, keys, advance, recovery } = setup(fetcher);
  controller.start(payload);
  await vi.waitFor(() =>
    expect(controller.getSnapshot().phase).toBe("unknown"),
  );
  advance(15 * 60_000 - 1);
  expect(controller.canRetry()).toBe(true);
  advance(1);
  expect(controller.canRetry()).toBe(false);
  await controller.retry();
  expect(fetcher).toHaveBeenCalledTimes(1);
  expect(keys).toHaveBeenCalledTimes(1);
  expect(recovery.read()).toBe("review-required");
});
it("OTP continuation leaves the three manual error retries available", async () => {
  const fetcher = vi
    .fn<typeof fetch>()
    .mockResolvedValueOnce(problem("STEP_UP_REQUIRED", 428, { challenge }))
    .mockResolvedValueOnce(
      Response.json({
        challengeId,
        status: "VERIFIED",
        purpose: "TRANSFER_STEP_UP",
        verifiedAt: "2026-11-28T00:00:00Z",
        expiresAt: "2099-01-01T00:05:00Z",
        correlationId: "verify",
      }),
    )
    .mockRejectedValue(new TypeError("network"));
  const { controller, keys, recovery } = setup(fetcher);
  controller.start(payload);
  await vi.waitFor(() =>
    expect(controller.getSnapshot().phase).toBe("challenge"),
  );
  await controller.verify("123456");
  expect(controller.getSnapshot().phase).toBe("unknown");
  for (let n = 0; n < 3; n++) {
    expect(controller.canRetry()).toBe(true);
    await controller.retry();
  }
  expect(controller.canRetry()).toBe(false);
  await controller.retry();
  expect(fetcher).toHaveBeenCalledTimes(6);
  const posts = fetcher.mock.calls.filter(([url]) =>
    String(url).endsWith("/transfers"),
  );
  expect(posts).toHaveLength(5);
  expect(new Set(posts.map(([, init]) => init?.body)).size).toBe(1);
  expect(
    new Set(
      posts.map(([, init]) =>
        new Headers(init?.headers).get("Idempotency-Key"),
      ),
    ).size,
  ).toBe(1);
  expect(keys).toHaveBeenCalledTimes(1);
  expect(recovery.read()).toBe("review-required");
});
it("never treats a defensive 202 PENDING as completed; GET terminal ends the attempt", async () => {
  const fetcher = vi
    .fn<typeof fetch>()
    .mockResolvedValueOnce(
      Response.json({ ...receipt, status: "PENDING" }, { status: 202 }),
    )
    .mockResolvedValueOnce(Response.json(receipt));
  const { controller, recovery } = setup(fetcher);
  controller.start(payload);
  await vi.waitFor(() =>
    expect(controller.getSnapshot().phase).toBe("unknown"),
  );
  expect(recovery.read()).toBe("review-required");
  await controller.check();
  expect(controller.getSnapshot().phase).toBe("completed");
  expect(fetcher.mock.calls[1][0]).toBe("/api/v1/transfers/" + ref);
  expect(fetcher.mock.calls[1][1]?.method).toBe("GET");
});
it("disposal preserves the guard and never schedules an automatic retry", async () => {
  const fetcher = vi
    .fn<typeof fetch>()
    .mockRejectedValue(new TypeError("network"));
  const { controller, recovery } = setup(fetcher);
  controller.start(payload);
  await vi.waitFor(() =>
    expect(controller.getSnapshot().phase).toBe("unknown"),
  );
  controller.dispose();
  expect(recovery.read()).toBe("review-required");
  expect(fetcher).toHaveBeenCalledTimes(1);
});
