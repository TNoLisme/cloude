// @vitest-environment jsdom
import "../../../test/setup-dom";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { expect, it, vi } from "vitest";
import {
  cleanup,
  configure,
  fireEvent,
  render,
  screen,
} from "@testing-library/react";
import { ConfigProvider } from "antd";
import { QueryClientProvider } from "@tanstack/react-query";
import { queryClient } from "../../../app/query";
import { AuthApiApp } from "./AuthApiApp";

const origin = "http://127.0.0.1:5184";
const mailbox = "http://127.0.0.1:28181/messages?destination=0900000011";

it.runIf(process.env.RUN_LOCAL_ADVISORY_QA === "1")(
  "renders the real transfer warning after login and OTP through the disposable Vite QA proxy",
  async () => {
    const secrets = readFileSync(
      resolve(
        process.cwd(),
        "../digitalbanking-backend/build/advisory-llm/local-qa/runtime.env",
      ),
      "utf8",
    );
    const password = /^APP_QA_PASSWORD=([a-f0-9]{32})\r?$/m.exec(secrets)?.[1];
    const mailboxToken = /^QA_SMS_TOKEN=([a-f0-9]{32})\r?$/m.exec(secrets)?.[1];
    if (!password || !mailboxToken)
      throw new Error("Disposable QA fixture is unavailable");

    // jsdom has no fetch cookie jar. Preserve only the real server's session cookie and use real HTTP responses.
    const networkFetch = globalThis.fetch;
    let sessionCookie = "";
    const routes: Array<[string, number]> = [];
    vi.stubGlobal("fetch", async (input: string | URL, init: RequestInit) => {
      const url = new URL(String(input), origin);
      if (url.origin !== origin || !url.pathname.startsWith("/api/v1/")) {
        throw new Error("Unexpected non-QA API target");
      }
      const headers = new Headers(init.headers);
      headers.set("Origin", origin);
      if (sessionCookie) headers.set("Cookie", sessionCookie);
      const response = await networkFetch(url, { ...init, headers });
      for (const cookie of response.headers.getSetCookie()) {
        if (cookie.startsWith("DB_SESSION="))
          sessionCookie = cookie.split(";")[0];
      }
      routes.push([url.pathname, response.status]);
      return response;
    });
    // Avoid putting HTML form values in test diagnostics.
    configure({
      getElementError: (message) =>
        new Error(message ?? "QA element not found"),
    });
    window.history.replaceState(null, "", "/customer/transfers/new");
    try {
      render(
        <ConfigProvider theme={{ token: { motion: false } }}>
          <QueryClientProvider client={queryClient}>
            <AuthApiApp />
          </QueryClientProvider>
        </ConfigProvider>,
      );
      fireEvent.change(await screen.findByLabelText("Tên đăng nhập"), {
        target: { value: "qa-sender" },
      });
      fireEvent.change(screen.getByLabelText("Mật khẩu"), {
        target: { value: password },
      });
      fireEvent.click(screen.getByRole("button", { name: "Đăng nhập" }));
      const otpInput = await screen.findByLabelText(
        "Mã OTP",
        {},
        { timeout: 5000 },
      );
      const sms = await networkFetch(mailbox, {
        headers: { "X-QA-SMS-Token": mailboxToken },
        signal: AbortSignal.timeout(3000),
      });
      expect(sms.status).toBe(200);
      const messages: { type: string; otp?: string }[] = await sms.json();
      const otp = messages.find((message) => message.type === "OTP")?.otp;
      if (!otp || !/^[0-9]{6}$/.test(otp))
        throw new Error("Missing disposable QA OTP");
      fireEvent.change(otpInput, { target: { value: otp } });
      fireEvent.click(screen.getByRole("button", { name: "Xác minh OTP" }));
      fireEvent.click(
        await screen.findByRole(
          "button",
          { name: "Chuyển tiền" },
          { timeout: 8000 },
        ),
      );

      fireEvent.mouseDown(
        await screen.findByRole(
          "combobox",
          { name: "Tài khoản nguồn" },
          { timeout: 8000 },
        ),
      );
      fireEvent.click(await screen.findByText(/0011 ·/));
      fireEvent.change(screen.getByLabelText("Số tài khoản người nhận"), {
        target: { value: "000000000014" },
      });
      fireEvent.click(
        screen.getByRole("button", { name: "Xác minh người nhận" }),
      );
      await screen.findByText("qa-receiver");
      fireEvent.mouseDown(
        screen.getByRole("combobox", {
          name: "Mục đích chuyển tiền (tùy chọn)",
        }),
      );
      fireEvent.click(await screen.findByText("Thanh toán hóa đơn"));
      fireEvent.change(screen.getByLabelText("Số tiền (VND)"), {
        target: { value: "350000.00" },
      });
      fireEvent.click(
        screen.getByRole("button", { name: "Xem lại giao dịch" }),
      );
      expect(await screen.findByText(/tự xưng là ngân hàng/i)).toBeTruthy();
      expect(routes).toContainEqual(["/api/v1/transfer-risk-assessment", 200]);
      fireEvent.click(screen.getByRole("button", { name: "Sửa thông tin" }));
      fireEvent.change(screen.getByLabelText("Số tiền (VND)"), {
        target: { value: "150000.00" },
      });
      fireEvent.click(
        screen.getByRole("button", { name: "Xem lại giao dịch" }),
      );
      expect(
        await screen.findByText(/không có cảnh báo theo quy tắc hiện tại/i),
      ).toBeTruthy();
      expect(screen.queryByText(/tự xưng là ngân hàng/i)).toBeNull();
      expect(routes.some(([path]) => path === "/api/v1/transfers")).toBe(false);
    } finally {
      cleanup();
      queryClient.clear();
      vi.unstubAllGlobals();
      window.history.replaceState(null, "", "/");
    }
  },
  25_000,
);
