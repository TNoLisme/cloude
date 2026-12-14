// @vitest-environment jsdom
import "../../../test/setup-dom";
import { afterAll, afterEach, beforeAll, expect, it, vi } from "vitest";
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { MemoryRouter, useLocation } from "react-router-dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { http, HttpResponse } from "msw";
import { setupServer } from "msw/node";
import type { AuthResponse } from "../../../shared/auth/contracts";
import { createApiClient } from "../../../shared/api/client";
import { V1StaffWorkspace } from "./V1StaffWorkspace";
import { staffFilters } from "./staff-lookup-api";
import { createV1Session } from "../../../shared/auth/session";
import { authFixture } from "../../../mocks/fixtures";
import { V2AuthFlow } from "../../auth/v2/AuthFlow";
const server = setupServer();
beforeAll(() => server.listen({ onUnhandledRequest: "error" }));
afterEach(() => {
  cleanup();
  server.resetHandlers();
});
afterAll(() => server.close());
const reference = "TXN20261203ABCDEFGH";
const time = "2026-12-03T01:00:00Z";
const account = {
  accountId: "9007199254740993",
  accountNumberMasked: "**** **** 1234",
  accountNumberLast4: "1234",
};
const transaction = {
  reference,
  direction: "DEBIT",
  status: "COMPLETED",
  amount: "99999999999999999.99",
  currency: "VND",
  counterparty: {
    displayName: "Tài khoản 5678",
    accountNumberMasked: "**** **** 5678",
  },
  createdAt: time,
  completedAt: time,
  sourceAccount: account,
  destinationAccount: {
    ...account,
    accountId: "2",
    accountNumberMasked: "**** **** 5678",
    accountNumberLast4: "5678",
  },
  correlationId: "synthetic-support",
};
function page(number = 0, items = [transaction]) {
  return {
    items,
    page: {
      number,
      size: 20,
      totalElements: 21,
      totalPages: 2,
      first: number === 0,
      last: number === 1,
    },
    asOf: time,
  };
}
function mount(
  path: string,
  roles: AuthResponse["user"]["roles"] = ["AUDITOR"],
  userType: "STAFF" | "CUSTOMER" = "STAFF",
) {
  const query = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  const client = createApiClient({ baseUrl: "http://localhost/api/v1" });
  const auth: AuthResponse = {
    user: {
      userId: "24",
      customerId: null,
      userType,
      roles,
      privileges: [],
      displayName: "Synthetic staff",
    },
    session: {
      idleExpiresAt: time,
      absoluteExpiresAt: time,
      csrfToken: "test-only",
      deviceTrusted: false,
    },
    correlationId: "synthetic",
  };
  return render(
    <QueryClientProvider client={query}>
      <MemoryRouter initialEntries={[path]}>
        <V1StaffWorkspace
          auth={auth}
          client={client}
          logout={async () => {}}
          ending={false}
        />
      </MemoryRouter>
    </QueryClientProvider>,
  );
}
it.each(["OPERATIONS", "ADMIN", "AUDITOR"] as const)(
  "allows %s to list, filter, page, open detail and return with filters",
  async (role) => {
    const queries: URLSearchParams[] = [];
    server.use(
      http.get("http://localhost/api/v1/transactions", ({ request }) => {
        const query = new URL(request.url).searchParams;
        queries.push(query);
        return HttpResponse.json(page(Number(query.get("page"))));
      }),
      http.get(`http://localhost/api/v1/transactions/${reference}`, () =>
        HttpResponse.json(transaction),
      ),
    );
    mount("/staff/transactions", [role]);
    await screen.findByRole("link", { name: reference });
    fireEvent.change(screen.getByRole("textbox", { name: "Mã khách hàng" }), {
      target: { value: "2001" },
    });
    fireEvent.change(screen.getByRole("textbox", { name: "Mã tài khoản" }), {
      target: { value: account.accountId },
    });
    fireEvent.click(screen.getByRole("button", { name: "Lọc" }));
    await waitFor(() => expect(queries.at(-1)?.get("customerId")).toBe("2001"));
    expect(queries.at(-1)?.get("accountId")).toBe(account.accountId);
    fireEvent.click(screen.getByRole("button", { name: "Trang sau" }));
    await screen.findByText("Trang 2/2");
    fireEvent.click(screen.getByRole("link", { name: reference }));
    await screen.findByText("synthetic-support");
    expect(
      screen.getByRole("link", { name: "**** **** 1234" }).getAttribute("href"),
    ).toBe(`/staff/accounts/${account.accountId}`);
    fireEvent.click(
      screen.getByRole("link", { name: "Về danh sách giao dịch" }),
    );
    await screen.findByText("Trang 2/2");
    expect(queries.at(-1)?.get("customerId")).toBe("2001");
    expect(queries.every((query) => !query.has("sort"))).toBe(true);
  },
);
it("reads a masked account without requiring owner fullName and links its history", async () => {
  server.use(
    http.get(`http://localhost/api/v1/accounts/${account.accountId}`, () =>
      HttpResponse.json({
        ...account,
        currency: "VND",
        status: "ACTIVE",
        availableBalance: "12345678901234567.89",
        ledgerBalance: "12345678901234567.89",
        asOf: time,
        createdAt: time,
        updatedAt: time,
        owner: { customerId: "2001", status: "ACTIVE" },
      }),
    ),
  );
  mount(`/staff/accounts/${account.accountId}`);
  expect(
    await screen.findAllByText("12.345.678.901.234.567,89 ₫"),
  ).toHaveLength(2);
  expect(
    screen
      .getByRole("link", { name: "Lịch sử tài khoản" })
      .getAttribute("href"),
  ).toBe(`/staff/transactions?accountId=${account.accountId}`);
});
it.each([403, 404])("shows safe HTTP %s detail error", async (status) => {
  server.use(
    http.get(`http://localhost/api/v1/transactions/${reference}`, () =>
      HttpResponse.json(
        {
          status,
          code: status === 403 ? "AUTH_FORBIDDEN" : "TRANSFER_NOT_FOUND",
          detail: "private-details",
        },
        { status },
      ),
    ),
  );
  mount(`/staff/transactions/${reference}`);
  await screen.findByText(
    status === 403
      ? "Bạn không có quyền xem dữ liệu này."
      : "Không tìm thấy dữ liệu trong phạm vi được phép.",
  );
  expect(screen.queryByText("private-details")).toBeNull();
  expect(screen.queryByText("synthetic-support")).toBeNull();
});
it.each([
  "/staff/transactions?direction=DEBIT",
  "/staff/transactions/invalid",
  "/staff/accounts/invalid",
])("rejects invalid URL without a request: %s", async (path) => {
  mount(path);
  await screen.findByRole("alert");
  expect(screen.queryByRole("status")).toBeNull();
});
it.each(["/staff/transactions", "/staff/accounts/1"])(
  "denies mixed customer/staff roles before requests: %s",
  async (path) => {
    mount(path, ["CUSTOMER", "AUDITOR"]);
    await screen.findByText("Bạn không có quyền mở khu vực này.");
    expect(
      screen.queryByRole("link", { name: "Tra soát giao dịch" }),
    ).toBeNull();
  },
);
it("resets page on filter and shows empty state", async () => {
  const requested = vi.fn();
  server.use(
    http.get("http://localhost/api/v1/transactions", ({ request }) => {
      requested(new URL(request.url).searchParams.get("page"));
      return HttpResponse.json(page(0, []));
    }),
  );
  mount("/staff/transactions");
  await screen.findByText("Không có giao dịch phù hợp.");
  fireEvent.change(screen.getByRole("textbox", { name: "Số tiền tối thiểu" }), {
    target: { value: "10" },
  });
  fireEvent.click(screen.getByRole("button", { name: "Lọc" }));
  await waitFor(() => expect(requested).toHaveBeenCalledTimes(2));
  expect(requested.mock.calls.every(([value]) => value === "0")).toBe(true);
});
it("validates UTC, precise amount ranges and allowlists query fields", () => {
  expect(() =>
    staffFilters(
      new URLSearchParams(
        "minAmount=99999999999999999.99&maxAmount=99999999999999999.98",
      ),
    ),
  ).toThrow();
  expect(() =>
    staffFilters(
      new URLSearchParams("from=2026-12-03T00:00:00Z&to=2026-12-02T00:00:00Z"),
    ),
  ).toThrow();
  const query = staffFilters(
    new URLSearchParams(
      "customerId=2001&from=2026-12-01T00:00:00%2B07:00&to=2026-12-03T00:00:00Z&sort=evil&token=secret",
    ),
  );
  expect(query.get("from")).toBe("2026-12-01T00:00:00+07:00");
  expect(query.has("sort")).toBe(false);
  expect(query.has("token")).toBe(false);
});

it.each([
  "/staff/transactions?accountId=2",
  `/staff/transactions/${reference}`,
  "/staff/accounts",
  `/staff/accounts/${account.accountId}`,
])(
  "preserves the v1 staff deep link after session bootstrap: %s",
  async (path) => {
    const auth = authFixture();
    auth.user = {
      ...auth.user,
      userType: "STAFF",
      customerId: null,
      roles: ["AUDITOR"],
    };
    server.use(
      http.get("http://localhost/api/v1/auth/session", () =>
        HttpResponse.json(auth),
      ),
    );
    const session = createV1Session({
      baseUrl: "http://localhost/api/v1",
      onSessionCleared: vi.fn(),
    });
    function CurrentPath() {
      const location = useLocation();
      return <p>{location.pathname + location.search}</p>;
    }
    const view = render(
      <MemoryRouter initialEntries={[path]}>
        <V2AuthFlow
          session={session}
          staffDashboard
          pathFor={(path) => path}
          renderAuthenticated={() => <CurrentPath />}
        />
      </MemoryRouter>,
    );
    try {
      await screen.findByText(path);
    } finally {
      view.unmount();
      session.dispose();
    }
  },
);
