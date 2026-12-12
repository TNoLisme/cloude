// @vitest-environment jsdom
import "../../../test/setup-dom";
import { afterEach, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { MemoryRouter, useLocation } from "react-router-dom";
import { accounts } from "../../../mocks/fixtures";
import { createV1CustomerReadApi } from "./customer-read-api";
import { AccountInformation } from "./AccountInformation";

afterEach(cleanup);
function Location() {
  const location = useLocation();
  return (
    <output aria-label="Đường dẫn">
      {location.pathname}
      {location.search}
    </output>
  );
}
function mount() {
  const fetcher = vi.fn<typeof fetch>().mockResolvedValue(
    Response.json({
      ...accounts,
      items: [
        {
          ...accounts.items[0],
          accountNumber: "000000003001",
          availableBalance: "99999999999999999.99",
        },
        {
          ...accounts.items[0],
          accountId: "3002",
          accountNumber: "000000003002",
          accountNumberMasked: "**** **** 3002",
          accountNumberLast4: "3002",
          availableBalance: "0.02",
        },
      ],
    }),
  );
  const reader = createV1CustomerReadApi({
    baseUrl: "/api/v1",
    fetch: fetcher,
  });
  render(
    <QueryClientProvider
      client={
        new QueryClient({
          defaultOptions: { queries: { retry: false, gcTime: 0 } },
        })
      }
    >
      <MemoryRouter>
        <AccountInformation
          reader={reader}
          userId="1001"
          customerId="2001"
          displayName="Khách hàng tổng hợp"
          accountId="3001"
        />
        <Location />
      </MemoryRouter>
    </QueryClientProvider>,
  );
  return fetcher;
}

it("sums balances exactly beyond individual Money precision and hides every balance by default", async () => {
  const fetcher = mount();
  await screen.findByText("2 tài khoản");
  expect(document.body.textContent).not.toMatch(/00000000300[12]/);
  expect(screen.getByLabelText("Số tài khoản").textContent).toContain("TK 2");
  expect(screen.queryByText("100.000.000.000.000.000,01 ₫")).toBeNull();
  fireEvent.click(
    screen.getByRole("button", { name: "Hiện số dư và số tài khoản" }),
  );
  expect(screen.getAllByText(/000000003001/)).toHaveLength(2);
  expect(screen.getAllByText(/000000003002/)).toHaveLength(2);
  expect(screen.getByText("100.000.000.000.000.000,01 ₫")).toBeTruthy();
  expect(screen.getByText(/99.999.999.999.999.999,99/)).toBeTruthy();
  fireEvent.click(
    screen.getByRole("button", { name: "Ẩn số dư và số tài khoản" }),
  );
  expect(document.body.textContent).not.toMatch(/00000000300[12]/);
  expect(screen.queryByText(/99.999.999.999.999.999,99/)).toBeNull();
  expect(fetcher.mock.calls.map(([url]) => url)).toEqual(["/api/v1/accounts"]);
});

it("queries the selected account with UTC day boundaries and rejects an equal date range", async () => {
  mount();
  await screen.findByText("2 tài khoản");
  fireEvent.change(screen.getByLabelText("Số tài khoản"), {
    target: { value: "3002" },
  });
  fireEvent.change(screen.getByLabelText("Từ ngày"), {
    target: { value: "2026-12-03" },
  });
  fireEvent.change(screen.getByLabelText("Đến ngày (không bao gồm)"), {
    target: { value: "2026-12-03" },
  });
  fireEvent.click(screen.getByRole("button", { name: "Truy vấn" }));
  expect(screen.getByRole("alert").textContent).toContain("phải sau ngày từ");
  fireEvent.change(screen.getByLabelText("Đến ngày (không bao gồm)"), {
    target: { value: "2026-12-10" },
  });
  fireEvent.click(screen.getByRole("button", { name: "Truy vấn" }));
  const path = screen.getByLabelText("Đường dẫn").textContent!;
  const url = new URL(path, "http://test");
  expect(url.pathname).toBe("/customer/history");
  expect(Object.fromEntries(url.searchParams)).toEqual({
    accountId: "3002",
    from: "2026-12-02T17:00:00.000Z",
    to: "2026-12-09T17:00:00.000Z",
  });
});
