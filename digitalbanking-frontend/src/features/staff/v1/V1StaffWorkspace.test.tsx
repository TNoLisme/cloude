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

function mount(path: string, client: ApiClient, roles = auth.user.roles) {
  const query = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  return render(
    <QueryClientProvider client={query}>
      <MemoryRouter initialEntries={[path]}>
        <V1StaffWorkspace
          auth={{ ...auth, user: { ...auth.user, roles } }}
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
  expect(request).not.toHaveBeenCalled();
});

const approvalDetail = {
  approvalId: "81",
  requestType: "ROLE_CHANGE",
  targetType: "APP_USER",
  targetId: "25",
  status: "APPLIED",
  maker: { userId: "21", displayName: "Maker tổng hợp" },
  checker: { userId: "22", displayName: "Checker tổng hợp" },
  createdAt: "2026-12-01T00:00:00Z",
  decidedAt: "2026-12-02T00:00:00Z",
  appliedAt: "2026-12-02T00:01:00Z",
  decisionNote: "Ghi chú tổng hợp",
  correlationId: "approval-fixture",
  payload: { internal: "hidden-payload" },
  result: { internal: "hidden-result" },
};

it.each(["APPLIED", "PENDING", "APPROVED", "REJECTED", "CANCELLED"])(
  "reads approval metadata for %s without inferring applied or sending writes",
  async (status) => {
    const terminal = status === "APPLIED";
    const fetcher = vi.fn<typeof fetch>(async () =>
      Response.json({
        ...approvalDetail,
        status,
        ...(!terminal && {
          checker: null,
          decidedAt: null,
          appliedAt: null,
          decisionNote: null,
        }),
      }),
    );
    mount(
      "/staff/approvals/81",
      createApiClient({ baseUrl: "/api/v1", fetch: fetcher }),
      ["ADMIN"],
    );
    await screen.findByText(status, { exact: true });
    expect(screen.getByText("Maker tổng hợp · 21")).toBeTruthy();
    expect(screen.getByText("Người quyết định")).toBeTruthy();
    expect(screen.getByText("Quyết định lúc")).toBeTruthy();
    expect(screen.getByText("Áp dụng lúc")).toBeTruthy();
    if (terminal) {
      expect(screen.getByText("Checker tổng hợp · 22")).toBeTruthy();
      expect(screen.getByText("Ghi chú tổng hợp")).toBeTruthy();
    } else {
      expect(screen.queryByText("Checker tổng hợp · 22")).toBeNull();
      expect(screen.getAllByText("—")).toHaveLength(4);
    }
    expect(screen.queryByText("hidden-payload")).toBeNull();
    expect(screen.queryByText("hidden-result")).toBeNull();
    expect(fetcher).toHaveBeenCalledTimes(1);
    expect(fetcher.mock.calls[0][0]).toBe("/api/v1/admin/approvals/81");
    expect(fetcher.mock.calls[0][1]?.method ?? "GET").toBe("GET");
  },
);

it("removes cached approval metadata when refresh loses authorization", async () => {
  const fetcher = vi
    .fn<typeof fetch>()
    .mockResolvedValueOnce(Response.json(approvalDetail))
    .mockResolvedValueOnce(
      Response.json(
        {
          type: "about:blank",
          title: "Forbidden",
          status: 403,
          code: "AUTH_FORBIDDEN",
          detail: "private detail",
          instance: "/admin/approvals/81",
          correlationId: "fixture",
          timestamp: "2026-12-03T00:00:00Z",
          retryable: false,
        },
        { status: 403 },
      ),
    );
  mount(
    "/staff/approvals/81",
    createApiClient({ baseUrl: "/api/v1", fetch: fetcher }),
    ["ADMIN"],
  );
  await screen.findByText("Checker tổng hợp · 22");
  fireEvent.click(screen.getByRole("button", { name: "Cập nhật trạng thái" }));
  await screen.findByText("Bạn không còn quyền xem dữ liệu này.");
  expect(screen.queryByText("Checker tổng hợp · 22")).toBeNull();
  expect(screen.queryByText("Ghi chú tổng hợp")).toBeNull();
  expect(screen.queryByText("private detail")).toBeNull();
  expect(fetcher).toHaveBeenCalledTimes(2);
});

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
it("opens the real-session maker-checker route without preview fixtures", async () => {
  const request = vi.fn().mockResolvedValue({ status: 200, data: auditPage });
  mount("/staff/maker-checker", { request } as unknown as ApiClient, ["ADMIN"]);
  await screen.findByRole("heading", { name: "Maker–checker" });
  expect(request.mock.calls[0][0]).toBe("/admin/approvals");
  expect(
    screen.getByRole("link", { name: "Tạo và duyệt thay đổi" }),
  ).toBeTruthy();
});
it("blocks Auditor direct maker-checker route without requesting data", () => {
  const request = vi.fn();
  mount("/staff/maker-checker", { request } as unknown as ApiClient);
  expect(screen.getByRole("alert").textContent).toContain("không có quyền");
  expect(request).not.toHaveBeenCalled();
});

const openFlag = {
  flagId: "91",
  transferReference: "TXN20261129ABCD1234",
  customerId: "11",
  rule: { code: "LARGE_VALUE_TRANSFER", version: 1, type: "LARGE_VALUE" },
  severity: "HIGH",
  status: "OPEN",
  correlationId: "fixture-only",
  createdAt: auditPage.asOf,
};

function fraudPage(flag = openFlag) {
  return {
    ...auditPage,
    items: [flag],
    page: { ...auditPage.page, totalElements: 1, totalPages: 1 },
  };
}

async function openFraudDetail() {
  expect(
    screen
      .getByRole("link", { name: "Cờ rủi ro" })
      .getAttribute("aria-current"),
  ).toBe("page");
  expect(
    screen
      .getByRole("link", { name: "Bỏ qua điều hướng" })
      .getAttribute("href"),
  ).toBe("#staff-main");
  // Wait cheaply for query data before the expensive accessible-role traversal
  // through AntD controls. The loading state must actually finish first.
  await screen.findByText("#91");
  fireEvent.click(screen.getByRole("button", { name: "#91" }));
}

async function submitFraudDecision(decision: string) {
  fireEvent.click(screen.getByRole("button", { name: "Thẩm định cờ rủi ro" }));
  const dialog = await screen.findByRole("dialog");
  fireEvent.mouseDown(within(dialog).getByRole("combobox"));
  const option = await screen.findByTitle(decision);
  fireEvent.click(option);
  fireEvent.click(
    within(dialog).getByRole("button", { name: "Xác nhận quyết định" }),
  );
}

it.each(["ADMIN", "AUDITOR"] as const)(
  "keeps fraud review read-only for %s",
  async (role) => {
    const fetcher = vi.fn<typeof fetch>(async () => Response.json(fraudPage()));
    mount(
      "/staff/risk",
      createApiClient({ baseUrl: "/api/v1", fetch: fetcher }),
      [role],
    );
    await openFraudDetail();
    expect(
      screen.queryByRole("button", { name: "Thẩm định cờ rủi ro" }),
    ).toBeNull();
    expect(fetcher).toHaveBeenCalledTimes(1);
  },
);

it.each([
  ["ALLOW", "ALLOWED"],
  ["BLOCK", "BLOCKED"],
  ["ESCALATE", "UNDER_REVIEW"],
  ["CLOSE", "CLOSED"],
] as const)(
  "sends one v1 POST for %s and displays %s",
  async (decision, status) => {
    let flag = openFlag;
    const fetcher = vi.fn<typeof fetch>(async (url, options) => {
      if (options?.method !== "POST") return Response.json(fraudPage(flag));
      expect(url).toBe("/api/v1/fraud-flags/91/review");
      const headers = new Headers(options.headers);
      expect(headers.get("X-CSRF-Token")).toBe("test-only");
      expect(headers.has("Idempotency-Key")).toBe(false);
      expect(options.body).toBe(JSON.stringify({ decision }));
      flag = { ...openFlag, status };
      return Response.json({
        ...flag,
        decision,
        reviewedBy: { userId: "24", displayName: "QA staff" },
        reviewedAt: auditPage.asOf,
        notes: "internal value",
      });
    });
    mount(
      "/staff/risk",
      createApiClient({ baseUrl: "/api/v1", fetch: fetcher }),
      ["OPERATIONS"],
    );
    await openFraudDetail();
    await submitFraudDecision(decision);
    await screen.findByText(`Đã ghi nhận quyết định ${decision}.`);
    expect(screen.getByText("QA staff")).toBeTruthy();
    expect(screen.queryByText("internal value")).toBeNull();
    expect(
      !!screen.queryByRole("button", { name: "Thẩm định cờ rủi ro" }),
    ).toBe(decision === "ESCALATE");
    expect(
      fetcher.mock.calls.filter(([, options]) => options?.method === "POST"),
    ).toHaveLength(1);
  },
);

it.each([
  [
    409,
    "FRAUD_FLAG_ALREADY_CLOSED",
    "CLOSED",
    "Trạng thái đọc từ hệ thống: CLOSED.",
  ],
  [
    500,
    "AUDIT_WRITE_FAILED",
    "OPEN",
    "Cờ đã được đọc lại nhưng kết quả gửi vẫn chưa xác định. Chưa thể gửi lại.",
  ],
] as const)(
  "reconciles review HTTP %s using exact reference without replay",
  async (status, code, observed, message) => {
    const fetcher = vi.fn<typeof fetch>(async (url, options) => {
      if (options?.method === "POST") {
        return Response.json(
          {
            type: "about:blank",
            title: "Fixture",
            status,
            detail: "internal",
            instance: "/review",
            code,
            correlationId: "fixture-only",
            timestamp: auditPage.asOf,
            retryable: false,
          },
          { status },
        );
      }
      return Response.json(
        fraudPage(
          String(url).includes("reference=")
            ? { ...openFlag, status: observed }
            : openFlag,
        ),
      );
    });
    mount(
      "/staff/risk",
      createApiClient({ baseUrl: "/api/v1", fetch: fetcher }),
      ["OPERATIONS"],
    );
    await openFraudDetail();
    await submitFraudDecision("BLOCK");
    await screen.findByText(message);
    expect(
      screen.queryByRole("button", { name: "Thẩm định cờ rủi ro" }),
    ).toBeNull();
    expect(
      fetcher.mock.calls.some(([url]) =>
        String(url).includes(`reference=${openFlag.transferReference}`),
      ),
    ).toBe(true);
    expect(
      fetcher.mock.calls.filter(([, options]) => options?.method === "POST"),
    ).toHaveLength(1);
  },
);

it("removes the fraud review action after an authoritative 403", async () => {
  const onForbidden = vi.fn();
  const fetcher = vi.fn<typeof fetch>(async (_url, options) => {
    if (options?.method !== "POST") return Response.json(fraudPage());
    return Response.json(
      {
        type: "about:blank",
        title: "Fixture",
        status: 403,
        detail: "internal",
        instance: "/review",
        code: "AUTH_FORBIDDEN",
        correlationId: "fixture-only",
        timestamp: auditPage.asOf,
        retryable: false,
      },
      { status: 403 },
    );
  });
  mount(
    "/staff/risk",
    createApiClient({ baseUrl: "/api/v1", fetch: fetcher, onForbidden }),
    ["OPERATIONS"],
  );
  await openFraudDetail();
  await submitFraudDecision("BLOCK");
  await screen.findByText("Bạn không có quyền thẩm định cờ rủi ro.");
  expect(onForbidden).toHaveBeenCalledOnce();
  await openFraudDetail();
  expect(
    screen.queryByRole("button", { name: "Thẩm định cờ rủi ro" }),
  ).toBeNull();
  expect(
    fetcher.mock.calls.filter(([, options]) => options?.method === "POST"),
  ).toHaveLength(1);
});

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
    const reference = screen.getByRole("textbox", { name: "Reference" });
    fireEvent.change(reference, {
      target: { value: "TXN538482496MK35UJPYC5V" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Tra cứu" }));
    fireEvent.change(reference, { target: { value: "not-applied" } });
    fireEvent.click(screen.getByRole("button", { name: "Xuất nhật ký" }));
    const dialog = await screen.findByRole("dialog");
    expect(
      within(dialog).getByText(
        "Reference đang áp dụng: TXN538482496MK35UJPYC5V",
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

it("reads only masked profile and accounts for an auditor's exact-ID customer URL", async () => {
  const request = vi.fn(async (path: string) => {
    if (path === "/admin/customers/1")
      return {
        status: 200,
        data: {
          customerId: "1",
          userId: "3",
          fullName: "Q*** S***",
          phoneMasked: "******1234",
          emailMasked: "q***@example.test",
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
  await screen.findByText("Q*** S***");
  expect(request.mock.calls.map(([path]) => path).sort()).toEqual([
    "/admin/customers/1",
    "/admin/customers/1/accounts",
  ]);
});
