// @vitest-environment jsdom
import "../../../test/setup-dom";
import { randomUUID } from "node:crypto";
import { expect, it } from "vitest";
import {
  cleanup,
  configure,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { MemoryRouter } from "react-router-dom";
import { createApiClient } from "../../../shared/api/client";
import type { AuthResponse } from "../../../shared/auth/contracts";
import { advisoryAssessmentApi } from "../../fraud/v1/advisory-assessment-api";
import { AdvisoryAssessmentTracePanel } from "../../staff/v1/AdvisoryAssessmentTracePanel";
import {
  PreTransferAdvisoryPanel,
  responseSchemaV4,
} from "./PreTransferAdvisoryPanel";

it.runIf(process.env.RUN_INTEGRATED_ADVISORY_QA === "1")(
  "renders scenarios-v4 and staff trace using real QA auth, HTTP and persisted assessment",
  async () => {
    const password = process.env.APP_QA_PASSWORD;
    const token = process.env.QA_SMS_TOKEN;
    if (!password || !token)
      throw new Error("Protected synthetic QA credentials required");
    const base = "http://127.0.0.1:18083/api/v1";
    const nativeFetch = globalThis.fetch;
    let assessmentRequests = 0;
    const decisions: Array<{
      capability: string | null;
      body: Record<string, unknown>;
      response: unknown;
      status: number;
      elapsedMs: number;
    }> = [];
    configure({
      getElementError: (message) => new Error(message ?? "QA element missing"),
    });

    function session() {
      let cookie = "";
      let csrf = "";
      let auth: AuthResponse | undefined;
      const network: typeof fetch = async (input, init = {}) => {
        const url = new URL(
          typeof input === "string" || input instanceof URL ? input : input.url,
        );
        if (
          url.origin !== "http://127.0.0.1:18083" ||
          !url.pathname.startsWith("/api/v1/")
        ) {
          throw new Error("Unexpected non-QA API target");
        }
        const path = url.pathname.slice("/api/v1".length);
        const method = init.method ?? "GET";
        if (
          method !== "GET" &&
          !(
            method === "POST" &&
            [
              "/auth/login",
              "/auth/otp/verify",
              "/auth/logout",
              "/transfer-risk-assessment",
            ].includes(path)
          )
        ) {
          throw new Error(
            "Live advisory test cannot submit a transfer or mutate business configuration",
          );
        }
        if (
          path === "/transfer-risk-assessment" &&
          process.env.QA_EXISTING_ADVISORY_ID
        ) {
          throw new Error("Read-only verification cannot create an assessment");
        }
        if (path === "/transfer-risk-assessment" && ++assessmentRequests > 1) {
          throw new Error(
            "Live panel allows exactly one hosted assessment; no retry",
          );
        }
        const headers = new Headers(init.headers);
        headers.set("Origin", "http://localhost:5173");
        if (cookie) headers.set("Cookie", cookie);
        const started = performance.now();
        const response = await nativeFetch(url, {
          ...init,
          headers,
          redirect: "error",
          signal: init.signal ?? AbortSignal.timeout(15000),
        });
        for (const value of response.headers.getSetCookie()) {
          if (value.startsWith("DB_SESSION=")) cookie = value.split(";")[0];
        }
        if (path === "/transfer-risk-assessment") {
          decisions.push({
            capability: headers.get("X-Advisory-Capability"),
            body: JSON.parse(String(init.body)),
            response: await response.clone().json(),
            status: response.status,
            elapsedMs: Math.round(performance.now() - started),
          });
        }
        return response;
      };
      const post = async (path: string, body: unknown) => {
        const result = await network(base + path, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            ...(csrf ? { "X-CSRF-Token": csrf } : {}),
          },
          body: JSON.stringify(body),
        });
        if (!result.ok)
          throw new Error(`QA ${path} returned HTTP ${result.status}`);
        return result.json();
      };
      return {
        network,
        client: createApiClient({ baseUrl: base, fetch: network }),
        get csrf() {
          return csrf;
        },
        get auth() {
          if (!auth) throw new Error("QA session not authenticated");
          return auth;
        },
        async login(username: string, phone: string, id: string) {
          const challenge = await post("/auth/login", { username, password });
          let otp: string | undefined;
          for (let attempt = 0; attempt < 16 && !otp; attempt++) {
            const sms = await nativeFetch(
              `http://127.0.0.1:18084/messages?destination=${phone}`,
              {
                headers: { "X-QA-SMS-Token": token! },
                redirect: "error",
                signal: AbortSignal.timeout(5000),
              },
            );
            if (!sms.ok) throw new Error("QA mailbox unavailable");
            const messages: Array<{
              type: string;
              otp?: string;
              expiresAt: string;
            }> = await sms.json();
            otp = messages.find(
              (item) =>
                item.type === "OTP" &&
                Date.parse(item.expiresAt) ===
                  Date.parse(challenge.challenge.expiresAt),
            )?.otp;
            if (!otp) await new Promise((resolve) => setTimeout(resolve, 250));
          }
          if (!otp) throw new Error("Matching QA OTP not delivered");
          await post("/auth/otp/verify", {
            challengeId: challenge.challenge.challengeId,
            otp,
          });
          const result = await network(base + "/auth/session");
          if (!result.ok) throw new Error("Cannot read QA session");
          auth = await result.json();
          if (!auth || auth.user.userId !== id || !auth.session.csrfToken)
            throw new Error("Unexpected QA identity");
          csrf = auth.session.csrfToken;
        },
        async logout() {
          if (csrf) await post("/auth/logout", {}).catch(() => undefined);
          cookie = "";
          csrf = "";
        },
      };
    }
    const customer = session();
    const staff = session();
    const cache = new QueryClient({
      defaultOptions: { queries: { retry: false, gcTime: 0 } },
    });
    async function verifyStaffDetail(id: string, expectedVersion: string) {
      render(
        <MemoryRouter>
          <QueryClientProvider client={cache}>
            <AdvisoryAssessmentTracePanel
              user={staff.auth.user}
              client={staff.client}
            />
          </QueryClientProvider>
        </MemoryRouter>,
      );
      fireEvent.click(await screen.findByText("#" + id, {}, { timeout: 5000 }));
      const label = await screen.findByText(
        "Hoạt động người nhận (24h & nền 30 cửa sổ)",
        {},
        { timeout: 5000 },
      );
      const row = label.closest("tr");
      expect(row).not.toBeNull();
      expect(row?.textContent).toContain(expectedVersion);
      expect(row?.textContent).toContain("24h vào (khác chủ)");
      expect(row?.textContent).toContain("24h ra (khác chủ)");
      expect(row?.textContent).toContain("24h cùng chủ");
      expect(row?.textContent).not.toContain(
        "Không có dữ liệu hoạt động người nhận",
      );
    }
    try {
      await customer.login(
        "qa-history-sender",
        "0900000014",
        "9000000000000014",
      );
      await staff.login("qa-admin", "0900000022", "9000000000000022");
      const accountsResponse = await customer.network(base + "/accounts");
      if (!accountsResponse.ok) throw new Error("Cannot read fixture accounts");
      type Account = {
        accountId: string;
        accountNumberLast4: string;
        availableBalance: string;
        ledgerBalance: string;
      };
      const accounts: { items: Account[] } = await accountsResponse.json();
      const source = accounts.items.find(
        (item) => item.accountNumberLast4 === "0016",
      );
      if (!source) throw new Error("Missing QA source");
      const existingId = process.env.QA_EXISTING_ADVISORY_ID;
      if (existingId) {
        if (!/^[1-9][0-9]*$/.test(existingId))
          throw new Error("Invalid read-only QA assessment ID");
        const existing = await advisoryAssessmentApi.detail(
          staff.client,
          existingId,
          AbortSignal.timeout(5000),
        );
        if (
          !existing.draftId.startsWith("qa-live-panel-") ||
          existing.sourceAccountId !== source.accountId
        ) {
          throw new Error(
            "Expected this synthetic sender's existing live-panel assessment",
          );
        }
        expect(existing.featureSnapshot.recipientActivity).toMatchObject({
          version: "recipient-activity-v1",
        });
        await verifyStaffDetail(existingId, "recipient-activity-v1");
        const denied = await customer.network(
          base + "/admin/advisory-assessments/" + existingId,
        );
        expect(denied.status).toBe(403);
        const afterResponse = await customer.network(base + "/accounts");
        if (!afterResponse.ok) throw new Error("Cannot verify source balance");
        const after: { items: Account[] } = await afterResponse.json();
        const afterSource = after.items.find(
          (item) => item.accountId === source.accountId,
        );
        expect(afterSource?.availableBalance).toBe(source.availableBalance);
        expect(afterSource?.ledgerBalance).toBe(source.ledgerBalance);
        expect(assessmentRequests).toBe(0);
        console.info(
          "QA read-only staff integration " +
            JSON.stringify({
              assessmentId: existingId,
              warningLevel: existing.warningLevel,
              classifierStatus: existing.classifierStatus,
              score: existing.classifierScore,
              staffDetailRendered: true,
              customerForbidden: true,
              balancesUnchanged: true,
              assessmentRequests,
              transferSubmitted: false,
            }),
        );
        return;
      }
      const draftId = "qa-live-panel-" + randomUUID();
      const draft = {
        sourceAccountId: source.accountId,
        destination: { accountNumber: "000000000018" },
        amount: "1000000.00",
        currency: "VND" as const,
        purposeCategory: "UNKNOWN" as const,
        description: "QA panel verification",
        advisoryDraftId: draftId,
      };
      const view = render(
        <PreTransferAdvisoryPanel
          client={customer.client}
          csrfToken={customer.csrf}
          draft={draft}
        />,
      );
      await waitFor(() => expect(decisions).toHaveLength(1), { timeout: 6000 });
      expect(decisions[0].status).toBe(200);
      expect(decisions[0].capability).toBe("scenarios-v4");
      expect(decisions[0].body.includeClassifier).toBe(true);
      expect(decisions[0].body).not.toHaveProperty("description");
      const decision = responseSchemaV4.parse(decisions[0].response);
      const message =
        decision.warningLevel === "RED"
          ? /Giao dịch có dấu hiệu bất thường/i
          : decision.warningLevel === "YELLOW"
            ? /Bạn nên kiểm tra kỹ thông tin người nhận/i
            : decision.status === "INSUFFICIENT_HISTORY"
              ? /Chưa đủ dữ liệu để đánh giá/i
              : decision.status === "UNAVAILABLE"
                ? /Hiện chưa thể đánh giá giao dịch/i
                : /Chưa ghi nhận dấu hiệu cần cảnh báo/i;
      expect(await screen.findByText(message)).toBeTruthy();
      expect(
        screen.queryByText(/SystemOne|timeout|fallback|score|clef/i),
      ).toBeNull();
      expect(screen.queryAllByRole("radio")).toHaveLength(
        decision.questionCode ? 3 : 0,
      );
      view.rerender(
        <PreTransferAdvisoryPanel
          client={customer.client}
          csrfToken={customer.csrf}
          draft={{ ...draft, description: "Changed local description" }}
        />,
      );
      expect(assessmentRequests).toBe(1);

      let detail:
        | Awaited<ReturnType<typeof advisoryAssessmentApi.detail>>
        | undefined;
      for (let attempt = 0; attempt < 12 && !detail; attempt++) {
        const page = await advisoryAssessmentApi.list(
          staff.client,
          { page: 0, draftId },
          AbortSignal.timeout(5000),
        );
        expect(page.items.length).toBeLessThanOrEqual(1);
        if (page.items.length === 1)
          detail = await advisoryAssessmentApi.detail(
            staff.client,
            page.items[0].assessmentId,
            AbortSignal.timeout(5000),
          );
        if (!detail) await new Promise((resolve) => setTimeout(resolve, 250));
      }
      if (!detail) throw new Error("Missing persisted live panel trace");
      expect(detail.warningLevel).toBe(decision.warningLevel);
      expect(detail.finalStatus).toBe(decision.status);
      expect(detail.rulePolicySnapshot?.capability).toBe("scenarios-v4");
      expect(detail.featureSnapshot.recipientActivity).toMatchObject({
        version: "recipient-activity-v1",
      });
      if (detail.classifierStatus === "SUCCESS") {
        const score = detail.classifierScore;
        if (
          typeof score !== "number" ||
          !Number.isFinite(score) ||
          score < 0 ||
          score > 1
        )
          throw new Error("Invalid live classifier score");
        expect(detail.classifierThreshold).toBe(0.7);
        expect(detail.classifierRedThreshold).toBe(0.9);
        expect(detail.decisionSource).toBe("PROVIDER");
        expect(decision.warningLevel).toBe(
          score >= 0.9 ? "RED" : score >= 0.7 ? "YELLOW" : "NONE",
        );
      } else {
        expect(detail.classifierScore ?? null).toBeNull();
        expect(decision.warningLevel).toBe(
          detail.ruleStatus === "WARNING" ? "YELLOW" : "NONE",
        );
      }
      const denied = await customer.network(
        base + "/admin/advisory-assessments/" + detail.assessmentId,
      );
      expect(denied.status).toBe(403);
      view.unmount();
      await verifyStaffDetail(detail.assessmentId, "recipient-activity-v1");
      const afterResponse = await customer.network(base + "/accounts");
      if (!afterResponse.ok) throw new Error("Cannot verify fixture balance");
      const after: { items: Account[] } = await afterResponse.json();
      const afterSource = after.items.find(
        (item) => item.accountId === source.accountId,
      );
      expect(afterSource?.availableBalance).toBe(source.availableBalance);
      expect(afterSource?.ledgerBalance).toBe(source.ledgerBalance);
      console.info(
        "QA live V4 summary " +
          JSON.stringify({
            draftId,
            assessmentId: detail.assessmentId,
            requests: assessmentRequests,
            warningLevel: decision.warningLevel,
            status: decision.status,
            classifierStatus: detail.classifierStatus,
            score: detail.classifierScore,
            decisionSource: detail.decisionSource,
            requestMs: decisions[0].elapsedMs,
            staffDetailRendered: true,
            customerForbidden: true,
            balancesUnchanged: true,
            transferSubmitted: false,
          }),
      );
    } finally {
      cleanup();
      cache.clear();
      await customer.logout();
      await staff.logout();
    }
  },
  40000,
);
