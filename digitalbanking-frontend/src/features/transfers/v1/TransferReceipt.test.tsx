// @vitest-environment jsdom
import "../../../test/setup-dom";
import { afterAll, afterEach, beforeAll, expect, it, vi } from "vitest";
import { cleanup, render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { http, HttpResponse } from "msw";
import { setupServer } from "msw/node";
import { createApiClient } from "../../../shared/api/client";
import { date } from "../../../components/shared";
import { TransferReceipt } from "./TransferReceipt";
import type { TransferStatus } from "./transfer-status-api";
const base = "http://localhost/api/v1";
const reference = "TXN20261203ABCDEFGH";
const receipt: TransferStatus = {
  reference,
  status: "COMPLETED",
  amount: "99999999999999999.99",
  currency: "VND",
  sourceAccount: {
    accountId: "1",
    accountNumberMasked: "**** **** 0011",
    accountNumberLast4: "0011",
  },
  destinationAccount: {
    accountId: "2",
    accountNumberMasked: "**** **** 0022",
    accountNumberLast4: "0022",
  },
  correlationId: "fixture-original",
  createdAt: "2026-12-02T23:30:00Z",
};
const server = setupServer();
beforeAll(() => server.listen({ onUnhandledRequest: "error" }));
afterEach(() => {
  cleanup();
  server.resetHandlers();
});
afterAll(() => server.close());
function show(status: "COMPLETED" | "FAILED", initial?: TransferStatus) {
  const cache = new QueryClient();
  const client = createApiClient({ baseUrl: base });
  return render(
    <QueryClientProvider client={cache}>
      <TransferReceipt
        client={client}
        userId="fixture-user"
        reference={reference}
        status={status}
        receipt={initial}
      />
    </QueryClientProvider>,
  );
}
function expectFields() {
  expect(screen.getByText(reference)).toBeTruthy();
  expect(screen.getByText("99.999.999.999.999.999,99 ₫ (VND)")).toBeTruthy();
  expect(screen.getByText("**** **** 0011")).toBeTruthy();
  expect(screen.getByText("**** **** 0022")).toBeTruthy();
  expect(screen.getByText(date(receipt.createdAt))).toBeTruthy();
  expect(document.body.textContent).not.toContain("fixture-original");
  expect(document.body.textContent).not.toContain("000000000011");
}
it("renders success/replay fields and exact Money without another request", () => {
  const get = vi.fn(() => HttpResponse.json(receipt));
  server.use(http.get(`${base}/transfers/${reference}`, get));
  show("COMPLETED", receipt);
  expectFields();
  expect(screen.getByText("Hoàn tất")).toBeTruthy();
  expect(get).not.toHaveBeenCalled();
});
it("reads failed receipt once by reference when terminal Problem omitted its fields", async () => {
  const get = vi.fn(() => HttpResponse.json({ ...receipt, status: "FAILED" }));
  server.use(http.get(`${base}/transfers/${reference}`, get));
  show("FAILED");
  await screen.findByText("**** **** 0011");
  expectFields();
  expect(screen.getByText("Thất bại")).toBeTruthy();
  expect(get).toHaveBeenCalledTimes(1);
});
it.each([404, 429, 500])(
  "keeps confirmed FAILED after GET %s without automatic retry",
  async (status) => {
    const get = vi.fn(() =>
      HttpResponse.json(
        { detail: "SECRET" },
        { status, headers: { "Retry-After": "60" } },
      ),
    );
    server.use(http.get(`${base}/transfers/${reference}`, get));
    show("FAILED");
    await screen.findByText(/Chưa tải được chi tiết biên nhận/);
    expect(screen.getByText("Thất bại")).toBeTruthy();
    expect(screen.queryByText("Số tiền")).toBeNull();
    expect(document.body.textContent).not.toContain("SECRET");
    expect(get).toHaveBeenCalledTimes(1);
  },
);
it.each(["PENDING", "COMPLETED", "invalid"])(
  "does not overwrite FAILED from mismatching GET %s",
  async (status) => {
    server.use(
      http.get(`${base}/transfers/${reference}`, () =>
        HttpResponse.json({ ...receipt, status }),
      ),
    );
    show("FAILED");
    await screen.findByText(/Chưa tải được chi tiết biên nhận/);
    expect(screen.getByText("Thất bại")).toBeTruthy();
    expect(screen.queryByText("Số tiền")).toBeNull();
  },
);
it("aborts receipt read when leaving result", async () => {
  let signal: AbortSignal | undefined;
  server.use(
    http.get(`${base}/transfers/${reference}`, async ({ request }) => {
      signal = request.signal;
      await new Promise<void>((resolve) =>
        request.signal.addEventListener("abort", () => resolve(), {
          once: true,
        }),
      );
      return HttpResponse.json({ ...receipt, status: "FAILED" });
    }),
  );
  const view = show("FAILED");
  await waitFor(() => expect(signal).toBeDefined());
  view.unmount();
  await waitFor(() => expect(signal?.aborted).toBe(true));
});
