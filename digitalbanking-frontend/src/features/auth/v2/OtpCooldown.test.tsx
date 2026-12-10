// @vitest-environment jsdom
import "../../../test/setup-dom";
import { useSyncExternalStore } from "react";
import {
  afterAll,
  afterEach,
  beforeAll,
  describe,
  expect,
  it,
  vi,
} from "vitest";
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { ConfigProvider } from "antd";
import { http, HttpResponse } from "msw";
import { setupServer } from "msw/node";
import { createV1Session, createV2Session } from "../../../shared/auth/session";
import { v2AuthFixture } from "../../../mocks/v2-auth";
import { V2ChallengeForm, type V2Session } from "./AuthScreens";

const server = setupServer();
const sessions: V2Session[] = [];
beforeAll(() => server.listen({ onUnhandledRequest: "error" }));
afterAll(() => server.close());
afterEach(() => {
  cleanup();
  sessions.splice(0).forEach((session) => session.dispose());
  server.resetHandlers();
  if (vi.isMockFunction(Date.now)) vi.mocked(Date.now).mockRestore();
  vi.useRealTimers();
});

function Challenge({ session }: { session: V2Session }) {
  const state = useSyncExternalStore(session.subscribe, session.getSnapshot);
  return state.challenge ? (
    <V2ChallengeForm session={session} response={state.challenge} />
  ) : (
    <p>Đã xác minh</p>
  );
}
function problem(status: number, code: string, retryAfter?: string) {
  return HttpResponse.json(
    {
      type: "about:blank",
      title: "Synthetic OTP error",
      detail: "Synthetic test response",
      instance: "/auth/test",
      timestamp: new Date().toISOString(),
      retryable: status === 429,
      status,
      code,
      correlationId: "otp-cooldown-test",
    },
    {
      status,
      headers: {
        "Content-Type": "application/problem+json",
        ...(retryAfter ? { "Retry-After": retryAfter } : {}),
      },
    },
  );
}
async function mount(version: "v1" | "v2") {
  const base = `http://localhost/api/${version}`;
  const payload = {
    code: "AUTH_CHALLENGE_REQUIRED",
    message: "Synthetic OTP challenge",
    correlationId: "otp-cooldown-test",
    challenge: {
      challengeId: "11111111-1111-4111-8111-111111111111",
      purpose: version === "v1" ? "LOGIN_NEW_DEVICE" : "LOGIN_MFA",
      methods: ["OTP"],
      expiresAt: new Date(Date.now() + 300_000).toISOString(),
      maxAttempts: 5,
      remainingAttempts: 5,
    },
  };
  server.use(
    http.post(`${base}/auth/login`, () =>
      HttpResponse.json(payload, { status: 202 }),
    ),
  );
  const session = (version === "v1" ? createV1Session : createV2Session)({
    baseUrl: base,
    onSessionCleared: vi.fn(),
  });
  sessions.push(session);
  await session.login({
    username: "synthetic-user",
    password: "synthetic-password",
  });
  render(
    <ConfigProvider theme={{ token: { motion: false } }}>
      <Challenge session={session} />
    </ConfigProvider>,
  );
  return { base, payload, session };
}
function verify() {
  fireEvent.change(screen.getByLabelText("Mã OTP"), {
    target: { value: "123456" },
  });
  fireEvent.click(screen.getByRole("button", { name: "Xác minh OTP" }));
}
function isDisabled(name: string | RegExp) {
  return (screen.getByRole("button", { name }) as HTMLButtonElement).disabled;
}

describe.each(["v1", "v2"] as const)("login OTP cooldown %s", (version) => {
  it.each(["60", "300"])(
    "resend 429 Retry-After %s blocks resend while the current OTP can authenticate",
    async (retryAfter) => {
      const { base, session } = await mount(version);
      let resends = 0;
      let verifies = 0;
      server.use(
        http.post(`${base}/auth/challenges/:id/resend`, () => {
          resends++;
          return problem(429, "RATE_LIMITED", retryAfter);
        }),
        http.post(`${base}/auth/otp/verify`, () => {
          verifies++;
          return HttpResponse.json(v2AuthFixture());
        }),
      );
      fireEvent.click(screen.getByRole("button", { name: "Gửi lại mã OTP" }));
      await waitFor(() => expect(isDisabled(/Thử lại sau/)).toBe(true));
      expect(
        (screen.getByLabelText("Mã OTP") as HTMLInputElement).disabled,
      ).toBe(false);
      expect(isDisabled("Xác minh OTP")).toBe(false);
      fireEvent.click(screen.getByRole("button", { name: /Thử lại sau/ }));
      verify();
      await screen.findByText("Đã xác minh");
      expect(session.getSnapshot().phase).toBe("authenticated");
      expect(resends).toBe(1);
      expect(verifies).toBe(1);
    },
  );

  it("preserves a verify cooldown across successful resend and unlocks verify after Retry-After", async () => {
    const { base, payload } = await mount(version);
    let verifies = 0;
    server.use(
      http.post(`${base}/auth/otp/verify`, () => {
        verifies++;
        return verifies === 1
          ? problem(429, "RATE_LIMITED", "60")
          : HttpResponse.json(v2AuthFixture());
      }),
      http.post(`${base}/auth/challenges/:id/resend`, () =>
        HttpResponse.json(
          {
            ...payload,
            challenge: {
              ...payload.challenge,
              remainingAttempts: 4,
              expiresAt: new Date(Date.now() + 300_000).toISOString(),
            },
          },
          { status: 202 },
        ),
      ),
    );
    verify();
    await waitFor(() => expect(isDisabled("Xác minh OTP")).toBe(true));
    expect(isDisabled("Gửi lại mã OTP")).toBe(false);
    fireEvent.click(screen.getByRole("button", { name: "Gửi lại mã OTP" }));
    await screen.findByText(/Số lần thử còn lại.*4/);
    expect(isDisabled("Xác minh OTP")).toBe(true);
    expect(verifies).toBe(1);
    vi.spyOn(Date, "now").mockReturnValue(Date.now() + 61_000);
    await waitFor(() => expect(isDisabled("Xác minh OTP")).toBe(false), {
      timeout: 2000,
    });
    verify();
    await screen.findByText("Đã xác minh");
    expect(verifies).toBe(2);
  });

  it("keeps resend limited after an incorrect OTP and unlocks resend at its own deadline", async () => {
    const { base } = await mount(version);
    let resends = 0;
    server.use(
      http.post(`${base}/auth/challenges/:id/resend`, () => {
        resends++;
        return problem(429, "RATE_LIMITED", "60");
      }),
      http.post(`${base}/auth/otp/verify`, () =>
        problem(401, "AUTH_OTP_INVALID"),
      ),
    );
    fireEvent.click(screen.getByRole("button", { name: "Gửi lại mã OTP" }));
    await waitFor(() => expect(isDisabled(/Thử lại sau/)).toBe(true));
    await waitFor(() => expect(isDisabled("Xác minh OTP")).toBe(false));
    verify();
    await screen.findAllByText(
      "Mã OTP không đúng. Vui lòng kiểm tra và nhập lại.",
    );
    await waitFor(() => expect(isDisabled("Xác minh OTP")).toBe(false));
    expect(isDisabled(/Thử lại sau/)).toBe(true);
    expect((screen.getByLabelText("Mã OTP") as HTMLInputElement).value).toBe(
      "",
    );
    expect(screen.queryByText(/Số lần thử còn lại/)).toBeNull();
    vi.spyOn(Date, "now").mockReturnValue(Date.now() + 61_000);
    await waitFor(() => expect(isDisabled("Gửi lại mã OTP")).toBe(false), {
      timeout: 2000,
    });
    expect(resends).toBe(1);
  });

  it("does not allow verification after expiresAt even when resend was rate limited", async () => {
    const { base } = await mount(version);
    server.use(
      http.post(`${base}/auth/challenges/:id/resend`, () =>
        problem(429, "RATE_LIMITED", "60"),
      ),
    );
    fireEvent.click(screen.getByRole("button", { name: "Gửi lại mã OTP" }));
    await waitFor(() => expect(isDisabled(/Thử lại sau/)).toBe(true));
    vi.spyOn(Date, "now").mockReturnValue(Date.now() + 301_000);
    await screen.findByText(
      "Mã OTP đã hết hạn. Vui lòng đăng nhập lại.",
      {},
      { timeout: 2000 },
    );
    expect(isDisabled("Xác minh OTP")).toBe(true);
    expect(isDisabled("Gửi lại mã OTP")).toBe(true);
  });

  it.each([
    [410, "AUTH_OTP_EXPIRED"],
    [423, "AUTH_CHALLENGE_LOCKED"],
  ] as const)(
    "verify %s remains terminal even after a resend cooldown",
    async (status, code) => {
      const { base } = await mount(version);
      server.use(
        http.post(`${base}/auth/challenges/:id/resend`, () =>
          problem(429, "RATE_LIMITED", "60"),
        ),
        http.post(`${base}/auth/otp/verify`, () => problem(status, code)),
      );
      fireEvent.click(screen.getByRole("button", { name: "Gửi lại mã OTP" }));
      await screen.findByRole("button", { name: /Thử lại sau/ });
      await waitFor(() => expect(isDisabled("Xác minh OTP")).toBe(false));
      verify();
      await waitFor(() =>
        expect(screen.getByRole("status").textContent).toContain(
          "không còn dùng được",
        ),
      );
      vi.spyOn(Date, "now").mockReturnValue(Date.now() + 61_000);
      await screen.findByRole(
        "button",
        { name: "Gửi lại mã OTP" },
        { timeout: 2000 },
      );
      expect(isDisabled("Xác minh OTP")).toBe(true);
      expect(isDisabled("Gửi lại mã OTP")).toBe(true);
    },
  );
});
