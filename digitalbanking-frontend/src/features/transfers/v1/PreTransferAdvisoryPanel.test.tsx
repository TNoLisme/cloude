// @vitest-environment jsdom
import "../../../test/setup-dom";
import { afterEach, expect, it, vi } from "vitest";
import { act, cleanup, render, screen, waitFor } from "@testing-library/react";
import { createApiClient } from "../../../shared/api/client";
import {
  PreTransferAdvisoryPanel,
  advisoryTimeoutMs,
} from "./PreTransferAdvisoryPanel";

const draft = {
  sourceAccountId: "3001",
  destination: { accountId: "3002" },
  amount: "6000.00",
  currency: "VND" as const,
  description: "private text",
};
afterEach(cleanup);
it("shows the rule warning before SystemOne answers and preserves it when SystemOne fails", async () => {
  let finish!: (response: Response) => void;
  const fetcher = vi
    .fn<typeof fetch>()
    .mockResolvedValueOnce(
      Response.json({
        status: "WARNING",
        reasons: ["UNUSUAL_TRANSFER_BURST"],
        correlationId: "rule",
      }),
    )
    .mockImplementationOnce(
      () =>
        new Promise((resolve) => {
          finish = resolve;
        }),
    );
  render(
    <PreTransferAdvisoryPanel
      client={createApiClient({ baseUrl: "/api/v1", fetch: fetcher })}
      csrfToken="fixture"
      draft={draft}
    />,
  );
  expect(await screen.findByText(/nhịp chuyển khác lịch sử/i)).toBeTruthy();
  await waitFor(() => expect(fetcher).toHaveBeenCalledTimes(2));
  expect(
    JSON.parse(String(fetcher.mock.calls[1][1]?.body)).includeClassifier,
  ).toBe(true);
  await act(async () =>
    finish(
      Response.json({
        status: "UNAVAILABLE",
        reasons: [],
        correlationId: "timeout",
      }),
    ),
  );
  expect(screen.getByText(/nhịp chuyển khác lịch sử/i)).toBeTruthy();
});

it("warns on the current draft without sending description or creating a transfer", async () => {
  const fetcher = vi.fn<typeof fetch>().mockResolvedValue(
    Response.json({
      status: "WARNING",
      reasons: ["NEW_RECIPIENT", "AMOUNT_ABOVE_BASELINE"],
      correlationId: "fixture",
    }),
  );
  const client = createApiClient({ baseUrl: "/api/v1", fetch: fetcher });
  render(
    <PreTransferAdvisoryPanel
      client={client}
      csrfToken="fixture"
      draft={draft}
    />,
  );
  expect(await screen.findByText(/người nhận mới/i)).toBeTruthy();
  expect(screen.getByText(/tự xưng là ngân hàng/i)).toBeTruthy();
  await waitFor(() => expect(fetcher).toHaveBeenCalledTimes(2));
  const [url, options] = fetcher.mock.calls[0];
  expect(String(url)).toBe("/api/v1/transfer-risk-assessment");
  expect(JSON.parse(String(options?.body))).toEqual({
    sourceAccountId: "3001",
    destination: { accountId: "3002" },
    amount: "6000.00",
    currency: "VND",
    purposeCategory: "UNKNOWN",
    includeClassifier: false,
  });
});

it("sends the same advisoryDraftId across both passes when provided", async () => {
  const fetcher = vi.fn<typeof fetch>().mockResolvedValue(
    Response.json({
      status: "NO_WARNING",
      reasons: [],
      correlationId: "fixture",
    }),
  );
  const client = createApiClient({ baseUrl: "/api/v1", fetch: fetcher });
  render(
    <PreTransferAdvisoryPanel
      client={client}
      csrfToken="fixture"
      draft={{ ...draft, advisoryDraftId: "draft-uuid-123" }}
    />,
  );
  await waitFor(() => expect(fetcher).toHaveBeenCalledTimes(2));
  expect(JSON.parse(String(fetcher.mock.calls[0][1]?.body)).draftId).toBe(
    "draft-uuid-123",
  );
  expect(JSON.parse(String(fetcher.mock.calls[1][1]?.body)).draftId).toBe(
    "draft-uuid-123",
  );
});

it("stops waiting at the advisory timeout even when the transport ignores abort", async () => {
  vi.useFakeTimers();
  try {
    let finish!: (response: Response) => void;
    const fetcher = vi.fn<typeof fetch>().mockImplementation(
      () =>
        new Promise((resolve) => {
          finish = resolve;
        }),
    );
    const client = createApiClient({ baseUrl: "/api/v1", fetch: fetcher });
    render(
      <PreTransferAdvisoryPanel
        client={client}
        csrfToken="fixture"
        draft={draft}
      />,
    );
    expect(screen.getByRole("status").textContent).toMatch(/đang kiểm tra/i);
    await act(async () => vi.advanceTimersByTimeAsync(advisoryTimeoutMs));
    expect(screen.getByText(/không thể đánh giá/i)).toBeTruthy();
    expect(fetcher.mock.calls[0][1]?.signal?.aborted).toBe(true);
    await act(async () =>
      finish(
        Response.json({
          status: "WARNING",
          reasons: ["NEW_RECIPIENT"],
          correlationId: "late",
        }),
      ),
    );
    expect(screen.queryByText(/người nhận mới/i)).toBeNull();
  } finally {
    cleanup();
    vi.useRealTimers();
  }
});
it("discards a stale response when the draft changes", async () => {
  let finish!: (response: Response) => void;
  const fetcher = vi
    .fn<typeof fetch>()
    .mockImplementationOnce(
      () =>
        new Promise((resolve) => {
          finish = resolve;
        }),
    )
    .mockResolvedValueOnce(
      Response.json({
        status: "INSUFFICIENT_HISTORY",
        reasons: [],
        correlationId: "fixture",
      }),
    );
  const client = createApiClient({ baseUrl: "/api/v1", fetch: fetcher });
  const view = render(
    <PreTransferAdvisoryPanel
      client={client}
      csrfToken="fixture"
      draft={draft}
    />,
  );
  await waitFor(() => expect(fetcher).toHaveBeenCalledTimes(1));
  view.rerender(
    <PreTransferAdvisoryPanel
      client={client}
      csrfToken="fixture"
      draft={{ ...draft, amount: "9000.00" }}
    />,
  );
  expect(await screen.findByText(/không đủ lịch sử/i)).toBeTruthy();
  await act(async () =>
    finish(
      Response.json({
        status: "WARNING",
        reasons: ["NEW_RECIPIENT"],
        correlationId: "fixture",
      }),
    ),
  );
  expect(screen.queryByText(/người nhận mới/i)).toBeNull();
});
it("distinguishes unavailable from insufficient history", async () => {
  const client = createApiClient({
    baseUrl: "/api/v1",
    fetch: vi.fn<typeof fetch>().mockRejectedValue(new Error("offline")),
  });
  render(
    <PreTransferAdvisoryPanel
      client={client}
      csrfToken="fixture"
      draft={draft}
    />,
  );
  expect(await screen.findByText(/không thể đánh giá/i)).toBeTruthy();
});

it.each(["ACCOUNT_NOT_FOUND", "NOT_FOUND"])(
  "shows unavailable instead of hiding the block on HTTP 404 (%s)",
  async (code) => {
    // A 404 is ambiguous: the feature flag may be off, but the enabled endpoint
    // also answers 404 when the source or destination account cannot be found.
    // Every failure must therefore surface as unavailable, never as no advisory.
    const problem = {
      type: "about:blank",
      title: "Not found",
      status: 404,
      detail: "Không tìm thấy tài nguyên.",
      instance: "/api/v1/transfer-risk-assessment",
      code,
      correlationId: "fixture",
      timestamp: "2026-12-04T00:00:00Z",
      retryable: false,
    };
    const client = createApiClient({
      baseUrl: "/api/v1",
      fetch: vi.fn<typeof fetch>().mockResolvedValue(
        new Response(JSON.stringify(problem), {
          status: 404,
          headers: { "Content-Type": "application/problem+json" },
        }),
      ),
    });
    render(
      <PreTransferAdvisoryPanel
        client={client}
        csrfToken="fixture"
        draft={draft}
      />,
    );
    expect(await screen.findByText(/không thể đánh giá/i)).toBeTruthy();
  },
);
