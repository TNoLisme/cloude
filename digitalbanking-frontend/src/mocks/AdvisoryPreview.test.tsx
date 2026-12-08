// @vitest-environment jsdom
import "../test/setup-dom";
import { expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { AdvisoryPreview } from "./AdvisoryPreview";

const statusByDestination: Record<string, string> = {
  "3002": "WARNING",
  "3005": "NO_WARNING",
  "3003": "INSUFFICIENT_HISTORY",
  "3006": "UNAVAILABLE",
};

/**
 * Routes the panel's own fetch instead of proxying through MSW: jsdom's
 * AbortSignal is not accepted by the Node build of MSW, which would make every
 * request look like a network failure and hide the rendering under test.
 */
function stubAdvisoryFetch() {
  const fetcher = vi.fn<typeof fetch>(async (input, init) => {
    const url =
      typeof input === "string"
        ? input
        : input instanceof URL
          ? input.href
          : input.url;
    if (!url.endsWith("/api/v1/transfer-risk-assessment"))
      throw new Error(`unexpected request: ${url}`);
    const raw =
      typeof input === "string" || input instanceof URL
        ? init?.body
        : input.body;
    const body = JSON.parse(String(raw ?? "{}")) as {
      destination?: { accountId?: string };
    };
    const status = statusByDestination[body.destination?.accountId ?? ""];
    if (!status) throw new Error("unexpected fixture destination");
    if (status === "UNAVAILABLE")
      return new Response(
        JSON.stringify({
          type: "about:blank",
          title: "Service unavailable",
          status: 503,
          code: "SERVICE_UNAVAILABLE",
          detail: "Kịch bản dữ liệu tổng hợp để kiểm tra giao diện.",
          instance: "/api/v1/transfer-risk-assessment",
          timestamp: new Date().toISOString(),
          retryable: true,
          correlationId: "advisory-preview",
        }),
        {
          status: 503,
          headers: { "Content-Type": "application/problem+json" },
        },
      );
    return new Response(
      JSON.stringify({
        status,
        reasons:
          status === "WARNING"
            ? ["NEW_RECIPIENT", "AMOUNT_ABOVE_BASELINE"]
            : [],
        correlationId: "advisory-preview",
      }),
      { status: 200, headers: { "Content-Type": "application/json" } },
    );
  });
  vi.stubGlobal("fetch", fetcher);
  return fetcher;
}

function renderWithScenario(label: string) {
  const fetcher = stubAdvisoryFetch();
  render(<AdvisoryPreview />);
  fireEvent.change(screen.getByLabelText(/Kịch bản/), {
    target: { value: label },
  });
  return {
    fetcher,
    close() {
      cleanup();
      vi.unstubAllGlobals();
    },
  };
}

it("renders a warning from the v1 mock and simulates confirmation locally", async () => {
  const fetcher = stubAdvisoryFetch();
  try {
    render(<AdvisoryPreview />);
    expect(await screen.findByText(/tự xưng là ngân hàng/i)).toBeTruthy();
    fireEvent.click(
      screen.getByRole("button", { name: "Xác nhận chuyển tiền" }),
    );
    expect(
      screen.getByText(
        "Đã xác nhận trong bản xem thử. Không có lệnh chuyển tiền nào được gửi.",
      ),
    ).toBeTruthy();
    expect(fetcher.mock.calls.map(([url]) => url)).toEqual([
      "/api/v1/transfer-risk-assessment",
      "/api/v1/transfer-risk-assessment",
    ]);
  } finally {
    cleanup();
    vi.unstubAllGlobals();
  }
});

it("shows a neutral no-warning note that does not claim the transfer is safe", async () => {
  const view = renderWithScenario("3005");
  try {
    expect(
      await screen.findByText(/không đảm bảo giao dịch an toàn/i),
    ).toBeTruthy();
    expect(screen.queryByText(/tự xưng là ngân hàng/i)).toBeNull();
  } finally {
    view.close();
  }
});

it("shows cannot-assess on a server error instead of a green state", async () => {
  const view = renderWithScenario("3006");
  try {
    expect(
      await screen.findByText(/không thể đánh giá giao dịch lúc này/i),
    ).toBeTruthy();
    expect(screen.queryByText(/không đảm bảo giao dịch an toàn/i)).toBeNull();
  } finally {
    view.close();
  }
});
