// @vitest-environment jsdom
import "../../../test/setup-dom";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import type { ApiClient } from "../../../shared/api/client";
import type { AuthResponse } from "../../../shared/auth/contracts";
import { NationalIdPanel } from "./NationalIdPanel";

beforeEach(() => {
  const compute = window.getComputedStyle.bind(window);
  vi.spyOn(window, "getComputedStyle").mockImplementation((element) =>
    compute(element),
  );
});
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});
const auth: AuthResponse = {
  user: {
    userId: "1",
    customerId: "2",
    userType: "CUSTOMER",
    displayName: "Synthetic Customer",
    roles: ["CUSTOMER"],
    privileges: [],
  },
  session: {
    csrfToken: "synthetic-csrf",
    idleExpiresAt: "2026-12-05T12:00:00Z",
    absoluteExpiresAt: "2026-12-05T13:00:00Z",
    deviceTrusted: false,
  },
  correlationId: "synthetic",
};
const receipt = (masked: string | null) => ({
  status: 200,
  data: { nationalIdMasked: masked },
});
function props(request: ReturnType<typeof vi.fn>, principal = auth) {
  return { client: { request } as unknown as ApiClient, auth: principal };
}

it("clears the input before sending and only keeps a strictly masked response", async () => {
  let finish: (value: ReturnType<typeof receipt>) => void = () => {};
  const sent = new Promise<ReturnType<typeof receipt>>((resolve) => {
    finish = resolve;
  });
  const store = vi.spyOn(Storage.prototype, "setItem");
  const request = vi.fn(async (_path, options) =>
    options.method === "POST" ? await sent : receipt(null),
  );
  render(<NationalIdPanel {...props(request)} />);
  fireEvent.click(screen.getByRole("button", { name: "CCCD của tôi" }));
  await screen.findByText("CCCD đã lưu: Chưa có thông tin");
  const input = screen.getByLabelText(
    "CCCD mới (12 chữ số)",
  ) as HTMLInputElement;
  fireEvent.change(input, { target: { value: "777012345678" } });
  fireEvent.click(screen.getByRole("button", { name: "Lưu CCCD" }));
  expect(input.value).toBe("");
  expect(request).toHaveBeenLastCalledWith(
    "/customers/me/national-id",
    expect.objectContaining({
      method: "POST",
      csrfToken: auth.session.csrfToken,
      body: { nationalId: "777012345678" },
    }),
  );
  await act(async () => finish(receipt("********5678")));
  await screen.findByText("Đã cập nhật thông tin đã che.");
  await waitFor(() => expect(document.activeElement).toBe(input));
  expect(screen.getByText("CCCD đã lưu: ********5678")).toBeTruthy();
  expect(document.body.textContent).not.toContain("777012345678");
  expect(store.mock.calls.flat().join(" ")).not.toContain("777012345678");
});

it("does not retry a lost response or retain the secret, and permits masked reload", async () => {
  let reads = 0;
  const request = vi.fn(async (_path, options) => {
    if (options.method === "POST")
      throw new Error("synthetic transport failure");
    return receipt(++reads === 1 ? null : "********5678");
  });
  render(<NationalIdPanel {...props(request)} />);
  fireEvent.click(screen.getByRole("button", { name: "CCCD của tôi" }));
  await screen.findByText("CCCD đã lưu: Chưa có thông tin");
  const input = screen.getByLabelText(
    "CCCD mới (12 chữ số)",
  ) as HTMLInputElement;
  fireEvent.change(input, { target: { value: "777012345678" } });
  fireEvent.click(screen.getByRole("button", { name: "Lưu CCCD" }));
  await screen.findByText(
    "Chưa xác nhận được kết quả. Tải lại thông tin để kiểm tra.",
  );
  expect(input.value).toBe("");
  expect(request).toHaveBeenCalledTimes(2);
  fireEvent.click(screen.getByRole("button", { name: "Tải lại thông tin" }));
  await screen.findByText("CCCD đã lưu: ********5678");
  expect(request).toHaveBeenCalledTimes(3);
});

it("aborts and discards another owner's dialog and late response after a session change", async () => {
  let finish: (value: ReturnType<typeof receipt>) => void = () => {};
  const pending = new Promise<ReturnType<typeof receipt>>((resolve) => {
    finish = resolve;
  });
  let signal: AbortSignal | undefined;
  const request = vi.fn(async (_path, options) => {
    signal = options.signal;
    return await pending;
  });
  const mounted = render(<NationalIdPanel {...props(request)} />);
  fireEvent.click(screen.getByRole("button", { name: "CCCD của tôi" }));
  await waitFor(() => expect(request).toHaveBeenCalledTimes(1));
  mounted.rerender(
    <NationalIdPanel
      {...props(request, {
        ...auth,
        user: { ...auth.user, userId: "3", customerId: "4" },
      })}
    />,
  );
  expect(signal?.aborted).toBe(true);
  await act(async () => finish(receipt("********5678")));
  expect(screen.queryByRole("dialog")).toBeNull();
  expect(document.body.textContent).not.toContain("5678");
});
