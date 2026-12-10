// @vitest-environment jsdom
import "../../../test/setup-dom";
import { afterEach, expect, it, vi } from "vitest";
import {
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { MemoryRouter } from "react-router-dom";
import { createApiClient } from "../../../shared/api/client";
import { LimitProposal } from "./LimitApprovalActions";

afterEach(() => {
  cleanup();
  vi.mocked(window.getComputedStyle).mockRestore();
});

it.each([
  [422, "LIMIT_OUT_OF_POLICY", "Giá trị vượt trần chính sách hạn mức."],
  [
    503,
    "SERVICE_UNAVAILABLE",
    "Dịch vụ hạn mức tạm thời không khả dụng. Dữ liệu nhập được giữ lại.",
  ],
] as const)(
  "keeps the reviewed request and key after HTTP %s",
  async (status, code, message) => {
    const style = window.getComputedStyle.bind(window);
    vi.spyOn(window, "getComputedStyle").mockImplementation((element) =>
      style(element),
    );
    const fetcher = vi.fn<typeof fetch>(async () =>
      Response.json(
        {
          status,
          code,
          type: "about:blank",
          title: "Fixture",
          detail: "Server detail",
          instance: "/api/v1/admin/limits",
          correlationId: "qa",
          timestamp: "2026-12-04T10:00:00Z",
          retryable: status === 503,
        },
        { status },
      ),
    );
    render(
      <QueryClientProvider client={new QueryClient()}>
        <MemoryRouter>
          <LimitProposal
            customerId="1001"
            accounts={[]}
            csrf="qa-csrf"
            client={createApiClient({ baseUrl: "/api/v1", fetch: fetcher })}
          />
        </MemoryRouter>
      </QueryClientProvider>,
    );
    fireEvent.click(screen.getByRole("button", { name: "Đề xuất hạn mức" }));
    const perAmount = screen.getByLabelText<HTMLInputElement>(
      "Hạn mức mỗi giao dịch (VND)",
    );
    const dailyAmount = screen.getByLabelText<HTMLInputElement>(
      "Hạn mức trong ngày (VND)",
    );
    fireEvent.change(perAmount, { target: { value: "50000001" } });
    fireEvent.change(dailyAmount, { target: { value: "100000000" } });
    const review = screen.getByRole<HTMLButtonElement>("button", {
      name: "Xem lại đề xuất",
    });
    expect(review.disabled).toBe(true);
    fireEvent.change(perAmount, { target: { value: "50000000" } });
    expect(review.disabled).toBe(false);
    fireEvent.click(review);
    const dialog = await screen.findByRole("dialog");
    fireEvent.click(within(dialog).getByRole("button", { name: "Xác nhận" }));
    await within(dialog).findByText(message);
    expect(perAmount.value).toBe("50000000");
    expect(dailyAmount.value).toBe("100000000");
    fireEvent.click(
      within(dialog).getByRole("button", { name: "Thử lại cùng yêu cầu" }),
    );
    await within(dialog).findByText(message);
    expect(fetcher).toHaveBeenCalledTimes(2);
    const [first, second] = fetcher.mock.calls.map(([, request]) => request);
    expect(new Headers(first?.headers).get("Idempotency-Key")).toBeTruthy();
    expect(new Headers(second?.headers).get("Idempotency-Key")).toBe(
      new Headers(first?.headers).get("Idempotency-Key"),
    );
    expect(second?.body).toBe(first?.body);
    expect(JSON.parse(String(first?.body)).perTransactionLimit).toBe(
      "50000000.00",
    );
    expect(JSON.parse(String(first?.body)).dailyLimit).toBe("100000000.00");
  },
);
