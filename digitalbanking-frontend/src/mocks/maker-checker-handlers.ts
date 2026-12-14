import { http, HttpResponse } from "msw";
import { approvalSummarySchema } from "../features/approvals/v2/approval-api";
import {
  canMake,
  canDecide,
  isSupportedApproval,
  roleProposalSchema,
  limitProposalSchema,
  decisionSchema,
  type Actor,
  type RequestType,
} from "../features/approvals/v1/model";
import type { Approval } from "../features/approvals/v1/controller";

export const p2Actors: Actor[] = [
  {
    userId: "4001",
    userType: "STAFF",
    customerId: null,
    displayName: "Admin A — maker",
    roles: ["ADMIN"],
    privileges: ["CHECKER"],
  },
  {
    userId: "4003",
    userType: "STAFF",
    customerId: null,
    displayName: "Admin B — checker",
    roles: ["ADMIN"],
    privileges: ["CHECKER"],
  },
  {
    userId: "4004",
    userType: "STAFF",
    customerId: null,
    displayName: "Operations C — checker hạn mức",
    roles: ["OPERATIONS"],
    privileges: ["CHECKER"],
  },
  {
    userId: "4005",
    userType: "STAFF",
    customerId: null,
    displayName: "Auditor D — không có quyền P2",
    roles: ["AUDITOR"],
    privileges: [],
  },
  {
    userId: "4002",
    userType: "STAFF",
    customerId: null,
    displayName: "Admin đích — không tự duyệt",
    roles: ["ADMIN"],
    privileges: ["CHECKER"],
  },
];
export const p2Scenarios = [
  "normal",
  "lost-response",
  "forbidden",
  "stale",
  "rate-limit",
  "policy",
] as const;
export type P2Scenario = (typeof p2Scenarios)[number];
let enabled = false,
  actor = p2Actors[0],
  scenario: P2Scenario = "normal",
  nextId = 8100;
const approvals = new Map<string, Approval>();
const replays = new Map<
  string,
  { body: string; data: Record<string, unknown>; status: number }
>();
const challenges = new Map<
  string,
  {
    actor: string;
    path: string;
    key: string;
    body: string;
    verified: boolean;
    expiresAt: string;
  }
>();
export function selectP2Actor(value: Actor) {
  actor = value;
}
export function selectP2Scenario(value: P2Scenario) {
  scenario = value;
}
export function prepareMakerCheckerPreview() {
  enabled = true;
  actor = p2Actors[0];
  scenario = "normal";
  nextId = 8100;
  approvals.clear();
  replays.clear();
  challenges.clear();
}
export function resetMakerCheckerPreview() {
  enabled = false;
  approvals.clear();
  replays.clear();
  challenges.clear();
}
function problem(
  status: number,
  code: string,
  extra: Record<string, unknown> = {},
  headers?: Record<string, string>,
) {
  return HttpResponse.json(
    {
      type: "about:blank",
      title: code,
      detail: "Dữ liệu tổng hợp P2",
      instance: "/api/v1/admin",
      status,
      code,
      correlationId: "p2-fixture",
      timestamp: new Date().toISOString(),
      retryable: false,
      ...extra,
    },
    { status, headers },
  );
}
function visible(item: Approval) {
  return (
    isSupportedApproval(item.requestType) &&
    canMake(actor, item.requestType) &&
    (item.maker.userId === actor.userId || actor.privileges.includes("CHECKER"))
  );
}
async function write(request: Request, type: RequestType, approvalId?: string) {
  if (!enabled) return;
  const path = new URL(request.url).pathname;
  if (request.headers.get("X-CSRF-Token") !== "p2-csrf")
    return problem(403, "AUTH_FORBIDDEN");
  if (!canMake(actor, type)) return problem(403, "AUTH_FORBIDDEN");
  const key = request.headers.get("Idempotency-Key");
  if (!key || !/^[A-Za-z0-9._:~-]{1,255}$/.test(key))
    return problem(400, "VALIDATION_ERROR");
  const raw: unknown = await request.json();
  const parsed = (
    approvalId
      ? decisionSchema
      : type === "ROLE_CHANGE"
        ? roleProposalSchema
        : limitProposalSchema
  ).safeParse(raw);
  if (!parsed.success) return problem(400, "VALIDATION_ERROR");
  const body = JSON.stringify(parsed.data),
    replayKey = `${actor.userId}:${path}:${key}`;
  const replay = replays.get(replayKey);
  if (replay)
    return replay.body === body
      ? HttpResponse.json(replay.data, {
          status: replay.status,
          headers: { "Idempotent-Replayed": "true" },
        })
      : problem(409, "IDEMPOTENCY_CONFLICT");
  const item = approvalId ? approvals.get(approvalId) : undefined;
  if (approvalId && (!item || !visible(item)))
    return problem(404, "APPROVAL_NOT_FOUND");
  if (item && item.status !== "PENDING")
    return problem(409, "APPROVAL_ALREADY_DECIDED");
  if (item && !canDecide(actor, item)) return problem(409, "ROLE_CONFLICT");
  if (
    !item &&
    type === "ROLE_CHANGE" &&
    (parsed.data as { targetUserId: string }).targetUserId === actor.userId
  )
    return problem(409, "ROLE_CONFLICT");
  if (scenario === "forbidden") {
    scenario = "normal";
    return problem(403, "AUTH_FORBIDDEN");
  }
  if (scenario === "rate-limit") {
    scenario = "normal";
    return problem(429, "RATE_LIMITED", {}, { "Retry-After": "2" });
  }
  if (scenario === "policy" && type === "LIMIT_CHANGE") {
    scenario = "normal";
    return problem(422, "LIMIT_OUT_OF_POLICY");
  }
  if (scenario === "stale" && item) {
    scenario = "normal";
    item.status = "CANCELLED";
    return problem(409, "APPROVAL_ALREADY_DECIDED");
  }
  const proof = request.headers.get("X-Step-Up-Challenge");
  const challenge = proof ? challenges.get(proof) : undefined;
  if (
    proof &&
    (!challenge ||
      !challenge.verified ||
      challenge.actor !== actor.userId ||
      challenge.path !== path ||
      challenge.key !== key ||
      challenge.body !== body)
  )
    return problem(409, "STEP_UP_CHALLENGE_MISMATCH");
  if (challenge && Date.parse(challenge.expiresAt) <= Date.now())
    return problem(410, "AUTH_CHALLENGE_EXPIRED");
  if (!challenge) {
    const challengeId = crypto.randomUUID(),
      expiresAt = new Date(Date.now() + 300_000).toISOString();
    challenges.set(challengeId, {
      actor: actor.userId,
      path,
      key,
      body,
      verified: false,
      expiresAt,
    });
    return problem(428, "STEP_UP_REQUIRED", {
      challenge: {
        challengeId,
        purpose: "SENSITIVE_ACTION",
        methods: ["OTP"],
        expiresAt,
        maxAttempts: 5,
        remainingAttempts: 5,
        channel: "SMS",
        maskedDestination: "***0000",
      },
    });
  }
  const at = new Date().toISOString();
  let data: Record<string, unknown>, status: number;
  if (item) {
    const d = decisionSchema.parse(parsed.data);
    item.status = d.decision === "APPROVE" ? "APPLIED" : "REJECTED";
    item.checker = { userId: actor.userId, displayName: actor.displayName };
    item.decidedAt = at;
    item.appliedAt = d.decision === "APPROVE" ? at : null;
    item.decisionNote = d.decisionNote ?? null;
    data = structuredClone(item);
    status = 200;
  } else {
    const payload = parsed.data as Record<string, unknown>;
    const created: Approval = {
      approvalId: String(nextId++),
      requestType: type,
      targetType:
        type === "ROLE_CHANGE"
          ? "APP_USER"
          : payload.accountId
            ? "ACCOUNT"
            : "CUSTOMER",
      targetId: String(
        payload.targetUserId ?? payload.accountId ?? payload.customerId,
      ),
      status: "PENDING",
      maker: { userId: actor.userId, displayName: actor.displayName },
      checker: null,
      createdAt: at,
      decidedAt: null,
      appliedAt: null,
      correlationId: "p2-fixture",
      payload,
    };
    approvals.set(created.approvalId, created);
    data = approvalSummarySchema.parse(created);
    status = 201;
  }
  challenges.delete(proof!);
  replays.set(replayKey, { body, data, status });
  if (scenario === "lost-response") {
    scenario = "normal";
    return HttpResponse.error();
  }
  return HttpResponse.json(data, { status });
}
export const makerCheckerHandlers = [
  http.get("*/api/v1/admin/users", () => {
    if (!actor.roles.includes("ADMIN"))
      return new HttpResponse(null, { status: 403 });
    return HttpResponse.json({
      items: p2Actors
        .filter((staff) => staff.userId !== actor.userId)
        .map((staff) => ({
          userId: staff.userId,
          roleCodes: staff.roles,
          privilegeCodes: staff.privileges,
        })),
      hasMore: false,
      nextAfter: null,
    });
  }),
  http.get("*/api/v1/admin/approvals", ({ request }) => {
    if (!enabled) return;
    if (!canMake(actor, "LIMIT_CHANGE")) return problem(403, "AUTH_FORBIDDEN");
    const q = new URL(request.url).searchParams,
      page = Number(q.get("page") ?? 0),
      size = Number(q.get("size") ?? 20);
    const all = [...approvals.values()]
      .filter(visible)
      .filter((x) => !q.has("makerId") || q.get("makerId") === x.maker.userId)
      .filter(
        (x) => !q.get("requestType") || q.get("requestType") === x.requestType,
      )
      .filter((x) => !q.get("status") || q.get("status") === x.status)
      .reverse();
    return HttpResponse.json({
      items: all
        .slice(page * size, (page + 1) * size)
        .map((x) => approvalSummarySchema.parse(x)),
      page: {
        number: page,
        size,
        totalElements: all.length,
        totalPages: Math.ceil(all.length / size),
        first: page === 0,
        last: (page + 1) * size >= all.length,
      },
      asOf: new Date().toISOString(),
    });
  }),
  http.get("*/api/v1/admin/approvals/:id", ({ params }) => {
    if (!enabled) return;
    const item = approvals.get(String(params.id));
    return item && visible(item)
      ? HttpResponse.json(item)
      : problem(404, "APPROVAL_NOT_FOUND");
  }),
  ...(["roles", "limits"] as const).flatMap((resource) => {
    const type = resource === "roles" ? "ROLE_CHANGE" : "LIMIT_CHANGE";
    return [
      http.post(`*/api/v1/admin/${resource}`, ({ request }) =>
        write(request, type),
      ),
      http.post(
        `*/api/v1/admin/${resource}/:id/approve`,
        ({ request, params }) => write(request, type, String(params.id)),
      ),
    ];
  }),
  http.post("*/api/v1/auth/step-up/verify", async ({ request }) => {
    if (!enabled) return;
    if (request.headers.get("X-CSRF-Token") !== "p2-csrf")
      return problem(403, "AUTH_FORBIDDEN");
    const body = (await request.json()) as {
      challengeId: string;
      method: string;
      otp: string;
    };
    const c = challenges.get(body.challengeId);
    if (!c || c.actor !== actor.userId)
      return problem(409, "STEP_UP_CHALLENGE_MISMATCH");
    if (Date.parse(c.expiresAt) <= Date.now())
      return problem(410, "AUTH_CHALLENGE_EXPIRED");
    if (body.method !== "OTP" || body.otp !== "123456")
      return problem(401, "AUTH_OTP_INVALID");
    c.verified = true;
    return HttpResponse.json({
      challengeId: body.challengeId,
      status: "VERIFIED",
      purpose: "SENSITIVE_ACTION",
      verifiedAt: new Date().toISOString(),
      expiresAt: c.expiresAt,
      correlationId: "p2-fixture",
    });
  }),
];
