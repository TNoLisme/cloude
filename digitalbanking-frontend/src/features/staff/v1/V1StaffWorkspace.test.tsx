// @vitest-environment jsdom
import "../../../test/setup-dom";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import type { AuthResponse } from "../../../shared/auth/contracts";
import { createApiClient, type ApiClient } from "../../../shared/api/client";
import { V1StaffWorkspace } from "./V1StaffWorkspace";

beforeEach(() => {
  const computeStyle = window.getComputedStyle.bind(window);
  // JSDOM does not implement scrollbar pseudo-elements used by the modal portal.
  vi.spyOn(window, "getComputedStyle").mockImplementation((element) =>
    computeStyle(element),
  );
});

afterEach(() => {
  cleanup();
  vi.mocked(window.getComputedStyle).mockRestore();
  if (vi.isMockFunction(HTMLAnchorElement.prototype.click)) {
    vi.mocked(HTMLAnchorElement.prototype.click).mockRestore();
  }
  vi.unstubAllGlobals();
});

const auth: AuthResponse = {
  user: {
    userId: "24",
    customerId: null,
    userType: "STAFF",
    displayName: "QA Auditor",
    roles: ["AUDITOR"],
    privileges: [],
  },
  session: {
    idleExpiresAt: "2026-11-28T10:00:00Z",
    absoluteExpiresAt: "2026-11-28T11:00:00Z",
    csrfToken: "test-only",
    deviceTrusted: false,
  },
  correlationId: "fixture-only",
};

function mount(
  path: string,
  client: ApiClient,
  roles = auth.user.roles,
  privileges = auth.user.privileges,
) {
  const query = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  return render(
    <QueryClientProvider client={query}>
      <MemoryRouter initialEntries={[path]}>
        <V1StaffWorkspace
          auth={{ ...auth, user: { ...auth.user, roles, privileges } }}
          client={client}
          logout={async () => {}}
          ending={false}
        />
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

it("blocks an auditor's direct approval URL without requesting approval data", () => {
  const request = vi.fn();
  mount("/staff/approvals", { request } as unknown as ApiClient);
  expect(screen.getByRole("alert").textContent).toContain(
    "Bạn không có quyền mở khu vực này.",
  );
  expect(screen.queryByRole("link", { name: "Yêu cầu phê duyệt" })).toBeNull();
  expect(screen.queryByRole("link", { name: "Tạo đề xuất" })).toBeNull();
  expect(screen.getByText("Kiểm toán viên")).toBeTruthy();
  expect(
    within(screen.getByRole("navigation")).getAllByRole("link")[0].textContent,
  ).toContain("Nhật ký kiểm toán");
  expect(request).not.toHaveBeenCalled();
});

it.each([
  ["APPLIED", true, true],
  ["REJECTED", true, false],
  ["PENDING", false, false],
] as const)(
  "shows only server decision metadata for a %s limit approval",
  async (status, decided, applied) => {
    const fetcher = vi.fn<typeof fetch>(async () =>
      Response.json({
        approvalId: "8001",
        requestType: "LIMIT_CHANGE",
        targetType: "CUSTOMER",
        targetId: "2001",
        status,
        maker: { userId: "1001", displayName: "QA Maker" },
        checker: decided ? { userId: "1002", displayName: "QA Checker" } : null,
        createdAt: "2026-12-04T10:00:00Z",
        decidedAt: decided ? "2026-12-04T10:05:00Z" : null,
        appliedAt: applied ? "2026-12-04T10:06:00Z" : null,
        correlationId: "qa-approval-detail",
        payload: { reason: "opaque fixture payload" },
        result: { note: "opaque fixture result" },
      }),
    );
    mount(
      "/staff/approvals/8001",
      createApiClient({ baseUrl: "/api/v1", fetch: fetcher }),
      ["OPERATIONS"],
    );
    await screen.findByText(
      applied ? "Đã áp dụng" : decided ? "Đã từ chối" : "Chờ duyệt",
    );
    expect(screen.getByText("QA Maker")).toBeTruthy();
    expect(Boolean(screen.queryByText("QA Checker"))).toBe(decided);
    expect(Boolean(screen.queryByText("Quyết định lúc"))).toBe(decided);
    expect(Boolean(screen.queryByText("Áp dụng lúc"))).toBe(applied);
    expect(screen.queryByText(/opaque fixture/)).toBeNull();
    const decision = screen.getByRole<HTMLButtonElement>("button", {
      name: "Duyệt / từ chối",
    });
    expect(decision.disabled).toBe(true);
    fireEvent.click(decision);
    expect(fetcher).toHaveBeenCalledTimes(1);
    expect(fetcher.mock.calls[0][0]).toBe("/api/v1/admin/approvals/8001");
    expect(fetcher.mock.calls[0][1]?.method).toBe("GET");
  },
);

const auditPage = {
  items: [],
  page: {
    number: 0,
    size: 20,
    totalElements: 0,
    totalPages: 0,
    first: true,
    last: true,
  },
  asOf: "2026-11-29T00:00:00Z",
};

it("does not expose audit export to an Admin with read access", async () => {
  const request = vi.fn().mockResolvedValue({ status: 200, data: auditPage });
  mount("/staff/audit", { request } as unknown as ApiClient, ["ADMIN"]);
  await screen.findByText("Không có bản ghi phù hợp.");
  expect(screen.queryByRole("button", { name: "Xuất nhật ký" })).toBeNull();
  expect(request).toHaveBeenCalledTimes(1);
});

it.each([
  [413, "EXPORT_TOO_LARGE", "Kết quả vượt giới hạn dòng"],
  [403, "AUTH_FORBIDDEN", "Bạn không có quyền xuất nhật ký"],
  [429, "RATE_LIMITED", "Đã đạt giới hạn số lần xuất"],
] as const)(
  "shows export HTTP %s without downloading or retrying",
  async (status, code, message) => {
    const fetcher = vi.fn<typeof fetch>(async (url) => {
      if (!String(url).includes("/audit/export?"))
        return Response.json(auditPage);
      return Response.json(
        {
          type: "about:blank",
          title: "Fixture",
          status,
          code,
          correlationId: "qa-correlation",
          detail: "untrusted server detail",
          instance: "/api/v1/audit/export",
          timestamp: "2026-11-29T00:00:00Z",
          retryable: false,
        },
        {
          status,
          headers: {
            "X-Correlation-ID": "qa-correlation",
            ...(status === 429 ? { "Retry-After": "60" } : {}),
          },
        },
      );
    });
    const client = createApiClient({ baseUrl: "/api/v1", fetch: fetcher });
    mount("/staff/audit", client);
    const reference = screen.getByRole("textbox", { name: "Mã giao dịch" });
    fireEvent.change(reference, {
      target: { value: "TXN538482496MK35UJPYC5V" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Tra cứu" }));
    fireEvent.change(reference, { target: { value: "not-applied" } });
    fireEvent.click(screen.getByRole("button", { name: "Xuất nhật ký" }));
    const dialog = await screen.findByRole("dialog");
    expect(
      within(dialog).getByText(
        "Mã giao dịch đang áp dụng: TXN538482496MK35UJPYC5V",
      ),
    ).toBeTruthy();
    const download = within(dialog).getByRole("button", { name: "Tải tệp" });
    fireEvent.click(download);
    fireEvent.click(download);
    expect(await within(dialog).findByText(new RegExp(message))).toBeTruthy();
    expect(within(dialog).getByText("Mã hỗ trợ qa-correlation")).toBeTruthy();
    expect(within(dialog).queryByText("untrusted server detail")).toBeNull();
    const exports = fetcher.mock.calls.filter(([url]) =>
      String(url).includes("/audit/export?"),
    );
    expect(exports.map(([url]) => url)).toEqual([
      "/api/v1/audit/export?format=CSV&maxRows=10000&reference=TXN538482496MK35UJPYC5V",
    ]);
    if (status === 403 || status === 429) {
      expect(
        (
          within(dialog).getByRole("button", {
            name: "Tải tệp",
          }) as HTMLButtonElement
        ).disabled,
      ).toBe(true);
    }
  },
);

it("hands a successful export to the browser once and releases its object URL", async () => {
  const fetcher = vi.fn<typeof fetch>(async (url) => {
    if (!String(url).includes("/audit/export?"))
      return Response.json(auditPage);
    return new Response('{"auditId":"42"}\n', {
      headers: {
        "Content-Type": "application/x-ndjson",
        "Content-Disposition": 'attachment; filename="audit-fixture.jsonl"',
      },
    });
  });
  const createObjectURL = vi.fn(() => "blob:qa-export");
  const revokeObjectURL = vi.fn();
  vi.stubGlobal(
    "URL",
    class extends URL {
      static createObjectURL = createObjectURL;
      static revokeObjectURL = revokeObjectURL;
    },
  );
  const saved = vi.fn();
  vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(function (
    this: HTMLAnchorElement,
  ) {
    saved(this.download, this.href);
  });

  mount(
    "/staff/audit",
    createApiClient({ baseUrl: "/api/v1", fetch: fetcher }),
  );
  fireEvent.click(screen.getByRole("button", { name: "Xuất nhật ký" }));
  const dialog = await screen.findByRole("dialog");
  fireEvent.click(within(dialog).getByRole("radio", { name: "JSONL" }));
  fireEvent.click(within(dialog).getByRole("button", { name: "Tải tệp" }));
  await screen.findByText("Đã gửi tệp đến trình duyệt để tải xuống.");
  expect(createObjectURL).toHaveBeenCalledTimes(1);
  expect(saved).toHaveBeenCalledExactlyOnceWith(
    "audit-fixture.jsonl",
    "blob:qa-export",
  );
  await waitFor(
    () => expect(revokeObjectURL).toHaveBeenCalledWith("blob:qa-export"),
    { timeout: 2500 },
  );
});

it("reads masked profile and accounts for an auditor's exact-ID customer URL", async () => {
  const request = vi.fn(async (path: string) => {
    if (path === "/admin/customers/1")
      return {
        status: 200,
        data: {
          customerId: "1",
          userId: "10",
          fullName: "S*** P***",
          phoneMasked: null,
          emailMasked: null,
          status: "ACTIVE",
          createdAt: "2026-11-28T00:00:00Z",
          updatedAt: "2026-11-28T00:00:00Z",
        },
      };
    if (path !== "/admin/customers/1/accounts")
      throw new Error(`Unexpected staff read: ${path}`);
    return {
      status: 200,
      data: {
        items: [
          {
            accountId: "2",
            accountNumberMasked: "**** **** 0011",
            accountNumberLast4: "0011",
            currency: "VND",
            status: "ACTIVE",
            availableBalance: "500000.00",
            ledgerBalance: "500000.00",
            asOf: "2026-11-28T00:00:00Z",
          },
        ],
        asOf: "2026-11-28T00:00:00Z",
      },
    };
  });
  mount("/staff/customers/1", { request } as unknown as ApiClient);
  await screen.findByText(/\*\*\*\* \*\*\*\* 0011/);
  expect(await screen.findByText("S*** P***")).toBeTruthy();
  await waitFor(() => expect(request).toHaveBeenCalledTimes(2));
});

it("separates the signed-in maker from independent review and preserves paging", async () => {
  const other = {
    approvalId: "501",
    requestType: "ROLE_CHANGE",
    status: "PENDING",
    targetId: "51",
    targetType: "APP_USER",
    maker: { userId: "52", displayName: "Nhân viên A" },
    createdAt: auditPage.asOf,
    correlationId: "fixture",
  };
  const mine = {
    ...other,
    approvalId: "502",
    maker: { userId: "24", displayName: "Nhân viên B" },
  };
  const target = { ...other, approvalId: "503", targetId: "24" };
  const request = vi.fn(
    async (_path: string, { query }: { query: URLSearchParams }) => {
      const review = query.get("status") === "PENDING";
      const first = query.get("page") === "0";
      return {
        status: 200,
        data: {
          ...auditPage,
          items: query.has("makerId")
            ? [mine]
            : review && first
              ? [mine, target]
              : [other],
          page: { ...auditPage.page, last: !review || !first },
        },
      };
    },
  );
  mount(
    "/staff/approvals",
    { request } as unknown as ApiClient,
    ["ADMIN"],
    ["CHECKER"],
  );
  await screen.findByText(/#501/);
  fireEvent.click(screen.getByRole("button", { name: "Yêu cầu có thể duyệt" }));
  await screen.findByText(/Không có yêu cầu bạn có thể duyệt trên trang này/);
  expect(screen.queryByText(/#50[23]/)).toBeNull();
  fireEvent.click(screen.getByRole("button", { name: "Sau" }));
  await screen.findByText(/#501/);
  fireEvent.click(screen.getByRole("button", { name: "Đề xuất của tôi" }));
  await screen.findByText(/#502/);
  const last = request.mock.calls.at(-1)![1].query;
  expect(last.get("makerId")).toBe("24");
  expect(last.get("page")).toBe("0");
  expect(last.has("status")).toBe(false);
});
