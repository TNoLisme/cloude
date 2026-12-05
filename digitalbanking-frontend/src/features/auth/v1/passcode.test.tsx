// @vitest-environment jsdom
import "../../../test/setup-dom";
import { StrictMode } from "react";
import { afterEach, expect, it, vi } from "vitest";
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { ConfigProvider } from "antd";
import { createV1Session } from "../../../shared/auth/session";
import { authFixture } from "../../../mocks/fixtures";
import { PasscodeLogin } from "./PasscodeLogin";
import { PasscodeSettings } from "./PasscodeSettings";
import { passcodeApi } from "./passcode-api";
import { createApiClient } from "../../../shared/api/client";
const ref = "11111111-2222-4333-8444-555555555555";
const device = {
  deviceRef: ref,
  deviceName: "QA Browser",
  expiresAt: "2099-01-01T00:05:00Z",
  lastUsedAt: null,
  current: true,
};
const challenge = {
  challengeId: ref,
  purpose: "SENSITIVE_ACTION",
  methods: ["OTP"],
  maxAttempts: 5,
  remainingAttempts: 5,
  expiresAt: device.expiresAt,
};
const context = {
  available: true,
  registered: true,
  device: {
    deviceRef: ref,
    deviceName: device.deviceName,
    deviceFingerprint: "passcode:" + ref,
    expiresAt: device.expiresAt,
  },
};
const sessions: ReturnType<typeof createV1Session>[] = [];
afterEach(() => {
  cleanup();
  for (const s of sessions.splice(0)) s.dispose();
  localStorage.clear();
  sessionStorage.clear();
});
function session(fetcher: typeof fetch) {
  const value = createV1Session({
    baseUrl: "/api/v1",
    fetch: fetcher,
    onSessionCleared: vi.fn(),
  });
  sessions.push(value);
  return value;
}
function wrap(node: React.ReactNode) {
  return render(
    <ConfigProvider theme={{ token: { motion: false } }}>
      <MemoryRouter>{node}</MemoryRouter>
    </ConfigProvider>,
  );
}

it("logs in with a registered device context and preserves leading zeros without storing a credential", async () => {
  localStorage.clear();
  sessionStorage.clear();
  const fetcher = vi
    .fn<typeof fetch>()
    .mockImplementation(async (url) =>
      String(url).endsWith("/device")
        ? Response.json(context)
        : Response.json(authFixture()),
    );
  const controller = session(fetcher);
  wrap(<PasscodeLogin session={controller} />);
  fireEvent.click(
    await screen.findByRole("button", { name: "Đăng nhập bằng passcode" }),
  );
  fireEvent.change(screen.getByLabelText("Tên đăng nhập", { exact: true }), {
    target: { value: "FIXTURE-CUSTOMER" },
  });
  fireEvent.change(screen.getByLabelText("Passcode", { exact: true }), {
    target: { value: "001234" },
  });
  fireEvent.click(screen.getByRole("button", { name: "Đăng nhập" }));
  await waitFor(() =>
    expect(controller.getSnapshot().phase).toBe("authenticated"),
  );
  const post = fetcher.mock.calls.find(([url]) =>
    String(url).endsWith("/auth/passcode"),
  );
  expect(post).toBeTruthy();
  expect(JSON.parse(String(post?.[1]?.body))).toEqual({
    username: "fixture-customer",
    passcode: "001234",
    deviceRef: ref,
    deviceFingerprint: "passcode:" + ref,
  });
  expect(post?.[1]?.credentials).toBe("include");
  expect(
    (screen.getByLabelText("Passcode", { exact: true }) as HTMLInputElement)
      .value,
  ).toBe("");
  expect(localStorage.length).toBe(0);
  expect(sessionStorage.length).toBe(0);
});
it("explains invalid passcode input, focuses the field and does not send credentials", async () => {
  const fetcher = vi
    .fn<typeof fetch>()
    .mockImplementation(async () => Response.json(context));
  wrap(<PasscodeLogin session={session(fetcher)} />);
  fireEvent.click(
    await screen.findByRole("button", { name: "Đăng nhập bằng passcode" }),
  );
  expect(document.activeElement?.textContent).toBe("Đăng nhập bằng passcode");
  fireEvent.click(screen.getByRole("button", { name: "Đăng nhập" }));
  expect(document.activeElement?.id).toBe("passcode-username");
  fireEvent.change(screen.getByLabelText("Tên đăng nhập"), {
    target: { value: "fixture-customer" },
  });
  fireEvent.change(screen.getByLabelText("Passcode"), {
    target: { value: "12345" },
  });
  fireEvent.click(screen.getByRole("button", { name: "Đăng nhập" }));
  expect(document.activeElement?.id).toBe("passcode-login-code");
  expect(screen.getByLabelText("Passcode").getAttribute("aria-invalid")).toBe(
    "true",
  );
  expect(screen.getByText("Passcode cần gồm 6–8 chữ số.")).toBeTruthy();
  expect(fetcher).toHaveBeenCalledTimes(1);
  fireEvent.change(screen.getByLabelText("Passcode"), {
    target: { value: "001234" },
  });
  expect(screen.getByLabelText("Passcode").getAttribute("aria-invalid")).toBe(
    "false",
  );
});

it("does not offer passcode on an unregistered browser", async () => {
  const fetcher = vi
    .fn<typeof fetch>()
    .mockResolvedValue(
      Response.json({ available: true, registered: false, device: null }),
    );
  wrap(<PasscodeLogin session={session(fetcher)} />);
  await waitFor(() => expect(fetcher).toHaveBeenCalledTimes(1));
  expect(
    screen.queryByRole("button", { name: "Đăng nhập bằng passcode" }),
  ).toBeNull();
});
it("enrolls through a fresh OTP, validates confirmation, sends CSRF and clears secret fields", async () => {
  let registered = false;
  const fetcher = vi.fn<typeof fetch>().mockImplementation(async (url) => {
    const path = String(url);
    if (path.endsWith("/auth/session")) return Response.json(authFixture());
    if (path.endsWith("/devices"))
      return Response.json({
        items: registered ? [device] : [],
        canManage: true,
      });
    if (path.endsWith("/operations"))
      return Response.json({ challenge }, { status: 202 });
    if (path.endsWith("/complete")) {
      registered = true;
      return Response.json({ status: "REGISTERED", device });
    }
    throw new Error("Unexpected request");
  });
  const controller = session(fetcher);
  await controller.bootstrap();
  wrap(
    <StrictMode>
      <PasscodeSettings
        session={controller}
        back="/customer"
        reauth={vi.fn()}
      />
    </StrictMode>,
  );
  await screen.findByText("Chưa có thiết bị đăng ký passcode.");
  fireEvent.change(screen.getByLabelText("Tên thiết bị"), {
    target: { value: "QA Browser" },
  });
  fireEvent.click(screen.getByRole("button", { name: "Đăng ký thiết bị này" }));
  const otp = await screen.findByLabelText("Mã OTP");
  expect(document.activeElement?.textContent).toBe("Xác nhận passcode");
  fireEvent.change(otp, { target: { value: "654321" } });
  fireEvent.change(screen.getByLabelText("Passcode mới"), {
    target: { value: "001234" },
  });
  fireEvent.change(screen.getByLabelText("Nhập lại passcode"), {
    target: { value: "111111" },
  });
  expect(
    (
      screen.getByRole("button", {
        name: "Xác nhận",
      }) as HTMLButtonElement
    ).disabled,
  ).toBe(true);
  expect(
    screen.getByLabelText("Nhập lại passcode").getAttribute("aria-invalid"),
  ).toBe("true");
  expect(
    screen.getByLabelText("Nhập lại passcode").getAttribute("aria-describedby"),
  ).toBe("passcode-settings-confirm-feedback");
  fireEvent.change(screen.getByLabelText("Nhập lại passcode"), {
    target: { value: "001234" },
  });
  fireEvent.click(screen.getByRole("button", { name: "Xác nhận" }));
  await screen.findByText("Đã đăng ký passcode trên thiết bị này.");
  await waitFor(() =>
    expect(document.activeElement?.id).toBe("passcode-register"),
  );
  expect(screen.queryByLabelText("Passcode mới")).toBeNull();
  const post = fetcher.mock.calls.find(([url]) =>
    String(url).endsWith("/complete"),
  );
  expect(JSON.parse(String(post?.[1]?.body))).toEqual({
    otp: "654321",
    passcode: "001234",
  });
  expect(new Headers(post?.[1]?.headers).get("X-CSRF-Token")).toBe(
    authFixture().session.csrfToken,
  );
  expect(screen.getByText("QA Browser · Thiết bị này")).toBeTruthy();
});
it("requires a password/OTP session before lifecycle actions", async () => {
  const fetcher = vi
    .fn<typeof fetch>()
    .mockImplementation(async (url) =>
      String(url).endsWith("/auth/session")
        ? Response.json(authFixture())
        : Response.json({ items: [device], canManage: false }),
    );
  const controller = session(fetcher);
  await controller.bootstrap();
  const reauth = vi.fn();
  wrap(
    <PasscodeSettings session={controller} back="/customer" reauth={reauth} />,
  );
  await screen.findByText("QA Browser · Thiết bị này");
  expect(
    (
      screen.getByRole("button", {
        name: "Đăng ký thiết bị này",
      }) as HTMLButtonElement
    ).disabled,
  ).toBe(true);
  fireEvent.click(
    screen.getByRole("button", { name: "Đăng nhập lại bằng mật khẩu" }),
  );
  expect(reauth).toHaveBeenCalledTimes(1);
  expect(
    fetcher.mock.calls.some(([url]) => String(url).endsWith("/operations")),
  ).toBe(false);
});
it("rejects device JSON with unexpected credential fields", async () => {
  const client = createApiClient({
    baseUrl: "/api/v1",
    fetch: vi
      .fn<typeof fetch>()
      .mockResolvedValue(Response.json({ ...context, rawProof: "unexpected" })),
  });
  try {
    await expect(
      passcodeApi(client).context(new AbortController().signal),
    ).rejects.toMatchObject({ code: "INVALID_RESPONSE" });
  } finally {
    client.dispose();
  }
});
