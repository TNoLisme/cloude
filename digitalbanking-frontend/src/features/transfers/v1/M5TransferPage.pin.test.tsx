// @vitest-environment jsdom
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import {
  act,
  cleanup,
  fireEvent,
  screen,
  waitFor,
} from "@testing-library/react";
import { openTransferReview } from "./M5TransferPage.test-fixture";

const status = {
  enabled: true,
  configured: true,
  locked: false,
  lockedUntil: null,
  remainingAttempts: 5,
  maxAttempts: 5,
};
const pinToken = "a".repeat(43);
const expiresAt = () => new Date(Date.now() + 300_000).toISOString();
const challengeId = "11111111-2222-4333-8444-555555555555";

function problem(code: string, status: number, extra = {}) {
  return Response.json(
    {
      type: "https://fixture.invalid/problem",
      title: code,
      status,
      detail: "fixture",
      instance: "/api/v1/transfers",
      code,
      correlationId: "fixture",
      timestamp: new Date().toISOString(),
      retryable: false,
      ...extra,
    },
    { status },
  );
}

beforeEach(() => {
  vi.stubEnv("VITE_ADVISORY_SCENARIOS", "false");
  Object.defineProperty(navigator, "locks", {
    configurable: true,
    value: {
      request: async (
        _name: string,
        _options: unknown,
        operation: (lock: object) => unknown,
      ) => operation({}),
    },
  });
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
  localStorage.clear();
  Reflect.deleteProperty(navigator, "locks");
  vi.unstubAllEnvs();
});

const click = (name: string) =>
  fireEvent.click(screen.getByRole("button", { name }));
const enter = (label: string, value: string) =>
  fireEvent.change(screen.getByLabelText(label, { exact: true }), {
    target: { value },
  });
const submitPin = (value: string) => {
  enter("Mã PIN giao dịch", value);
  fireEvent.submit(
    screen.getByLabelText("Mã PIN giao dịch", { exact: true }).closest("form")!,
  );
};

it("shows six masked PIN slots and waits for explicit confirmation", async () => {
  const fetcher = vi.fn<typeof fetch>(async () => Response.json(status));
  await openTransferReview(fetcher);
  click("Xác nhận chuyển tiền");
  const field = (await screen.findByLabelText(
    "Mã PIN giao dịch",
  )) as HTMLInputElement;
  const slots = field.nextElementSibling!;
  const confirm = screen.getByRole("button", {
    name: "Xác nhận PIN",
  }) as HTMLButtonElement;
  expect(field.type).toBe("password");
  expect(field.inputMode).toBe("numeric");
  expect(field.autocomplete).toBe("off");
  expect(field.maxLength).toBe(6);
  expect(slots.getAttribute("aria-hidden")).toBe("true");
  expect(slots.children).toHaveLength(6);
  enter("Mã PIN giao dịch", "01");
  expect(slots.textContent).toBe("••");
  expect(confirm.disabled).toBe(true);
  enter("Mã PIN giao dịch", "01a");
  expect(field.value).toBe("01");
  enter("Mã PIN giao dịch", "012345");
  expect(field.value).toBe("012345");
  expect(slots.textContent).toBe("••••••");
  expect(confirm.disabled).toBe(false);
  expect(fetcher).toHaveBeenCalledTimes(1);
});

it("reads PIN status only on confirmation and binds both OTP transfer attempts to the verified PIN intent", async () => {
  const creates: { key: string | null; proof: string | null; body: unknown }[] =
    [];
  let verifyBody: Record<string, unknown>;
  const fetcher = vi.fn<typeof fetch>(async (url, init) => {
    const path = String(url);
    if (path.endsWith("/auth/transaction-pin")) return Response.json(status);
    if (path.endsWith("/transaction-pin/verify")) {
      verifyBody = JSON.parse(String(init?.body));
      return Response.json({ pinToken, expiresAt: expiresAt() });
    }
    if (path.endsWith("/step-up/verify"))
      return Response.json({
        status: "VERIFIED",
        challengeId,
        purpose: "TRANSFER_STEP_UP",
        expiresAt: expiresAt(),
        verifiedAt: new Date().toISOString(),
        correlationId: "fixture",
      });
    if (path.endsWith("/transfers")) {
      const headers = new Headers(init?.headers);
      creates.push({
        key: headers.get("Idempotency-Key"),
        proof: headers.get("X-Transaction-Pin-Token"),
        body: JSON.parse(String(init?.body)),
      });
      if (creates.length > 1) return problem("LIMIT_EXCEEDED", 422);
      return problem("STEP_UP_REQUIRED", 428, {
        challenge: {
          challengeId,
          purpose: "TRANSFER_STEP_UP",
          methods: ["OTP"],
          expiresAt: expiresAt(),
          remainingAttempts: 5,
          maxAttempts: 5,
          channel: "SMS",
        },
      });
    }
    throw new Error("Unexpected route");
  });
  await openTransferReview(fetcher);
  expect(fetcher).not.toHaveBeenCalled();
  click("Xác nhận chuyển tiền");
  await screen.findByRole("heading", { name: "Xác thực mã PIN giao dịch" });
  submitPin("123456");
  await screen.findByRole("heading", { name: "Xác thực chuyển tiền" });
  expect(screen.queryByLabelText("Mã PIN giao dịch")).toBeNull();
  const otp = screen.getByLabelText("Mã OTP") as HTMLInputElement;
  expect(otp.autocomplete).toBe("one-time-code");
  enter("Mã OTP", "01234567");
  expect(otp.nextElementSibling?.textContent).toBe("01234567");
  enter("Mã OTP", "654321");
  click("Xác minh OTP");
  await waitFor(() => expect(creates).toHaveLength(2));
  expect(verifyBody!).toMatchObject({
    pin: "123456",
    idempotencyKey: creates[0].key,
    sourceAccountId: "3001",
    destination: { accountId: "3002" },
    amount: "6000.00",
    currency: "VND",
  });
  expect(creates[0].proof).toBe(pinToken);
  expect(creates[1]).toEqual(creates[0]);
  expect(JSON.stringify(localStorage)).not.toContain(pinToken);
  expect(JSON.stringify(sessionStorage)).not.toContain(pinToken);
});

it("sets up a PIN with the login password, shows the attempt count and locks the input on server lockout", async () => {
  const fetcher = vi.fn<typeof fetch>(async (url, init) => {
    if (String(url).endsWith("/verify")) {
      if (JSON.parse(String(init?.body)).pin === "000000")
        return problem("AUTH_INVALID_CREDENTIALS", 401, {
          remainingAttempts: 1,
        });
      return problem("AUTH_CHALLENGE_LOCKED", 423, {
        lockedUntil: expiresAt(),
        remainingAttempts: 0,
      });
    }
    if (init?.method === "POST") {
      expect(JSON.parse(String(init.body))).toEqual({
        newPin: "123456",
        currentPassword: "demo-password-123",
      });
      return Response.json(status);
    }
    return Response.json({ ...status, configured: false });
  });
  await openTransferReview(fetcher);
  click("Xác nhận chuyển tiền");
  await screen.findByRole("heading", { name: "Thiết lập mã PIN giao dịch" });
  enter("Mật khẩu đăng nhập", "demo-password-123");
  enter("Mã PIN mới", "123456");
  enter("Xác nhận mã PIN mới", "123456");
  fireEvent.submit(screen.getByLabelText("Mã PIN mới").closest("form")!);
  await screen.findByRole("heading", { name: "Xác thực mã PIN giao dịch" });
  expect(screen.queryByLabelText("Mật khẩu đăng nhập")).toBeNull();
  submitPin("000000");
  await screen.findByText("Số lần thử còn lại: 1.");
  expect(
    (screen.getByLabelText("Mã PIN giao dịch") as HTMLInputElement).value,
  ).toBe("");
  submitPin("000001");
  await screen.findByText(/Đang tạm khóa đến/);
  expect(
    (screen.getByLabelText("Mã PIN giao dịch") as HTMLInputElement).disabled,
  ).toBe(true);
});

it("submits without a PIN header only when the server reports the feature disabled", async () => {
  const fetcher = vi.fn<typeof fetch>(async (url, init) => {
    if (String(url).endsWith("/auth/transaction-pin"))
      return Response.json({ ...status, enabled: false });
    expect(new Headers(init?.headers).has("X-Transaction-Pin-Token")).toBe(
      false,
    );
    return problem("LIMIT_EXCEEDED", 422);
  });
  await openTransferReview(fetcher);
  click("Xác nhận chuyển tiền");
  await waitFor(() => expect(fetcher).toHaveBeenCalledTimes(2));
  expect(fetcher.mock.calls[1][0]).toBe("/api/v1/transfers");
});

it("uses the server attempt count after a lock expires without leaving the PIN screen", async () => {
  vi.useFakeTimers({ toFake: ["setInterval", "clearInterval", "Date"] });
  const lockedUntil = new Date(Date.now() + 2_000).toISOString();
  const fetcher = vi.fn<typeof fetch>(async (url) =>
    String(url).endsWith("/verify")
      ? problem("AUTH_INVALID_CREDENTIALS", 401, { remainingAttempts: 4 })
      : Response.json({
          ...status,
          locked: true,
          lockedUntil,
          remainingAttempts: 0,
        }),
  );
  await openTransferReview(fetcher);
  click("Xác nhận chuyển tiền");
  const field = (await screen.findByLabelText(
    "Mã PIN giao dịch",
  )) as HTMLInputElement;
  expect(field.disabled).toBe(true);
  act(() => vi.advanceTimersByTime(2_000));
  expect(field.disabled).toBe(false);
  submitPin("000000");
  await screen.findByText("Mã PIN giao dịch không đúng.");
  expect(screen.getByText(/Số lần thử còn lại/).textContent).toBe(
    "Số lần thử còn lại: 4.",
  );
});

it.each(["seconds", "date"])(
  "respects PIN Retry-After (%s) for the button and form, then allows a manual retry",
  async (format) => {
    vi.useFakeTimers({
      toFake: ["setInterval", "clearInterval", "Date", "performance"],
    });
    vi.setSystemTime(new Date("2026-12-14T00:00:00Z"));
    let attempts = 0;
    const fetcher = vi.fn<typeof fetch>(async (url) => {
      if (String(url).endsWith("/auth/transaction-pin"))
        return Response.json(status);
      if (!String(url).endsWith("/transaction-pin/verify"))
        throw new Error("Unexpected route");
      if (++attempts > 1)
        return problem("AUTH_INVALID_CREDENTIALS", 401, {
          remainingAttempts: 4,
        });
      const response = problem("RATE_LIMITED", 429);
      response.headers.set(
        "Retry-After",
        format === "seconds"
          ? "60"
          : new Date(Date.now() + 60_000).toUTCString(),
      );
      return response;
    });
    await openTransferReview(fetcher);
    click("Xác nhận chuyển tiền");
    const field = (await screen.findByLabelText(
      "Mã PIN giao dịch",
    )) as HTMLInputElement;
    submitPin("000001");
    await screen.findByText("Vui lòng chờ trước khi thử lại.");
    expect(field.disabled).toBe(true);
    expect(field.value).toBe("");
    const button = screen.getByRole("button", {
      name: "Xác nhận PIN",
    }) as HTMLButtonElement;
    expect(button.disabled).toBe(true);
    act(() => vi.advanceTimersByTime(59_000));
    expect(screen.getByText("Có thể thử lại sau 1 giây.")).toBeTruthy();
    submitPin("000002");
    expect(attempts).toBe(1);
    act(() => vi.advanceTimersByTime(1_000));
    expect(field.disabled).toBe(false);
    expect(attempts).toBe(1);
    submitPin("000003");
    await screen.findByText("Số lần thử còn lại: 4.");
    expect(attempts).toBe(2);
  },
);
