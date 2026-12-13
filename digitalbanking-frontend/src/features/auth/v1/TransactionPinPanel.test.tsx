// @vitest-environment jsdom
import "../../../test/setup-dom";
import { afterEach, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { createApiClient } from "../../../shared/api/client";
import { TransactionPinPanel } from "./TransactionPinPanel";

afterEach(cleanup);

const status = {
  enabled: true,
  configured: true,
  locked: false,
  lockedUntil: null,
  remainingAttempts: 5,
  maxAttempts: 5,
};

function setup(configured = true) {
  const fetcher = vi.fn<typeof fetch>(async (_url, init) =>
    Response.json({
      ...status,
      configured: init?.method === "POST" || configured,
    }),
  );
  const client = createApiClient({ baseUrl: "/api/v1", fetch: fetcher });
  render(<TransactionPinPanel client={client} csrfToken="fixture" />);
  return fetcher;
}

function enter(label: string, value: string) {
  fireEvent.change(screen.getByLabelText(label, { exact: true }), {
    target: { value },
  });
}

it("sets up the PIN with the login password and removes secret inputs after saving", async () => {
  const fetcher = setup(false);
  const open = await screen.findByRole("button", {
    name: "Thiết lập mã PIN giao dịch",
  });
  fireEvent.click(open);
  enter("Mật khẩu đăng nhập", "fixture-password");
  enter("Mã PIN mới", "123456");
  enter("Xác nhận mã PIN mới", "123456");
  fireEvent.click(screen.getByRole("button", { name: "Lưu mã PIN" }));
  await screen.findByText("Đã thiết lập");
  expect(fetcher.mock.calls[1][0]).toBe("/api/v1/auth/transaction-pin");
  expect(JSON.parse(String(fetcher.mock.calls[1][1]?.body))).toEqual({
    currentPassword: "fixture-password",
    newPin: "123456",
  });
  expect(screen.queryByLabelText("Mật khẩu đăng nhập")).toBeNull();
});

it("clears credentials when switching methods or closing and sends only the selected credential", async () => {
  const fetcher = setup();
  const open = await screen.findByRole("button", {
    name: "Đổi mã PIN giao dịch",
  });
  fireEvent.click(open);
  enter("Mã PIN hiện tại", "123456");
  enter("Mã PIN mới", "654321");
  enter("Xác thực bằng", "password");
  expect((screen.getByLabelText("Mã PIN mới") as HTMLInputElement).value).toBe(
    "",
  );
  enter("Mật khẩu đăng nhập", "fixture-password");
  fireEvent.click(screen.getByRole("button", { name: "Quay lại" }));
  fireEvent.click(
    await screen.findByRole("button", { name: "Đổi mã PIN giao dịch" }),
  );
  expect(
    (screen.getByLabelText("Mã PIN hiện tại") as HTMLInputElement).value,
  ).toBe("");
  enter("Mã PIN hiện tại", "123456");
  enter("Mã PIN mới", "654321");
  enter("Xác nhận mã PIN mới", "654321");
  fireEvent.click(screen.getByRole("button", { name: "Lưu mã PIN" }));
  await screen.findByRole("button", { name: "Đổi mã PIN giao dịch" });
  const submission = fetcher.mock.calls.find(
    ([, init]) => init?.method === "POST",
  );
  expect(JSON.parse(String(submission?.[1]?.body))).toEqual({
    currentPin: "123456",
    newPin: "654321",
  });
});
