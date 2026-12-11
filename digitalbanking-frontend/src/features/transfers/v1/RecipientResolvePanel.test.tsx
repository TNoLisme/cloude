// @vitest-environment jsdom
import "../../../test/setup-dom";
import { afterEach, expect, it, vi } from "vitest";
import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { createApiClient } from "../../../shared/api/client";
import { RecipientResolvePanel } from "./RecipientResolvePanel";
import { resolveRecipient } from "./recipient-api";

afterEach(cleanup);
const data = {
  recipientName: "Nguyễn Văn An Fixture",
  accountNumberMasked: "**** **** 3456",
  accountNumberLast4: "3456",
  correlationId: "fixture",
};
function response(
  body: unknown = data,
  status = 200,
  headers: Record<string, string> = {},
) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}
function problem(code: string, status: number) {
  return {
    type: "https://fixture.invalid/problem",
    title: "Fixture",
    status,
    detail: "Fixture",
    instance: "/api/v1/transfer-recipients/resolve",
    code,
    correlationId: "fixture",
    timestamp: "2026-11-28T00:00:00Z",
    retryable: code === "RATE_LIMITED",
  };
}
function setup(fetcher: typeof fetch) {
  const client = createApiClient({ baseUrl: "/api/v1", fetch: fetcher });
  render(<RecipientResolvePanel client={client} csrfToken="fixture-csrf" />);
  const input = screen.getByLabelText("Số tài khoản người nhận");
  fireEvent.change(input, { target: { value: "0000123456" } });
  fireEvent.click(screen.getByRole("button", { name: "Xác minh người nhận" }));
  return { input, client };
}
it("resolves exact input with cookie/CSRF and only permits recipient review; never sends a transfer", async () => {
  const fetcher = vi.fn<typeof fetch>().mockResolvedValue(response());
  const { input } = setup(fetcher);
  expect(await screen.findByText(data.recipientName)).toBeTruthy();
  expect(fetcher).toHaveBeenCalledTimes(1);
  const [url, options] = fetcher.mock.calls[0];
  expect(String(url)).toBe("/api/v1/transfer-recipients/resolve");
  expect(options?.credentials).toBe("include");
  expect(new Headers(options?.headers).get("X-CSRF-Token")).toBe(
    "fixture-csrf",
  );
  expect(JSON.parse(String(options?.body))).toEqual({
    accountNumber: "0000123456",
  });
  fireEvent.click(screen.getByRole("button", { name: "Xem lại người nhận" }));
  expect(screen.getByText(/Thông tin sẽ được kiểm tra lại/)).toBeTruthy();
  expect(
    (
      screen.getByRole("button", {
        name: "Gửi lệnh chuyển tiền",
      }) as HTMLButtonElement
    ).disabled,
  ).toBe(true);
  fireEvent.change(input, { target: { value: "0000123457" } });
  expect(screen.queryByText(data.recipientName)).toBeNull();
  expect(
    (
      screen.getByRole("button", {
        name: "Xem lại người nhận",
      }) as HTMLButtonElement
    ).disabled,
  ).toBe(true);
});
it("ignores an old response after destination changes", async () => {
  let finish!: (value: Response) => void;
  const fetcher = vi.fn<typeof fetch>().mockImplementation(
    () =>
      new Promise((resolve) => {
        finish = resolve;
      }),
  );
  const { input } = setup(fetcher);
  await waitFor(() => expect(fetcher).toHaveBeenCalledTimes(1));
  fireEvent.change(input, { target: { value: "0000123457" } });
  await act(async () => {
    finish(response());
  });
  expect(screen.queryByText(data.recipientName)).toBeNull();
});
it("does not reveal a name on generic unavailable and honors Retry-After for quota errors", async () => {
  const fetcher = vi
    .fn<typeof fetch>()
    .mockResolvedValueOnce(response(problem("RECIPIENT_UNAVAILABLE", 422), 422))
    .mockResolvedValueOnce(
      response(problem("RATE_LIMITED", 429), 429, { "Retry-After": "60" }),
    );
  setup(fetcher);
  expect(
    await screen.findByText("Không thể xác minh tài khoản nhận."),
  ).toBeTruthy();
  fireEvent.click(screen.getByRole("button", { name: "Xác minh người nhận" }));
  expect(await screen.findByText(/Bạn đã kiểm tra quá nhiều lần/)).toBeTruthy();
  expect(
    (
      screen.getByRole("button", {
        name: "Xác minh người nhận",
      }) as HTMLButtonElement
    ).disabled,
  ).toBe(true);
  expect(screen.queryByText(data.recipientName)).toBeNull();
});
it("rejects a response that includes unexpected fields instead of caching or rendering it", async () => {
  const client = createApiClient({
    baseUrl: "/api/v1",
    fetch: vi
      .fn<typeof fetch>()
      .mockResolvedValue(response({ ...data, customerId: "private" })),
  });
  await expect(
    resolveRecipient(
      client,
      "0000123456",
      "csrf",
      new AbortController().signal,
    ),
  ).rejects.toMatchObject({ code: "INVALID_RESPONSE" });
});

it("auto-resolves only on blur, reuses an unchanged name and clears verification on edit", async () => {
  const fetcher = vi.fn<typeof fetch>().mockResolvedValue(response());
  const onVerified = vi.fn();
  render(
    <RecipientResolvePanel
      embedded
      autoVerify
      client={createApiClient({ baseUrl: "/api/v1", fetch: fetcher })}
      csrfToken="csrf"
      onVerified={onVerified}
    />,
  );
  const input = screen.getByLabelText("Số tài khoản người nhận");
  fireEvent.change(input, { target: { value: "0000123456" } });
  expect(fetcher).not.toHaveBeenCalled();
  expect(
    screen.queryByRole("button", { name: "Xác minh người nhận" }),
  ).toBeNull();
  fireEvent.blur(input);
  await screen.findByText(data.recipientName);
  expect(
    screen.getByRole("group", { name: "Người nhận" }).textContent,
  ).toContain("Đã xác minh người nhận");
  expect(onVerified).toHaveBeenLastCalledWith({
    accountNumber: "0000123456",
    recipient: data,
  });
  fireEvent.blur(input);
  expect(fetcher).toHaveBeenCalledTimes(1);
  fireEvent.change(input, { target: { value: "0000123457" } });
  expect(screen.queryByText(data.recipientName)).toBeNull();
  expect(screen.queryByText("Đã xác minh người nhận")).toBeNull();
  expect(onVerified).toHaveBeenLastCalledWith(undefined);
  expect(fetcher).toHaveBeenCalledTimes(1);
});

it("does not restore a stale auto-resolved name or bypass quota cooldown", async () => {
  let finish!: (value: Response) => void;
  const fetcher = vi
    .fn<typeof fetch>()
    .mockImplementationOnce(
      () =>
        new Promise((resolve) => {
          finish = resolve;
        }),
    )
    .mockResolvedValueOnce(
      response(problem("RATE_LIMITED", 429), 429, { "Retry-After": "60" }),
    );
  const onVerified = vi.fn();
  render(
    <RecipientResolvePanel
      embedded
      autoVerify
      client={createApiClient({ baseUrl: "/api/v1", fetch: fetcher })}
      csrfToken="csrf"
      onVerified={onVerified}
    />,
  );
  const input = screen.getByLabelText("Số tài khoản người nhận");
  fireEvent.change(input, { target: { value: "0000123456" } });
  fireEvent.blur(input);
  await waitFor(() => expect(fetcher).toHaveBeenCalledTimes(1));
  fireEvent.change(input, { target: { value: "0000123457" } });
  await act(async () => finish(response()));
  expect(screen.queryByText(data.recipientName)).toBeNull();
  expect(
    screen.getByRole("group", { name: "Người nhận" }).textContent,
  ).not.toContain("Đã xác minh người nhận");
  expect(onVerified).toHaveBeenLastCalledWith(undefined);
  fireEvent.blur(input);
  await screen.findByText(/Bạn đã kiểm tra quá nhiều lần/);
  expect(
    (screen.getByRole("button", { name: "Thử lại" }) as HTMLButtonElement)
      .disabled,
  ).toBe(true);
  fireEvent.change(input, { target: { value: "0000123458" } });
  fireEvent.blur(input);
  expect(fetcher).toHaveBeenCalledTimes(2);
});
