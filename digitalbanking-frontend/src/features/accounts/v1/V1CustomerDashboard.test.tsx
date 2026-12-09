// @vitest-environment jsdom
import "../../../test/setup-dom";
import { afterEach, expect, it, vi } from "vitest";
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { MemoryRouter } from "react-router-dom";
import { ConfigProvider } from "antd";
import {
  account,
  accounts,
  authFixture,
  profile,
} from "../../../mocks/fixtures";
import { createV1CustomerReadApi } from "./customer-read-api";
import { createV1HistoryReadApi } from "../../history/v1/history-read-api";
import { createV1LimitsReadApi } from "../../limits/v1/limits-read-api";
import { historyItems } from "../../../mocks/history-fixtures";
import { limitsFixture } from "../../../mocks/limits-fixtures";
import { V1CustomerDashboard } from "./V1CustomerDashboard";

afterEach(() => {
  cleanup();
  vi.unstubAllEnvs();
});

it("reviews and submits the integrated M5 form once and shows an authoritative receipt", async () => {
  vi.stubEnv("VITE_ADVISORY_SCENARIOS", "true");
  localStorage.clear();
  Object.defineProperty(navigator, "locks", {
    configurable: true,
    value: {
      request: async (
        _name: string,
        _options: unknown,
        callback: (lock: object) => Promise<void>,
      ) => callback({}),
    },
  });
  const fetcher = vi
    .fn<typeof fetch>()
    .mockImplementation(async (url, options) => {
      const path = String(url);
      if (path === "/api/v1/accounts") return Response.json(accounts);
      if (path.startsWith("/api/v1/limits"))
        return Response.json(limitsFixture);
      if (path.endsWith("/resolve"))
        return Response.json({
          recipientName: "Nguyễn Văn An Fixture",
          accountNumberMasked: "**** **** 0012",
          accountNumberLast4: "0012",
          correlationId: "fixture",
        });
      if (path === "/api/v1/transfer-risk-assessment")
        return new Promise((_resolve, reject) => {
          options?.signal?.addEventListener(
            "abort",
            () => reject(new DOMException("Cancelled", "AbortError")),
            { once: true },
          );
        });
      if (path === "/api/v1/transfers")
        return Response.json(
          {
            reference: "TXN20261128ABCDEFGH",
            status: "COMPLETED",
            amount: "2000.00",
            currency: "VND",
            sourceAccount: account,
            destinationAccount: {
              ...account,
              accountId: "3002",
              accountNumberMasked: "**** **** 0012",
              accountNumberLast4: "0012",
            },
            createdAt: account.createdAt,
            correlationId: "original-fixture",
          },
          { status: 201 },
        );
      throw new Error("Unexpected test request");
    });
  const unmount = mount("/customer/transfers/new", fetcher);
  try {
    fireEvent.mouseDown(
      await screen.findByRole("combobox", { name: "Tài khoản nguồn" }),
    );
    fireEvent.click(
      await screen.findByText("**** **** 3001 · 25000000.00 VND"),
    );
    fireEvent.change(screen.getByLabelText("Số tài khoản người nhận"), {
      target: { value: "000000000012" },
    });
    fireEvent.click(
      screen.getByRole("button", { name: "Xác minh người nhận" }),
    );
    await screen.findByText("Nguyễn Văn An Fixture");
    const amount = screen.getByLabelText("Số tiền (VND)");
    const review = screen.getByRole("button", { name: "Xem lại giao dịch" });
    fireEvent.change(amount, { target: { value: "20000" } });
    fireEvent.blur(amount);
    expect(amount.getAttribute("aria-invalid")).toBe("true");
    expect(screen.getByRole("alert").textContent).toContain("20000.00");
    expect((review as HTMLButtonElement).disabled).toBe(true);
    fireEvent.change(amount, {
      target: { value: "2000.00" },
    });
    expect(amount.getAttribute("aria-invalid")).toBe("false");
    await waitFor(() =>
      expect((review as HTMLButtonElement).disabled).toBe(false),
    );
    fireEvent.click(review);
    const advisory = fetcher.mock.calls.find(
      ([url]) => String(url) === "/api/v1/transfer-risk-assessment",
    );
    expect(advisory?.[1]?.signal?.aborted).toBe(false);
    const confirm = screen.getByRole("button", {
      name: "Xác nhận chuyển tiền",
    });
    fireEvent.click(confirm);
    fireEvent.click(confirm);
    expect(await screen.findByText("Chuyển tiền thành công")).toBeTruthy();
    expect(advisory?.[1]?.signal?.aborted).toBe(true);
    const posts = fetcher.mock.calls.filter(
      ([url]) => String(url) === "/api/v1/transfers",
    );
    expect(posts).toHaveLength(1);
    expect(
      new Headers(posts[0][1]?.headers).get("Idempotency-Key"),
    ).toBeTruthy();
    expect(new Headers(posts[0][1]?.headers).get("X-CSRF-Token")).toBe(
      authFixture().session.csrfToken,
    );
    expect(localStorage.getItem("db.transfer-review-required.v1")).toBeNull();
  } finally {
    unmount();
    Reflect.deleteProperty(navigator, "locks");
    localStorage.clear();
  }
});
it.each([
  "validation/review",
  "submit/receipt",
  "submit/receipt-completed",
] as const)("integrated M5 form: %s", async (scenario) => {
  const completedAt =
    scenario === "submit/receipt-completed" ? "2026-12-05T10:02:00Z" : null;
  const timeLabel = completedAt ? "Thời điểm hoàn tất" : "Thời điểm tạo";
  localStorage.clear();
  Object.defineProperty(navigator, "locks", {
    configurable: true,
    value: {
      request: async (
        _name: string,
        _options: unknown,
        callback: (lock: object) => Promise<void>,
      ) => callback({}),
    },
  });
  const fetcher = vi
    .fn<typeof fetch>()
    .mockImplementation(async (url, options) => {
      const path = String(url);
      if (path === "/api/v1/accounts") return Response.json(accounts);
      if (path.startsWith("/api/v1/limits"))
        return Response.json(limitsFixture);
      if (path.endsWith("/resolve"))
        return Response.json({
          recipientName: "Nguyễn Văn An Fixture",
          accountNumberMasked: "**** **** 0012",
          accountNumberLast4: "0012",
          correlationId: "fixture",
        });
      if (path === "/api/v1/transfer-risk-assessment")
        return new Promise((_resolve, reject) => {
          options?.signal?.addEventListener(
            "abort",
            () => reject(new DOMException("Cancelled", "AbortError")),
            { once: true },
          );
        });
      if (path === "/api/v1/transfers")
        return Response.json(
          {
            reference: "TXN20261128ABCDEFGH",
            status: "COMPLETED",
            amount: "2000.00",
            currency: "VND",
            sourceAccount: {
              ...account,
              accountNumberMasked: "**** **** 3141",
              accountNumberLast4: "3141",
            },
            destinationAccount: {
              ...account,
              accountId: "3002",
              accountNumberMasked: "**** **** 0012",
              accountNumberLast4: "0012",
            },
            createdAt: account.createdAt,
            completedAt,
            correlationId: "original-fixture",
          },
          { status: 201, headers: { "X-Correlation-ID": "request-fixture" } },
        );
      throw new Error("Unexpected test request");
    });
  const unmount = mount("/customer/transfers/new", fetcher);
  try {
    fireEvent.mouseDown(await screen.findByLabelText("Tài khoản nguồn"));
    fireEvent.click(
      await screen.findByText("**** **** 3001 · 25.000.000,00 ₫"),
    );
    fireEvent.change(screen.getByLabelText("Số tài khoản người nhận"), {
      target: { value: "000000000012" },
    });
    fireEvent.blur(screen.getByLabelText("Số tài khoản người nhận"));
    await screen.findByText("Nguyễn Văn An Fixture");
    const amount = screen.getByLabelText("Số tiền (VND)");
    let review = screen.getByRole("button", { name: "Tiếp tục" });
    expect(
      screen.queryByText(
        /Hạn mức mỗi giao dịch|còn lại trong ngày|BE kiểm tra/,
      ),
    ).toBeNull();
    if (scenario === "validation/review") {
      for (const invalid of ["0", "-1", "1e3", "1,000", "999999999999999999"]) {
        fireEvent.change(amount, { target: { value: invalid } });
        fireEvent.blur(amount);
        expect(amount.getAttribute("aria-invalid")).toBe("true");
        // Avoid repeated full AntD accessibility traversals in this boundary loop.
        expect(
          screen
            .getByText("Nhập số tiền hợp lệ lớn hơn 0, ví dụ 20000.")
            .getAttribute("role"),
        ).toBe("alert");
        expect((review as HTMLButtonElement).disabled).toBe(true);
      }
      fireEvent.change(amount, { target: { value: "99999999999999999" } });
      await waitFor(() =>
        expect((review as HTMLButtonElement).disabled).toBe(false),
      );
      fireEvent.click(review);
      expect(document.activeElement?.textContent).toBe("Xem lại giao dịch");
      expect(screen.getByText("99.999.999.999.999.999,00 ₫")).toBeTruthy();
      fireEvent.click(screen.getByRole("button", { name: "Sửa thông tin" }));
      expect(document.activeElement).toBe(amount);
      review = screen.getByRole("button", { name: "Tiếp tục" });
      fireEvent.change(amount, { target: { value: "2000.50" } });
      expect(amount.getAttribute("aria-invalid")).toBe("false");
      expect(
        fetcher.mock.calls.some(([url]) => String(url) === "/api/v1/transfers"),
      ).toBe(false);
      return;
    }
    fireEvent.change(amount, {
      target: { value: "2000" },
    });
    fireEvent.blur(amount);
    expect((amount as HTMLInputElement).value).toBe("2000");
    expect(amount.getAttribute("aria-invalid")).toBe("false");
    await waitFor(() =>
      expect((review as HTMLButtonElement).disabled).toBe(false),
    );
    fireEvent.click(review);
    const advisory = fetcher.mock.calls.find(
      ([url]) => String(url) === "/api/v1/transfer-risk-assessment",
    );
    expect(advisory?.[1]?.signal?.aborted).toBe(false);
    const confirm = screen.getByRole("button", {
      name: "Xác nhận chuyển tiền",
    });
    fireEvent.click(confirm);
    fireEvent.click(confirm);
    expect(await screen.findByText("Chuyển tiền thành công")).toBeTruthy();
    expect(advisory?.[1]?.signal?.aborted).toBe(true);
    const timestamp = screen.getByText(new RegExp(timeLabel));
    expect(
      timestamp.closest("tr")?.querySelector("time")?.getAttribute("datetime"),
    ).toBe(completedAt ?? account.createdAt);
    const posts = fetcher.mock.calls.filter(
      ([url]) => String(url) === "/api/v1/transfers",
    );
    expect(posts).toHaveLength(1);
    expect(JSON.parse(String(posts[0][1]?.body)).amount).toBe("2000.00");
    expect(
      new Headers(posts[0][1]?.headers).get("Idempotency-Key"),
    ).toBeTruthy();
    expect(new Headers(posts[0][1]?.headers).get("X-CSRF-Token")).toBe(
      authFixture().session.csrfToken,
    );
    expect(localStorage.getItem("db.transfer-review-required.v1")).toBeNull();
  } finally {
    unmount();
    Reflect.deleteProperty(navigator, "locks");
    localStorage.clear();
  }
});

it("opens the GAP-02 recipient route and resolves through v1 without calling a transfer mutation", async () => {
  const fetcher = vi.fn<typeof fetch>().mockImplementation(async (url) =>
    String(url) === "/api/v1/accounts"
      ? Response.json(accounts)
      : Response.json({
          recipientName: "Nguyễn Văn An Fixture",
          accountNumberMasked: "**** **** 3456",
          accountNumberLast4: "3456",
          correlationId: "gap02-fixture",
        }),
  );
  const unmount = mount("/customer/transfers/new", fetcher);
  fireEvent.change(screen.getByLabelText("Số tài khoản người nhận"), {
    target: { value: "0000123456" },
  });
  fireEvent.blur(screen.getByLabelText("Số tài khoản người nhận"));
  expect(await screen.findByText("Nguyễn Văn An Fixture")).toBeTruthy();
  expect(fetcher.mock.calls.map(([url]) => String(url))).toEqual([
    "/api/v1/accounts",
    "/api/v1/transfer-recipients/resolve",
  ]);
  unmount();
});

function mount(path: string, fetcher: typeof fetch) {
  const reader = createV1CustomerReadApi({
    baseUrl: "/api/v1",
    fetch: fetcher,
  });
  const history = createV1HistoryReadApi({
    baseUrl: "/api/v1",
    fetch: fetcher,
  });
  const limits = createV1LimitsReadApi({ baseUrl: "/api/v1", fetch: fetcher });
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  const page = render(
    <ConfigProvider theme={{ token: { motion: false } }}>
      <QueryClientProvider client={queryClient}>
        <MemoryRouter initialEntries={[path]}>
          <V1CustomerDashboard
            auth={authFixture()}
            reader={reader}
            history={history}
            limits={limits}
            logout={async () => undefined}
            ending={false}
          />
        </MemoryRouter>
      </QueryClientProvider>
    </ConfigProvider>,
  );
  return () => {
    page.unmount();
    reader.dispose();
    history.dispose();
    limits.dispose();
    queryClient.clear();
  };
}

it("opens approved M3 history and limits screens through v1 reads", async () => {
  const fetcher = vi.fn<typeof fetch>().mockImplementation(async (url) => {
    const path = String(url);
    if (path.startsWith("/api/v1/transactions?"))
      return Response.json({
        items: historyItems,
        page: {
          number: 0,
          size: 20,
          totalElements: 2,
          totalPages: 1,
          first: true,
          last: true,
        },
        asOf: "2026-11-13T03:00:00Z",
      });
    if (path === "/api/v1/limits") return Response.json(limitsFixture);
    if (path === "/api/v1/accounts") return Response.json(accounts);
    throw new Error(`Unexpected request: ${path}`);
  });
  const unmount = mount("/customer/history", fetcher);
  expect(await screen.findByText("Giao dịch của tôi")).toBeTruthy();
  expect(
    screen
      .getByRole("link", { name: "Lịch sử giao dịch" })
      .getAttribute("aria-current"),
  ).toBe("page");
  expect(
    screen
      .getByRole("link", { name: "Bỏ qua điều hướng" })
      .getAttribute("href"),
  ).toBe("#customer-main");
  fireEvent.click(screen.getByRole("link", { name: "Hạn mức" }));
  expect(await screen.findByText("Hạn mức hiệu lực")).toBeTruthy();
  expect(
    fetcher.mock.calls.some(([url]) => String(url) === "/api/v1/limits"),
  ).toBe(true);
  unmount();
});

it("reads masked v1 accounts, opens detail without inventing owner name, and reads profile", async () => {
  const fetcher = vi.fn<typeof fetch>().mockImplementation(async (url) => {
    if (url === "/api/v1/accounts") return Response.json(accounts);
    if (String(url).startsWith("/api/v1/limits?"))
      return Response.json(limitsFixture);
    if (url === "/api/v1/accounts/3001") return Response.json(account);
    if (url === "/api/v1/customers/me") return Response.json(profile);
    if (String(url).startsWith("/api/v1/transactions?")) {
      const query = new URL(String(url), "http://fixture").searchParams;
      expect(query.get("accountId")).toBe("3001");
      expect(query.get("size")).toBe("5");
      expect(query.get("status")).toBe("COMPLETED");
      return Response.json({
        items: query.get("direction") === "CREDIT" ? [] : [historyItems[0]],
        page: {
          number: 0,
          size: 5,
          totalElements: 1,
          totalPages: 1,
          first: true,
          last: true,
        },
        asOf: account.asOf,
      });
    }
    throw new Error(`Unexpected request: ${url}`);
  });
  const unmount = mount("/customer", fetcher);
  expect((await screen.findAllByText("**** **** 3001")).length).toBeGreaterThan(
    0,
  );
  expect(screen.queryByText("Đang hoạt động")).toBeNull();
  expect(screen.queryByText(/^Cập nhật:/)).toBeNull();
  expect(await screen.findByText("17.500.000,00 ₫")).toBeTruthy();
  expect(screen.getByLabelText("Số dư đang được che")).toBeTruthy();
  expect(screen.queryByText("25.000.000,00 ₫")).toBeNull();
  fireEvent.click(screen.getByRole("button", { name: "Hiện số dư" }));
  expect(screen.getByText("25.000.000,00 ₫")).toBeTruthy();
  fireEvent.click(screen.getByRole("button", { name: "Ẩn số dư" }));
  expect(screen.queryByText("25.000.000,00 ₫")).toBeNull();
  expect(await screen.findByText("Nguyễn Thị B")).toBeTruthy();
  fireEvent.click(
    screen.getByRole("button", { name: "Xem 5 giao dịch nhận tiền gần nhất" }),
  );
  expect(
    await screen.findByText("Chưa có giao dịch nhận tiền hoàn tất."),
  ).toBeTruthy();
  expect(screen.queryByText("Nguyễn Thị B")).toBeNull();
  fireEvent.click(
    screen.getByRole("button", { name: /\*\*\*\* \*\*\*\* 3001/ }),
  );
  expect(await screen.findByText("Mã khách hàng")).toBeTruthy();
  expect(screen.getByText("2001")).toBeTruthy();
  expect(screen.queryByText("Chủ tài khoản")).toBeNull();
  fireEvent.click(screen.getByRole("link", { name: "Hồ sơ của tôi" }));
  expect(await screen.findByText("*******123")).toBeTruthy();
  expect(screen.getByText("n***@example.test")).toBeTruthy();
  expect(
    fetcher.mock.calls
      .map(([url]) => url)
      .filter((url) => !String(url).startsWith("/api/v1/transactions?")),
  ).toEqual([
    "/api/v1/accounts",
    "/api/v1/limits?accountId=3001",
    "/api/v1/accounts/3001",
    "/api/v1/customers/me",
  ]);
  unmount();
});

it("does not show another account when v1 rejects a direct URL", async () => {
  const fetcher = vi.fn<typeof fetch>().mockResolvedValue(
    Response.json(
      {
        type: "about:blank",
        title: "Forbidden",
        status: 403,
        detail: "Denied",
        instance: "/api/v1/accounts/3002",
        code: "AUTH_FORBIDDEN",
        correlationId: "fixture-id",
        timestamp: "2026-11-24T00:00:00Z",
        retryable: false,
      },
      { status: 403, headers: { "Content-Type": "application/problem+json" } },
    ),
  );
  const unmount = mount("/customer/accounts/3002", fetcher);
  expect(
    await screen.findByText("Bạn không có quyền xem dữ liệu này."),
  ).toBeTruthy();
  expect(screen.queryByText("Mã khách hàng")).toBeNull();
  expect(fetcher.mock.calls.map(([url]) => url)).toEqual([
    "/api/v1/accounts/3002",
  ]);
  unmount();
});

it("scopes recent transactions to the chosen account and direction and resets its balance mask", async () => {
  const fetcher = vi.fn<typeof fetch>(async (url) => {
    if (url === "/api/v1/accounts")
      return Response.json({
        ...accounts,
        items: [
          accounts.items[0],
          {
            ...accounts.items[0],
            accountId: "3002",
            accountNumberMasked: "**** **** 3002",
            accountNumberLast4: "3002",
          },
        ],
      });
    if (String(url).startsWith("/api/v1/limits?"))
      return Response.json(limitsFixture);
    const query = new URL(String(url), "http://fixture").searchParams;
    const direction = query.get("direction");
    return Response.json({
      items: [
        {
          ...historyItems[0],
          direction,
          counterparty: {
            ...historyItems[0].counterparty,
            displayName: `${query.get("accountId")}-${direction}`,
          },
        },
      ],
      page: {
        number: 0,
        size: 5,
        totalElements: 1,
        totalPages: 1,
        first: true,
        last: true,
      },
      asOf: account.asOf,
    });
  });
  const unmount = mount("/customer", fetcher);
  await screen.findByText("3001-DEBIT");
  fireEvent.click(screen.getByRole("button", { name: "Hiện số dư" }));
  fireEvent.mouseDown(
    screen.getByRole("combobox", { name: "Tài khoản đang xem" }),
  );
  fireEvent.click(await screen.findByTitle("**** **** 3002"));
  await screen.findByText("3002-DEBIT");
  expect(screen.getByLabelText("Số dư đang được che")).toBeTruthy();
  expect(screen.queryByText("3001-DEBIT")).toBeNull();
  fireEvent.click(
    screen.getByRole("button", { name: "Xem 5 giao dịch nhận tiền gần nhất" }),
  );
  await screen.findByText("3002-CREDIT");
  expect(screen.queryByText("3002-DEBIT")).toBeNull();
  unmount();
});
