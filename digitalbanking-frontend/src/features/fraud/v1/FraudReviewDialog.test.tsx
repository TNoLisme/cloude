// @vitest-environment jsdom
import "../../../test/setup-dom";
import {
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { createApiClient } from "../../../shared/api/client";
import type { FraudFlag } from "../v2/fraud-api";
import { FraudReviewDialog } from "./FraudReviewDialog";

const flag: FraudFlag = {
  flagId: "21",
  transferReference: "TXN20261204VP170001",
  customerId: "1",
  rule: { code: "LARGE_VALUE_TRANSFER", version: 2, type: "LARGE_VALUE" },
  severity: "HIGH",
  status: "OPEN",
  correlationId: "fixture",
  createdAt: "2026-12-04T10:00:00Z",
};
afterEach(() => {
  cleanup();
  vi.mocked(window.getComputedStyle).mockRestore();
});

it("reconciles a lost POST response with GET and does not retry the mutation", async () => {
  const style = window.getComputedStyle.bind(window);
  vi.spyOn(window, "getComputedStyle").mockImplementation((element) =>
    style(element),
  );
  const current = { ...flag, status: "BLOCKED", decision: "BLOCK" } as const;
  const fetcher = vi.fn<typeof fetch>(async (_url, init) => {
    if (init?.method === "POST") throw new Error("Response lost after commit");
    return Response.json({
      items: [current],
      asOf: "2026-12-04T10:01:00Z",
      page: {
        number: 0,
        size: 100,
        totalElements: 1,
        totalPages: 1,
        first: true,
        last: true,
      },
    });
  });
  const onStatus = vi.fn();
  render(
    <FraudReviewDialog
      flag={flag}
      csrf="fixture-csrf"
      client={createApiClient({ baseUrl: "/api/v1", fetch: fetcher })}
      onClose={() => {}}
      onStatus={onStatus}
    />,
  );
  const modal = screen.getByRole("dialog");
  fireEvent.change(within(modal).getByLabelText("Quyết định"), {
    target: { value: "BLOCK" },
  });
  const submit = within(modal).getByRole("button", {
    name: "Xác nhận quyết định",
  });
  fireEvent.click(submit);
  fireEvent.click(submit);
  await within(modal).findByText(/Kết quả chưa được xác nhận/);
  expect(onStatus).not.toHaveBeenCalled();
  expect(fetcher).toHaveBeenCalledTimes(1);
  fireEvent.click(
    within(modal).getByRole("button", { name: "Đọc lại trạng thái" }),
  );
  await within(modal).findByText(/Đã đọc lại trạng thái/);
  expect(fetcher.mock.calls.map(([, init]) => init?.method)).toEqual([
    "POST",
    "GET",
  ]);
  expect(onStatus).toHaveBeenCalledExactlyOnceWith(current);
});
