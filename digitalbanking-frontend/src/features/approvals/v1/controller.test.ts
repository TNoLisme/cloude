import {
  afterAll,
  afterEach,
  beforeAll,
  beforeEach,
  expect,
  it,
  vi,
} from "vitest";
import { setupServer } from "msw/node";
import { http, HttpResponse } from "msw";
import { createApiClient } from "../../../shared/api/client";
import { approvalApi } from "../v2/approval-api";
import { createApprovalController, type AdminIntent } from "./controller";
import {
  roleOperations,
  canMake,
  canDecide,
  reviewPayload,
  limitProposalSchema,
} from "./model";
import {
  makerCheckerHandlers,
  prepareMakerCheckerPreview,
  resetMakerCheckerPreview,
  selectP2Actor,
  selectP2Scenario,
  p2Actors,
} from "../../../mocks/maker-checker-handlers";
const server = setupServer(...makerCheckerHandlers);
beforeAll(() => server.listen({ onUnhandledRequest: "error" }));
beforeEach(() => prepareMakerCheckerPreview());
afterEach(() => {
  server.resetHandlers();
  resetMakerCheckerPreview();
});
afterAll(() => server.close());
const body = {
  targetUserId: "4002",
  operation: "ASSIGN_ROLE",
  roleCode: "OPERATIONS",
};
const limit = {
  customerId: "2001",
  perTransactionLimit: "5000000.00",
  dailyLimit: "20000000.00",
  currency: "VND",
};
function fixture(actor = p2Actors[0], clock?: () => number) {
  const fetcher = vi.fn<typeof fetch>((...args) => fetch(...args));
  const client = createApiClient({
    baseUrl: "http://localhost/api/v1",
    fetch: fetcher,
  });
  const guard = {
    claim: vi.fn(async () => {}),
    clear: vi.fn(async () => {}),
    acknowledge: vi.fn(async () => {}),
    dispose: vi.fn(),
  };
  const denied = vi.fn();
  const controller = createApprovalController({
    client,
    actor,
    csrfToken: "p2-csrf",
    guard,
    onState: vi.fn(),
    onDenied: denied,
    now: clock,
    key: () => "test-key",
  });
  return { controller, client, fetcher, guard, denied };
}
async function createProposal(input: AdminIntent) {
  const f = fixture();
  await f.controller.start(input);
  expect(f.controller.state.phase).toBe("challenge");
  await f.controller.verify("123456");
  expect(f.controller.state.phase).toBe("done");
  const detail = await approvalApi.detail(
    f.client,
    f.controller.state.result!.approvalId,
    new AbortController().signal,
  );
  return { ...f, detail };
}
it.each(roleOperations)(
  "creates %s via 428 with immutable key/body, then another checker applies",
  async (operation) => {
    const input = {
      ...body,
      operation,
      ...(operation.includes("PRIVILEGE")
        ? { privilegeCode: "CHECKER", roleCode: undefined }
        : {}),
    };
    // Undefined is omitted on the wire and by strict schema optional branch selection.
    const proposal = operation.includes("PRIVILEGE")
      ? { targetUserId: "4002", operation, privilegeCode: "CHECKER" }
      : input;
    const f = await createProposal({ type: "ROLE_CHANGE", body: proposal });
    const posts = f.fetcher.mock.calls.filter(([url]) =>
      String(url).endsWith("/admin/roles"),
    );
    expect(posts).toHaveLength(2);
    expect(posts[0][1]?.body).toBe(posts[1][1]?.body);
    expect(new Headers(posts[0][1]?.headers).get("Idempotency-Key")).toBe(
      "test-key",
    );
    expect(
      new Headers(posts[1][1]?.headers).get("X-Step-Up-Challenge"),
    ).toBeTruthy();
    expect(f.controller.state.retries).toBe(0);
    expect(canDecide(p2Actors[0], f.detail)).toBe(false);
    expect(canDecide(p2Actors[4], f.detail)).toBe(false);
    selectP2Actor(p2Actors[1]);
    const checker = fixture(p2Actors[1]);
    await checker.controller.start({
      type: "ROLE_CHANGE",
      body: { decision: "APPROVE", decisionNote: "QA" },
      approval: f.detail,
    });
    expect(checker.controller.state.phase).toBe("challenge");
    await checker.controller.verify("123456");
    expect(checker.controller.state.result?.status).toBe("APPLIED");
    const final = await approvalApi.detail(
      checker.client,
      f.detail.approvalId,
      new AbortController().signal,
    );
    expect(final.checker?.userId).toBe("4003");
    expect(final.appliedAt).toBeTruthy();
  },
);
it.each(["ROLE_CHANGE", "LIMIT_CHANGE"] as const)(
  "rejects %s without appliedAt",
  async (type) => {
    const f = await createProposal({
      type,
      body: type === "ROLE_CHANGE" ? body : limit,
    });
    selectP2Actor(p2Actors[1]);
    const checker = fixture(p2Actors[1]);
    await checker.controller.start({
      type,
      body: { decision: "REJECT" },
      approval: f.detail,
    });
    await checker.controller.verify("123456");
    expect(checker.controller.state.result?.status).toBe("REJECTED");
    expect(checker.controller.state.result?.appliedAt).toBeNull();
  },
);
it("allows Operations checker to apply a limit, but not a role change", async () => {
  const f = await createProposal({ type: "LIMIT_CHANGE", body: limit });
  selectP2Actor(p2Actors[2]);
  const checker = fixture(p2Actors[2]);
  await checker.controller.start({
    type: "LIMIT_CHANGE",
    body: { decision: "APPROVE" },
    approval: f.detail,
  });
  await checker.controller.verify("123456");
  expect(checker.controller.state.result?.status).toBe("APPLIED");
  expect(canMake(p2Actors[2], "ROLE_CHANGE")).toBe(false);
});
it("prevents double submit and keeps a changed caller body out of the locked intent", async () => {
  const f = fixture(),
    draft = { ...body };
  await Promise.all([
    f.controller.start({ type: "ROLE_CHANGE", body: draft }),
    f.controller.start({ type: "ROLE_CHANGE", body: draft }),
  ]);
  draft.targetUserId = "9999";
  await f.controller.verify("000000");
  expect(f.controller.state.phase).toBe("challenge");
  expect(
    f.fetcher.mock.calls.filter(([url]) =>
      String(url).endsWith("/admin/roles"),
    ),
  ).toHaveLength(1);
  await f.controller.verify("123456");
  const posts = f.fetcher.mock.calls.filter(([url]) =>
    String(url).endsWith("/admin/roles"),
  );
  expect(posts).toHaveLength(2);
  expect(posts[0][1]?.body).toBe(posts[1][1]?.body);
  expect(f.controller.state.result?.targetId).toBe("4002");
});
it("replays a committed proposal after a lost response without a second approval", async () => {
  const f = fixture();
  await f.controller.start({ type: "ROLE_CHANGE", body });
  selectP2Scenario("lost-response");
  await f.controller.verify("123456");
  expect(f.controller.state.phase).toBe("unknown");
  expect(f.guard.clear).not.toHaveBeenCalled();
  await f.controller.retry();
  expect(f.controller.state.phase).toBe("done");
  const list = await approvalApi.list(
    f.client,
    { page: 0 },
    new AbortController().signal,
  );
  expect(list.items).toHaveLength(1);
  expect(f.controller.state.retries).toBe(1);
});
it("honors Retry-After and the three retry budget", async () => {
  let time = 0;
  const f = fixture(p2Actors[0], () => time);
  selectP2Scenario("rate-limit");
  await f.controller.start({ type: "ROLE_CHANGE", body });
  expect(f.controller.state.phase).toBe("unknown");
  await f.controller.retry();
  expect(f.fetcher).toHaveBeenCalledTimes(1);
  time = 2000;
  await f.controller.retry();
  expect(f.controller.state.phase).toBe("challenge");
  f.controller.dispose();
  const g = fixture(p2Actors[0], () => time);
  server.use(http.post("*/api/v1/admin/roles", () => HttpResponse.error()));
  await g.controller.start({ type: "ROLE_CHANGE", body });
  for (let i = 0; i < 4; i++) await g.controller.retry();
  expect(g.fetcher).toHaveBeenCalledTimes(4);
  expect(g.controller.state.phase).toBe("blocked");
  const h = fixture(p2Actors[0], () => time);
  await h.controller.start({ type: "ROLE_CHANGE", body });
  time += 900_000;
  await h.controller.retry();
  expect(h.fetcher).toHaveBeenCalledTimes(1);
});
it("locks a stale decision and reads the authoritative cancelled state", async () => {
  const f = await createProposal({ type: "ROLE_CHANGE", body });
  selectP2Actor(p2Actors[1]);
  selectP2Scenario("stale");
  const c = fixture(p2Actors[1]);
  await c.controller.start({
    type: "ROLE_CHANGE",
    approval: f.detail,
    body: { decision: "APPROVE" },
  });
  expect(c.controller.state.phase).toBe("blocked");
  expect(
    (
      await approvalApi.detail(
        c.client,
        f.detail.approvalId,
        new AbortController().signal,
      )
    ).status,
  ).toBe("CANCELLED");
  await c.controller.retry();
  expect(c.fetcher).toHaveBeenCalledTimes(2);
});
it("denies self proposal, self approval, Auditor, and malformed review before POST", async () => {
  const f = fixture();
  await f.controller.start({
    type: "ROLE_CHANGE",
    body: { ...body, targetUserId: "4001" },
  });
  expect(f.fetcher).not.toHaveBeenCalled();
  const auditor = fixture(p2Actors[3]);
  await auditor.controller.start({ type: "LIMIT_CHANGE", body: limit });
  expect(auditor.fetcher).not.toHaveBeenCalled();
  expect(
    reviewPayload("ROLE_CHANGE", {
      ...body,
      expectedVersion: 9,
      private: "secret",
    }),
  ).toEqual(body);
  expect(reviewPayload("ROLE_CHANGE", {})).toBeNull();
  expect(
    reviewPayload("ROLE_CHANGE", {
      ...body,
      privilegeCode: null,
      reason: null,
    }),
  ).toEqual(body);
  expect(
    limitProposalSchema.safeParse({
      ...limit,
      perTransactionLimit: "20000001.00",
    }).success,
  ).toBe(false);
  expect(
    limitProposalSchema.safeParse({ ...limit, dailyLimit: "no" }).success,
  ).toBe(false);
});
it.each(["forbidden", "policy"] as const)(
  "handles %s without success or blind retry",
  async (scenario) => {
    selectP2Scenario(scenario);
    const f = fixture();
    await f.controller.start({ type: "LIMIT_CHANGE", body: limit });
    expect(f.controller.state.phase).toBe("blocked");
    expect(f.controller.state.result).toBeUndefined();
    if (scenario === "forbidden") expect(f.denied).toHaveBeenCalledOnce();
    await f.controller.retry();
    expect(f.fetcher).toHaveBeenCalledTimes(1);
  },
);
it("disposal prevents a continuation in another actor/session", async () => {
  const f = fixture();
  await f.controller.start({ type: "ROLE_CHANGE", body });
  f.controller.dispose();
  await f.controller.verify("123456");
  expect(f.fetcher).toHaveBeenCalledTimes(1);
  expect(f.guard.dispose).toHaveBeenCalledOnce();
});
it("honors Retry-After on OTP verify without resubmitting business", async () => {
  let time = 0;
  const f = fixture(p2Actors[0], () => time);
  await f.controller.start({ type: "ROLE_CHANGE", body });
  server.use(
    http.post("*/api/v1/auth/step-up/verify", () =>
      HttpResponse.json(
        {
          type: "about:blank",
          title: "Rate limited",
          detail: "Fixture",
          instance: "/verify",
          status: 429,
          code: "RATE_LIMITED",
          correlationId: "fixture",
          timestamp: new Date().toISOString(),
          retryable: false,
        },
        { status: 429, headers: { "Retry-After": "2" } },
      ),
    ),
  );
  await f.controller.verify("123456");
  expect(f.fetcher).toHaveBeenCalledTimes(2);
  await f.controller.verify("123456");
  expect(f.fetcher).toHaveBeenCalledTimes(2);
  time = 2000;
  await f.controller.verify("123456");
  expect(f.fetcher).toHaveBeenCalledTimes(3);
  expect(f.controller.state.retries).toBe(0);
});
