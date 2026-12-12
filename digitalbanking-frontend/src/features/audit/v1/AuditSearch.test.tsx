// @vitest-environment jsdom
import "../../../test/setup-dom";
import { afterAll, afterEach, beforeAll, expect, it } from "vitest";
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
import { http, HttpResponse } from "msw";
import { setupServer } from "msw/node";
import { createApiClient } from "../../../shared/api/client";
import { authFixture } from "../../../mocks/fixtures";
import { V1StaffWorkspace } from "../../staff/v1/V1StaffWorkspace";
import { auditFilterQuery } from "./audit-search-api";

const server = setupServer();
beforeAll(() => server.listen({ onUnhandledRequest: "error" }));
afterEach(() => {
  cleanup();
  server.resetHandlers();
});
afterAll(() => server.close());
const time = "2026-12-03T01:00:00Z";
const record = {
  auditId: "7001",
  occurredAt: time,
  recordedAt: time,
  actor: { type: "USER", userId: "9007199254740993", role: "OPERATIONS" },
  action: "TRANSFER_COMPLETED",
  entity: { type: "TRANSFER", id: "TXN20261203ABCDEFGH" },
  correlationId: "synthetic-trace",
  outcome: "SUCCESS",
  recordHash: "synthetic-record-hash",
  prevHash: "synthetic-prev-hash",
  hashVersion: 1,
  requestId: "synthetic-request",
  beforeState: { secret: "DO-NOT-RENDER" },
  clientInfo: { userAgent: "DO-NOT-RENDER" },
};
const page = (number = 0, items = [record]) => ({
  items,
  asOf: time,
  page: {
    number,
    size: 20,
    totalElements: 21,
    totalPages: 2,
    first: number === 0,
    last: number === 1,
  },
});
function mount(path = "/staff/audit", roles = ["AUDITOR"]) {
  const query = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  return render(
    <QueryClientProvider client={query}>
      <MemoryRouter initialEntries={[path]}>
        <V1StaffWorkspace
          auth={{
            ...authFixture(),
            user: {
              ...authFixture().user,
              userId: "24",
              userType: "STAFF",
              roles: roles as ("AUDITOR" | "ADMIN" | "OPERATIONS")[],
            },
          }}
          client={createApiClient({ baseUrl: "http://localhost/api/v1" })}
          logout={async () => {}}
          ending={false}
        />
      </MemoryRouter>
    </QueryClientProvider>,
  );
}
const change = (name: string, value: string) =>
  fireEvent.change(screen.getByLabelText(name), { target: { value } });
it("applies all filters only on submit, resets page/size and exports the applied snapshot", async () => {
  const reads: URL[] = [];
  let exported: URL | undefined;
  server.use(
    http.get("http://localhost/api/v1/audit", ({ request }) => {
      const url = new URL(request.url);
      reads.push(url);
      return HttpResponse.json(page(Number(url.searchParams.get("page"))));
    }),
    http.get("http://localhost/api/v1/audit/export", ({ request }) => {
      exported = new URL(request.url);
      return HttpResponse.json(
        {
          status: 413,
          title: "Fixture",
          code: "EXPORT_TOO_LARGE",
          type: "about:blank",
          detail: "private",
          instance: "/audit/export",
          correlationId: "test",
          timestamp: time,
          retryable: false,
        },
        { status: 413 },
      );
    }),
  );
  mount();
  await screen.findByRole("link", { name: "#7001" }, { timeout: 5000 });
  fireEvent.click(screen.getByRole("button", { name: "Sau" }));
  await screen.findByText("Trang 2");
  await waitFor(() => expect(reads.at(-1)?.searchParams.get("page")).toBe("1"));
  change("Mã giao dịch", record.entity.id);
  change("Mã truy vết", record.correlationId);
  change("Mã người thực hiện", record.actor.userId);
  change("Hành động", record.action);
  change("Loại chủ thể", "USER");
  change("Loại đối tượng", "TRANSFER");
  change("Mã đối tượng", record.entity.id);
  change("Kết quả", "SUCCESS");
  change("Từ (UTC, bao gồm)", "2026-12-03T01:00");
  change("Đến (UTC, không bao gồm)", "2026-12-04T01:00");
  expect(reads).toHaveLength(2);
  fireEvent.click(screen.getByRole("button", { name: "Tra cứu" }));
  await waitFor(() => expect(reads).toHaveLength(3));
  const expected = {
    reference: record.entity.id,
    correlationId: record.correlationId,
    actorUserId: record.actor.userId,
    actorType: "USER",
    action: record.action,
    entityType: "TRANSFER",
    entityId: record.entity.id,
    outcome: "SUCCESS",
    from: "2026-12-03T01:00:00.000Z",
    to: "2026-12-04T01:00:00.000Z",
    page: "0",
    size: "20",
  };
  expect(Object.fromEntries(reads[2].searchParams)).toEqual(expected);
  change("Mã truy vết", "unapplied");
  fireEvent.click(screen.getByRole("button", { name: "Xuất nhật ký" }));
  const dialog = await screen.findByRole("dialog");
  expect(
    within(dialog).getByText(`Mã truy vết: ${record.correlationId}`),
  ).toBeTruthy();
  fireEvent.click(within(dialog).getByRole("button", { name: "Tải tệp" }));
  await within(dialog).findByText(/Kết quả vượt giới hạn dòng/);
  const filters = Object.fromEntries(
    Object.entries(expected).filter(
      ([key]) => key !== "page" && key !== "size",
    ),
  );
  expect(Object.fromEntries(exported!.searchParams)).toEqual({
    ...filters,
    format: "CSV",
    maxRows: "10000",
  });
  fireEvent.click(within(dialog).getByRole("button", { name: "Đóng" }));
  change("Số dòng mỗi trang", "50");
  await waitFor(() =>
    expect(reads.at(-1)?.searchParams.get("size")).toBe("50"),
  );
  fireEvent.click(screen.getByRole("button", { name: "Xóa bộ lọc" }));
  await waitFor(() =>
    expect(Object.fromEntries(reads.at(-1)!.searchParams)).toEqual({
      page: "0",
      size: "50",
    }),
  );
});
it.each([
  ["Mã người thực hiện", "01"],
  ["Mã giao dịch", "bad"],
  ["Từ (UTC, bao gồm)", "2026-12-05T01:00"],
])("blocks invalid %s before requesting", async (label, value) => {
  let calls = 0;
  server.use(
    http.get("http://localhost/api/v1/audit", () => {
      calls++;
      return HttpResponse.json(page());
    }),
  );
  mount();
  await screen.findByRole("link", { name: "#7001" }, { timeout: 5000 });
  change(label, value);
  if (label.startsWith("Từ"))
    change("Đến (UTC, không bao gồm)", "2026-12-04T01:00");
  fireEvent.click(screen.getByRole("button", { name: "Tra cứu" }));
  expect(screen.getByRole("alert").textContent).toContain(
    "Bộ lọc không hợp lệ",
  );
  expect(calls).toBe(1);
});
it("renders only allowed detail metadata including chain fields", async () => {
  server.use(
    http.get("http://localhost/api/v1/audit/7001", () =>
      HttpResponse.json(record),
    ),
  );
  mount("/staff/audit/7001");
  await screen.findByText(record.recordHash);
  expect(screen.getByText(record.action)).toBeTruthy();
  for (const value of [record.prevHash, record.requestId, record.correlationId])
    expect(screen.getByText(value)).toBeTruthy();
  expect(
    screen.getByText(/Người dùng · 9007199254740993 · Vận hành/),
  ).toBeTruthy();
  expect(screen.queryByText("DO-NOT-RENDER")).toBeNull();
});
it.each([403, 404, 503])(
  "handles detail HTTP %s with safe feedback",
  async (status) => {
    server.use(
      http.get("http://localhost/api/v1/audit/7001", () =>
        HttpResponse.json(
          {
            status,
            type: "about:blank",
            title: "Fixture",
            detail: "DO-NOT-RENDER",
            instance: "/audit/7001",
            code: status === 403 ? "AUTH_FORBIDDEN" : "UNAVAILABLE",
            correlationId: "synthetic-support",
            timestamp: time,
            retryable: false,
          },
          { status, headers: { "X-Correlation-ID": "synthetic-support" } },
        ),
      ),
    );
    mount("/staff/audit/7001");
    await screen.findByRole("alert");
    expect(screen.getByText("Mã hỗ trợ synthetic-support")).toBeTruthy();
    expect(screen.queryByText("DO-NOT-RENDER")).toBeNull();
    expect(screen.queryByText(record.recordHash)).toBeNull();
  },
);
it("shows empty results and hides export for operations", async () => {
  server.use(
    http.get("http://localhost/api/v1/audit", () =>
      HttpResponse.json(page(0, [])),
    ),
  );
  mount("/staff/audit", ["OPERATIONS"]);
  await screen.findByText("Không có bản ghi phù hợp.");
  expect(screen.queryByRole("button", { name: "Xuất nhật ký" })).toBeNull();
});
it.each([
  { actorUserId: "90071992547409930x" },
  { action: "a".repeat(65) },
  { correlationId: "a".repeat(65) },
  { entityType: "a".repeat(33) },
  { entityId: "a".repeat(65) },
  { from: "invalid" },
])("rejects invalid wire filter %j", (filters) => {
  expect(() => auditFilterQuery(filters)).toThrow();
});

it("removes previous results after a forbidden search and does not retry automatically", async () => {
  let calls = 0;
  server.use(
    http.get("http://localhost/api/v1/audit", () => {
      calls++;
      return calls === 1
        ? HttpResponse.json(page())
        : HttpResponse.json(
            {
              status: 403,
              type: "about:blank",
              title: "Fixture",
              detail: "DO-NOT-RENDER",
              instance: "/audit",
              code: "AUTH_FORBIDDEN",
              correlationId: "synthetic-support",
              timestamp: time,
              retryable: false,
            },
            { status: 403 },
          );
    }),
  );
  mount();
  await screen.findByRole("link", { name: "#7001" }, { timeout: 5000 });
  change("Mã truy vết", "forbidden");
  fireEvent.click(screen.getByRole("button", { name: "Tra cứu" }));
  await screen.findByRole("alert");
  expect(screen.queryByRole("link", { name: "#7001" })).toBeNull();
  expect(screen.queryByRole("button", { name: "Xuất nhật ký" })).toBeNull();
  expect(screen.queryByRole("button", { name: "Thử lại" })).toBeNull();
  expect(calls).toBe(2);
});
it("rejects an invalid detail ID without requesting it", () => {
  mount("/staff/audit/01");
  expect(screen.getByRole("alert").textContent).toContain(
    "Mã bản ghi không hợp lệ.",
  );
});

it("removes cached result navigation when opening a forbidden detail", async () => {
  server.use(
    http.get("http://localhost/api/v1/audit", () => HttpResponse.json(page())),
    http.get("http://localhost/api/v1/audit/7001", () =>
      HttpResponse.json(
        {
          status: 403,
          type: "about:blank",
          title: "Fixture",
          code: "AUTH_FORBIDDEN",
          detail: "DO-NOT-RENDER",
          instance: "/audit/7001",
          correlationId: "synthetic-support",
          timestamp: time,
          retryable: false,
        },
        { status: 403 },
      ),
    ),
  );
  mount();
  await screen.findByText("Chuyển tiền thành công", { selector: "strong" });
  fireEvent.click(screen.getByRole("link", { name: "#7001" }));
  await screen.findByText("Bạn không còn quyền xem dữ liệu này.");
  expect(screen.queryByRole("heading", { name: "Kết quả tra cứu" })).toBeNull();
  expect(screen.queryByText(record.action)).toBeNull();
  expect(screen.queryByText("Chuyển tiền thành công")).toBeNull();
  expect(screen.queryByText(record.recordHash)).toBeNull();
});

it("restores applied audit filters from the URL on mount", async () => {
  const reads: URL[] = [];
  server.use(
    http.get("http://localhost/api/v1/audit", ({ request }) => {
      reads.push(new URL(request.url));
      return HttpResponse.json(page());
    }),
  );
  mount(
    "/staff/audit?correlationId=synthetic-trace&actorUserId=9007199254740993",
  );
  await screen.findByText("Chuyển tiền thành công", { selector: "strong" });
  expect(screen.getByRole("link", { name: "#7001" })).toBeTruthy();
  expect(reads[0].searchParams.get("correlationId")).toBe("synthetic-trace");
  expect((screen.getByLabelText("Mã truy vết") as HTMLInputElement).value).toBe(
    "synthetic-trace",
  );
});
