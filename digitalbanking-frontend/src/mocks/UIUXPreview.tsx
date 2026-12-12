import { delay, http, HttpResponse } from "msw";
import { AuthApiApp } from "../features/auth/v1/AuthApiApp";
import { worker } from "./browser";
import {
  account,
  authFixture,
  fixtureTime,
  ownerProfile,
  ownerAccount,
  ownerAccounts,
} from "./fixtures";
import { limitsFixture } from "./limits-fixtures";
import type { components } from "../shared/api/generated/openapi";

type Schema<K extends keyof components["schemas"]> = components["schemas"][K];
const deviceRef = "11111111-2222-4333-8444-555555555555";

/** Explicit dev-only host for reviewing the real v1 components with MSW. */
export function prepareUIUXPreview() {
  if (!import.meta.env.DEV || import.meta.env.VITE_ENABLE_MOCKS !== "true")
    throw new Error("UI/UX preview requires explicit development mocks");
  const params = new URLSearchParams(location.search);
  const mode = params.get("uiuxRole") || "customer";
  const scenario = params.get("uiuxState") || "normal";
  const denySelf = () =>
    HttpResponse.json(
      {
        type: "about:blank",
        title: "Forbidden",
        status: 403,
        code: "AUTH_FORBIDDEN",
        detail: "Self scope required",
        instance: "/api/v1",
        correlationId: "fixture-self-scope",
        timestamp: fixtureTime,
        retryable: false,
      },
      { status: 403 },
    );
  let signedIn = mode !== "login";
  const auth: Schema<"AuthResponse"> = authFixture();
  if (mode === "staff")
    auth.user = {
      userId: "1002",
      customerId: null,
      userType: "STAFF",
      displayName: "QA Auditor",
      roles: ["AUDITOR"],
      privileges: [],
    };
  const challenge = () => ({
    challengeId: deviceRef,
    purpose: "SENSITIVE_ACTION" as const,
    methods: ["OTP" as const],
    expiresAt: new Date(Date.now() + 300_000).toISOString(),
    maxAttempts: 5,
    remainingAttempts: 5,
  });
  const device = {
    deviceRef,
    deviceName: "Trình duyệt QA",
    expiresAt: new Date(Date.now() + 86_400_000).toISOString(),
    lastUsedAt: null,
    current: true,
  };
  const page = (size: number, count: number) => ({
    number: 0,
    size,
    totalElements: count,
    totalPages: count ? 1 : 0,
    first: true,
    last: true,
  });
  let operation = "REGISTER";
  let nationalIdMasked: string | null = null;
  const sessionExpired: Schema<"Problem"> = {
    type: "about:blank",
    title: "AUTH_SESSION_EXPIRED",
    status: 401,
    code: "AUTH_SESSION_EXPIRED",
    detail: "Phiên QA tổng hợp chưa đăng nhập.",
    instance: "/api/v1/auth/session",
    timestamp: new Date().toISOString(),
    retryable: false,
    correlationId: "0f8fad5b-d9cb-469f-a165-70867728950e",
  };
  worker.use(
    http.get("*/api/v1/auth/session", () =>
      signedIn
        ? HttpResponse.json(auth)
        : HttpResponse.json(sessionExpired, {
            status: 401,
            headers: { "Content-Type": "application/problem+json" },
          }),
    ),
    http.post("*/api/v1/auth/logout", () => {
      signedIn = false;
      return new HttpResponse(null, { status: 204 });
    }),
    http.get("*/api/v1/auth/passcode/device", () =>
      HttpResponse.json({
        available: true,
        registered: true,
        device: {
          deviceRef,
          deviceName: device.deviceName,
          deviceFingerprint: "fixture-only",
          expiresAt: device.expiresAt,
        },
      }),
    ),
    http.post("*/api/v1/auth/passcode", () => {
      signedIn = true;
      return HttpResponse.json(auth);
    }),
    http.get("*/api/v1/auth/passcode/devices", () =>
      HttpResponse.json({ items: [device], canManage: true }),
    ),
    http.post("*/api/v1/auth/passcode/operations", async ({ request }) => {
      const body = (await request.json()) as { operation: string };
      operation = body.operation;
      return HttpResponse.json({ challenge: challenge() }, { status: 202 });
    }),
    http.post("*/api/v1/auth/passcode/operations/:id/complete", () =>
      HttpResponse.json({
        status:
          operation === "RESET"
            ? "RESET"
            : operation === "REVOKE"
              ? "REVOKED"
              : "REGISTERED",
        device: operation === "REVOKE" ? null : device,
      }),
    ),
    http.post("*/api/v1/auth/challenges/:id/resend", () =>
      HttpResponse.json({ challenge: challenge() }, { status: 202 }),
    ),
    http.get("*/api/v1/customers/me", () =>
      mode === "staff"
        ? denySelf()
        : HttpResponse.json(
            scenario === "profile-no-phone"
              ? { ...ownerProfile, phone: null }
              : ownerProfile,
          ),
    ),
    http.get("*/api/v1/customers/me/national-id", () =>
      HttpResponse.json(
        { nationalIdMasked },
        { headers: { "Cache-Control": "no-store" } },
      ),
    ),
    http.post("*/api/v1/customers/me/national-id", async ({ request }) => {
      const body = (await request.json()) as { nationalId?: unknown };
      if (
        typeof body.nationalId !== "string" ||
        !/^[0-9]{12}$/.test(body.nationalId)
      )
        return HttpResponse.json(
          {
            ...sessionExpired,
            title: "VALIDATION_ERROR",
            code: "VALIDATION_ERROR",
            status: 400,
          },
          { status: 400 },
        );
      nationalIdMasked = "********" + body.nationalId.slice(-4);
      return HttpResponse.json(
        { nationalIdMasked },
        { headers: { "Cache-Control": "no-store" } },
      );
    }),
    http.get("*/api/v1/accounts", async () => {
      if (mode === "staff") return denySelf();
      if (scenario === "slow") await delay(1500);
      return HttpResponse.json(
        scenario === "empty" ? { ...ownerAccounts, items: [] } : ownerAccounts,
      );
    }),
    http.get("*/api/v1/accounts/:id", () =>
      HttpResponse.json(mode === "staff" ? account : ownerAccount),
    ),
    http.get("*/api/v1/limits", async () => {
      if (scenario === "slow") await delay(1500);
      return HttpResponse.json(limitsFixture);
    }),
    http.post("*/api/v1/transfer-recipients/resolve", () =>
      HttpResponse.json({
        recipientName:
          "Nguyễn Thị B — Tên người nhận tổng hợp dài để kiểm tra xuống dòng",
        accountNumberMasked: "**** **** 0012",
        accountNumberLast4: "0012",
        correlationId: "fixture-only",
      }),
    ),
    http.get("*/api/v1/transactions", ({ request }) => {
      const query = new URL(request.url).searchParams;
      const direction =
        query.get("direction") === "CREDIT" ? "CREDIT" : "DEBIT";
      const items: Schema<"TransactionItem">[] =
        scenario === "empty"
          ? []
          : [
              {
                reference: "TXN20261113A1B2C3D4",
                direction,
                amount: "99999999999999999.00",
                currency: "VND",
                status: "COMPLETED",
                counterparty: {
                  displayName:
                    "Nguyễn Thị B — Tên người nhận tổng hợp dài để kiểm tra xuống dòng",
                  accountNumberMasked: "**** **** 4821",
                },
                description: "Dữ liệu QA tổng hợp",
                createdAt: fixtureTime,
                completedAt: fixtureTime,
              },
            ];
      return HttpResponse.json({
        items,
        page: page(Number(query.get("size") || 20), items.length),
        asOf: fixtureTime,
      });
    }),
    http.get("*/api/v1/audit", () =>
      HttpResponse.json({ items: [], page: page(20, 0), asOf: fixtureTime }),
    ),
  );
}

export function UIUXPreview() {
  return (
    <>
      <details className="uiux-preview-controls">
        <summary>UI/UX mock · dữ liệu tổng hợp</summary>
        <p>
          Không chứng minh cookie, quyền hoặc giao dịch BE. API chưa hỗ trợ sẽ
          báo lỗi, không gọi BE.
        </p>
        <a href="/customer?uiuxPreview=v1">Customer</a>
        {" · "}
        <a href="/staff/audit?uiuxPreview=v1&uiuxRole=staff">Staff</a>
        {" · "}
        <a href="/login?uiuxPreview=v1&uiuxRole=login">Passcode login</a>
      </details>
      <AuthApiApp />
    </>
  );
}
