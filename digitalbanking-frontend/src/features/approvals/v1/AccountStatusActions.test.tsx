// @vitest-environment jsdom
import "../../../test/setup-dom";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import {
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import {
  AccountStatusProposal,
  AccountStatusDecision,
} from "./AccountStatusActions";
import { createApiClient } from "../../../shared/api/client";
import type { AuthResponse } from "../../../shared/auth/contracts";
import type { v1ApprovalApi as approvalApi } from "../v2/approval-api";
const user: AuthResponse["user"] = {
  userId: "10",
  displayName: "Synthetic Admin",
  userType: "STAFF",
  roles: ["ADMIN"],
  privileges: ["CHECKER"],
};
const detail: Awaited<ReturnType<typeof approvalApi.detail>> = {
  approvalId: "90",
  requestType: "ACCOUNT_STATUS_CHANGE",
  targetType: "ACCOUNT",
  targetId: "20",
  status: "PENDING",
  maker: { userId: "11", displayName: "Synthetic Maker" },
  createdAt: "2026-12-05T10:00:00Z",
  correlationId: "qa",
  payload: {
    accountId: "20",
    previousStatus: "ACTIVE",
    status: "CLOSED",
    reasonCode: "OPERATIONS",
  },
};
beforeEach(() => {
  const style = window.getComputedStyle.bind(window);
  vi.spyOn(window, "getComputedStyle").mockImplementation((e) => style(e));
});
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});
it("reviews the account target and sends only canonical status/reason to its route", async () => {
  const fetcher = vi.fn<typeof fetch>(async () =>
    Response.json(
      {
        approvalId: "90",
        requestType: "ACCOUNT_STATUS_CHANGE",
        status: "PENDING",
      },
      { status: 201 },
    ),
  );
  render(
    <MemoryRouter>
      <AccountStatusProposal
        user={user}
        client={createApiClient({ baseUrl: "/api/v1", fetch: fetcher })}
        csrf="csrf"
        account={{ accountId: "20", status: "ACTIVE" }}
      />
    </MemoryRouter>,
  );
  fireEvent.change(screen.getByLabelText("Trạng thái đề nghị"), {
    target: { value: "CLOSED" },
  });
  fireEvent.click(screen.getByRole("button", { name: "Đề xuất trạng thái" }));
  const dialog = await screen.findByRole("dialog");
  expect(within(dialog).getByText("Xác nhận đề xuất trạng thái")).toBeTruthy();
  expect(dialog.textContent).toContain("Đang hoạt động → Đã đóng");
  fireEvent.click(within(dialog).getByRole("button", { name: "Xác nhận" }));
  await vi.waitFor(() => expect(fetcher).toHaveBeenCalledTimes(1));
  const [url, options] = fetcher.mock.calls[0];
  expect(url).toContain("/admin/accounts/20/status");
  expect(JSON.parse(String(options?.body))).toEqual({
    status: "CLOSED",
    reasonCode: "OPERATIONS",
  });
  expect(new Headers(options?.headers).get("X-CSRF-Token")).toBe("csrf");
});
it("hides mutations from Auditor, maker and terminal accounts", () => {
  const client = createApiClient({ baseUrl: "/api/v1", fetch: vi.fn() });
  const { rerender } = render(
    <MemoryRouter>
      <AccountStatusProposal
        user={{ ...user, roles: ["AUDITOR"] }}
        client={client}
        csrf="csrf"
        account={{ accountId: "20", status: "ACTIVE" }}
      />
    </MemoryRouter>,
  );
  expect(
    screen.queryByRole("button", { name: "Đề xuất trạng thái" }),
  ).toBeNull();
  rerender(
    <MemoryRouter>
      <AccountStatusProposal
        user={user}
        client={client}
        csrf="csrf"
        account={{ accountId: "20", status: "CLOSED" }}
      />
    </MemoryRouter>,
  );
  expect(screen.getByText("Tài khoản đã đóng, không thể mở lại.")).toBeTruthy();
  rerender(
    <MemoryRouter>
      <AccountStatusDecision
        user={{ ...user, userId: "11" }}
        detail={detail}
        client={client}
        csrf="csrf"
        onRefresh={() => {}}
      />
    </MemoryRouter>,
  );
  expect(screen.queryByRole("button", { name: "Duyệt trạng thái" })).toBeNull();
});
it("rejects mismatched account payload and uses shared decision route", async () => {
  const fetcher = vi.fn<typeof fetch>(async () =>
    Response.json(
      {
        approvalId: "90",
        requestType: "ACCOUNT_STATUS_CHANGE",
        status: "REJECTED",
      },
      { status: 200 },
    ),
  );
  const client = createApiClient({ baseUrl: "/api/v1", fetch: fetcher });
  const { rerender } = render(
    <MemoryRouter>
      <AccountStatusDecision
        user={user}
        detail={{ ...detail, targetId: "21" }}
        client={client}
        csrf="csrf"
        onRefresh={() => {}}
      />
    </MemoryRouter>,
  );
  expect(
    screen.getByText("Đề nghị trạng thái không hợp lệ. Vui lòng tải lại."),
  ).toBeTruthy();
  expect(screen.queryByRole("button", { name: "Duyệt trạng thái" })).toBeNull();
  rerender(
    <MemoryRouter>
      <AccountStatusDecision
        user={user}
        detail={detail}
        client={client}
        csrf="csrf"
        onRefresh={() => {}}
      />
    </MemoryRouter>,
  );
  fireEvent.click(screen.getByRole("button", { name: "Từ chối trạng thái" }));
  const dialog = await screen.findByRole("dialog");
  fireEvent.click(within(dialog).getByRole("button", { name: "Xác nhận" }));
  await vi.waitFor(() => expect(fetcher).toHaveBeenCalledTimes(1));
  expect(fetcher.mock.calls[0][0]).toContain(
    "/admin/account-status/90/approve",
  );
  expect(JSON.parse(String(fetcher.mock.calls[0][1]?.body))).toEqual({
    decision: "REJECT",
  });
});

it("returns focus to the status proposal trigger after cancelling its conditional dialog", async () => {
  const fetcher = vi.fn<typeof fetch>();
  render(
    <MemoryRouter>
      <AccountStatusProposal
        user={user}
        client={createApiClient({ baseUrl: "/api/v1", fetch: fetcher })}
        csrf="csrf"
        account={{ accountId: "20", status: "ACTIVE" }}
      />
    </MemoryRouter>,
  );
  const trigger = screen.getByRole("button", { name: "Đề xuất trạng thái" });
  trigger.focus();
  fireEvent.click(trigger);
  const dialog = await screen.findByRole("dialog");
  const cancel = within(dialog).getByRole("button", { name: "Quay lại" });
  cancel.focus();
  expect(document.activeElement).toBe(cancel);
  fireEvent.click(cancel);
  await vi.waitFor(() => expect(document.activeElement).toBe(trigger));
  expect(fetcher).not.toHaveBeenCalled();
});
