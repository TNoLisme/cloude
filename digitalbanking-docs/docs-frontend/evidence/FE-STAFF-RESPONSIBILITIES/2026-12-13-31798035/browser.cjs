const { chromium } = require(
  require("node:path").resolve(".tmp/ai-v4-tools/node_modules/playwright"),
);
const assert = require("node:assert/strict");
const fs = require("node:fs");
const base = "http://127.0.0.1:5196";
const log = { calls: [], screens: [], errors: [] };
const now = "2026-12-13T02:15:00Z";
const correlationId = "0f8fad5b-d9cb-469f-a165-70867728950e";
const rows = [
  ["101", "11", "23"],
  ["102", "22", "11"],
  ["103", "22", "23"],
].map(([approvalId, makerId, targetId]) => ({
  approvalId,
  maker: { userId: makerId, displayName: "Nhân viên " + makerId },
  targetId,
  requestType: "ROLE_CHANGE",
  targetType: "APP_USER",
  status: "PENDING",
  createdAt: now,
  correlationId,
}));
const list = (items) => ({
  items,
  page: {
    number: 0,
    size: 20,
    totalElements: items.length,
    totalPages: items.length ? 1 : 0,
    first: true,
    last: true,
  },
  asOf: now,
});
(async () => {
  const browser = await chromium.launch({ headless: true });
  log.browser = browser.version();
  try {
    for (const [key, roles, privileges] of [
      ["checker", ["ADMIN"], ["CHECKER"]],
      ["maker", ["OPERATIONS"], []],
      ["auditor", ["AUDITOR"], []],
    ]) {
      const page = await browser.newPage({
        serviceWorkers: "block",
        viewport: { width: 1440, height: 980 },
      });
      page.on("pageerror", (err) => log.errors.push(err.message));
      await page.route(
        (url) => url.pathname.startsWith("/api/"),
        async (route) => {
          const {
            pathname,
            searchParams: q,
            search,
          } = new URL(route.request().url());
          const method = route.request().method();
          log.calls.push({ key, method, path: pathname + search });
          if (method !== "GET") return route.abort();
          const path = pathname.slice("/api/v1".length);
          let data;
          if (path === "/auth/session")
            data = {
              user: {
                userId: "11",
                customerId: null,
                userType: "STAFF",
                roles,
                privileges,
                displayName: "Nhân viên 11",
              },
              session: {
                idleExpiresAt: new Date(Date.now() + 1800000).toISOString(),
                absoluteExpiresAt: new Date(
                  Date.now() + 28800000,
                ).toISOString(),
                deviceTrusted: true,
                csrfToken: "synthetic",
              },
              correlationId,
            };
          if (path === "/admin/approvals")
            data = list(
              rows.filter(
                (row) =>
                  key === "checker" &&
                  (!q.has("makerId") ||
                    q.get("makerId") === row.maker.userId) &&
                  (!q.has("status") || q.get("status") === row.status),
              ),
            );
          if (path.startsWith("/admin/approvals/") && key === "checker") {
            const row = rows.find((x) => path.endsWith("/" + x.approvalId));
            if (row)
              data = {
                ...row,
                payload: {
                  targetUserId: row.targetId,
                  operation: "ASSIGN_ROLE",
                  roleCode: "OPERATIONS",
                },
              };
          }
          if (path === "/audit") data = list([]);
          await route.fulfill({
            status: data ? 200 : 503,
            json: data ?? {
              code: "SERVICE_UNAVAILABLE",
              status: 503,
              title: "No fixture",
              timestamp: now,
              correlationId,
              retryable: false,
            },
          });
        },
      );
      const byText = (text) => page.getByText(text, { exact: true });
      const button = (name) => page.getByRole("button", { name, exact: true });
      const shot = async (name, width) => {
        await page.setViewportSize({ width, height: 980 });
        await page.screenshot({
          path: __dirname + "/" + name + "-" + width + ".png",
          fullPage: true,
          animations: "disabled",
        });
        const overflow = await page.evaluate(
          () => document.documentElement.scrollWidth > innerWidth,
        );
        log.screens.push({ name, width, overflow });
        assert.equal(overflow, false);
      };
      await page.goto(
        base + (key === "auditor" ? "/staff/audit" : "/staff/approvals"),
      );
      if (key === "checker") {
        await byText("Quản trị viên").waitFor();
        await button("Yêu cầu có thể duyệt").click();
        await page.getByRole("link", { name: /#103/ }).waitFor();
        assert.equal(
          await page.getByRole("link", { name: /#10[12]/ }).count(),
          0,
        );
        for (const width of [1440, 768, 360]) await shot(key, width);
        await page.getByRole("link", { name: /#103/ }).click();
        await button("Phê duyệt").waitFor();
        await button("Về danh sách").click();
        await button("Đề xuất của tôi").click();
        await page.getByRole("link", { name: /#101/ }).click();
        await page.getByText(/Bạn là người tạo đề xuất/).waitFor();
        assert(await button("Duyệt / từ chối").isDisabled());
        await shot("own", 768);
        await button("Về danh sách").click();
        await button("Tất cả yêu cầu").click();
        await page.getByRole("link", { name: /#102/ }).click();
        await page.getByText(/Bạn là người được thay đổi quyền/).waitFor();
        assert(await button("Duyệt / từ chối").isDisabled());
      } else if (key === "maker") {
        await byText("Vận hành").waitFor();
        await page.getByRole("link", { name: "Tạo đề xuất" }).click();
        await byText("Không có yêu cầu phù hợp.").waitFor();
        assert.equal(await button("Yêu cầu có thể duyệt").count(), 0);
        await shot(key, 1440);
        await shot(key, 360);
      } else {
        await byText("Kiểm toán viên").waitFor();
        await button("Xuất nhật ký").waitFor();
        assert.equal(
          await page.locator("nav a").first().getAttribute("href"),
          "/staff/audit",
        );
        assert.equal(
          await page
            .getByRole("link", {
              name: /Tạo đề xuất|Quản trị vai trò|Yêu cầu phê duyệt/,
            })
            .count(),
          0,
        );
        await shot(key, 1440);
        await shot(key, 360);
        await page.goto(base + "/staff/approvals");
        await byText("Bạn không có quyền mở khu vực này.").waitFor();
      }
      await page.close();
    }
    assert(
      log.calls.every(
        (c) =>
          c.method === "GET" &&
          !(c.key === "auditor" && c.path.includes("/admin/approvals")),
      ),
    );
    assert(log.calls.some((c) => c.path.includes("makerId=11")));
    assert(log.calls.some((c) => c.path.includes("status=PENDING")));
    assert.deepEqual(log.errors, []);
    log.pass = true;
  } finally {
    fs.writeFileSync(__dirname + "/browser.json", JSON.stringify(log, null, 2));
    await browser.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
