// @vitest-environment jsdom
import "../../../test/setup-dom";
import { randomUUID } from "node:crypto";
import { expect, it } from "vitest";
import { cleanup, configure, render, screen } from "@testing-library/react";
import { createApiClient } from "../../../shared/api/client";
import { PreTransferAdvisoryPanel } from "./PreTransferAdvisoryPanel";

it.runIf(process.env.RUN_INTEGRATED_ADVISORY_QA === "1")(
  "renders the combined QA response through real password/OTP, HTTP and provider orchestration",
  async () => {
    const password = process.env.APP_QA_PASSWORD;
    const token = process.env.QA_SMS_TOKEN;
    if (!password || !token)
      throw new Error("Protected synthetic QA credentials required");
    const base = "http://127.0.0.1:18083/api/v1";
    const nativeFetch = globalThis.fetch;
    let cookie = "";
    let csrf = "";
    const decisions: Array<{
      capability: string | null;
      body: Record<string, unknown>;
      response: Record<string, unknown>;
    }> = [];
    configure({
      getElementError: (message) => new Error(message ?? "QA element missing"),
    });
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
      const headers = new Headers(init.headers);
      headers.set("Origin", "http://localhost:5173");
      if (cookie) headers.set("Cookie", cookie);
      const response = await nativeFetch(url, { ...init, headers });
      for (const value of response.headers.getSetCookie()) {
        if (value.startsWith("DB_SESSION=")) cookie = value.split(";")[0];
      }
      if (url.pathname.endsWith("/transfer-risk-assessment")) {
        decisions.push({
          capability: headers.get("X-Advisory-Capability"),
          body: JSON.parse(String(init.body)),
          response: await response.clone().json(),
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
        signal: AbortSignal.timeout(15000),
      });
      if (!result.ok)
        throw new Error(`QA ${path} returned HTTP ${result.status}`);
      return result.json();
    };
    try {
      const challenge = await post("/auth/login", {
        username: "qa-history-sender",
        password,
      });
      let otp: string | undefined;
      for (let attempt = 0; attempt < 16 && !otp; attempt++) {
        const sms = await nativeFetch(
          "http://127.0.0.1:18084/messages?destination=0900000014",
          {
            headers: { "X-QA-SMS-Token": token },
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
      const auth = await (await network(base + "/auth/session")).json();
      if (auth.user.userId !== "9000000000000014")
        throw new Error("Unexpected QA identity");
      csrf = auth.session.csrfToken;
      const accounts = await (await network(base + "/accounts")).json();
      const source = accounts.items.find(
        (item: { accountNumberLast4: string }) =>
          item.accountNumberLast4 === "0016",
      );
      if (!source) throw new Error("Missing QA source");
      const client = createApiClient({ baseUrl: base, fetch: network });
      const draft = {
        sourceAccountId: source.accountId,
        destination: { accountNumber: "000000000018" },
        amount: "1000000.00",
        currency: "VND" as const,
        purposeCategory: "UNKNOWN" as const,
        description: "QA panel verification",
        advisoryDraftId: "qa-live-panel-" + randomUUID(),
      };
      const view = render(
        <PreTransferAdvisoryPanel
          client={client}
          csrfToken={csrf}
          draft={draft}
        />,
      );
      expect(
        await screen.findByText(
          /đối chiếu số tiền trong đợt chuyển này/i,
          {},
          { timeout: 8000 },
        ),
      ).toBeTruthy();
      expect(screen.queryByRole("radio")).toBeNull();
      expect(decisions).toHaveLength(1);
      expect(decisions[0].capability).toBe("scenarios-v2");
      expect(decisions[0].body.includeClassifier).toBe(true);
      expect(decisions[0].body).not.toHaveProperty("description");
      expect(decisions[0].response).toMatchObject({
        status: "WARNING",
        caseCode: "C4",
        questionCode: null,
      });
      view.rerender(
        <PreTransferAdvisoryPanel
          client={client}
          csrfToken={csrf}
          draft={{ ...draft, amount: "999999.00" }}
        />,
      );
      expect(
        await screen.findByText(
          /chưa ghi nhận dấu hiệu cần cảnh báo/i,
          {},
          { timeout: 8000 },
        ),
      ).toBeTruthy();
      expect(decisions).toHaveLength(2);
      expect(decisions[1].response).toMatchObject({
        status: "NO_WARNING",
        caseCode: null,
        reviewRecommended: false,
      });
      console.info(
        "QA live panel: two real scenarios-v2 assessments, C4 and paired negative; no transfer submitted",
      );
    } finally {
      cleanup();
      if (csrf) await post("/auth/logout", {}).catch(() => undefined);
      cookie = "";
    }
  },
  40000,
);
