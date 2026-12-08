// @vitest-environment jsdom
import "../../../test/setup-dom";
import { afterEach, expect, it, vi } from "vitest";
import {
  cleanup,
  fireEvent,
  render,
  screen,
  within,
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
  { completedAt: "2026-11-28T08:30:00Z", timeLabel: "Thời điểm hoàn tất" },
  { completedAt: null, timeLabel: "Thời điểm tạo" },
])(
  "submits once and shows a receipt with $timeLabel",
  async ({ completedAt, timeLabel }) => {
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
      const timestamp = screen.getByText(new RegExp(timeLabel));
      expect(timestamp.querySelector("time")?.getAttribute("datetime")).toBe(
        completedAt ?? account.createdAt,
      );
      expect(screen.getByText("**** **** 3141")).toBeTruthy();
      expect(screen.getByText("**** **** 0012")).toBeTruthy();
      expect(
        screen.getByText(/Mã hỗ trợ của yêu cầu: request-fixture/),
      ).toBeTruthy();
      expect(
        screen.getByText(/Mã đối chiếu kết quả gốc: original-fixture/),
      ).toBeTruthy();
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
  },
);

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
  fireEvent.click(
    within(screen.getByRole("main")).getByRole("button", {
      name: "Xác minh người nhận",
    }),
  );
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
  fireEvent.click(screen.getByRole("button", { name: "Hạn mức" }));
  expect(await screen.findByText("Hạn mức hiệu lực")).toBeTruthy();
  expect(
    fetcher.mock.calls.some(([url]) => String(url) === "/api/v1/limits"),
  ).toBe(true);
  unmount();
});

it("reads masked v1 accounts, opens detail without inventing owner name, and reads profile", async () => {
  const fetcher = vi.fn<typeof fetch>().mockImplementation(async (url) => {
    if (url === "/api/v1/accounts") return Response.json(accounts);
    if (url === "/api/v1/accounts/3001") return Response.json(account);
    if (url === "/api/v1/customers/me") return Response.json(profile);
    throw new Error(`Unexpected request: ${url}`);
  });
  const unmount = mount("/customer", fetcher);
  expect((await screen.findAllByText("**** **** 3001")).length).toBeGreaterThan(
    0,
  );
  expect(screen.queryByText("Đang hoạt động")).toBeNull();
  fireEvent.click(
    screen.getByRole("button", { name: "Xem chi tiết tài khoản" }),
  );
  expect(await screen.findByText("Mã khách hàng")).toBeTruthy();
  expect(screen.getByText("2001")).toBeTruthy();
  expect(screen.queryByText("Chủ tài khoản")).toBeNull();
  fireEvent.click(screen.getByRole("button", { name: "Hồ sơ của tôi" }));
  expect(await screen.findByText("*******123")).toBeTruthy();
  expect(screen.getByText("n***@example.test")).toBeTruthy();
  const paths = fetcher.mock.calls.map(([url]) => url);
  expect(paths.slice(0, 2)).toEqual([
    "/api/v1/accounts",
    "/api/v1/accounts/3001",
  ]);
  expect(paths.slice(2).sort()).toEqual([
    "/api/v1/accounts",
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
