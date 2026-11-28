// @vitest-environment jsdom
import "../../../test/setup-dom";
import { afterEach, expect, it, vi } from "vitest";
import { cleanup, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import type { AuthResponse } from "../../../shared/auth/contracts";
import type { ApiClient } from "../../../shared/api/client";
import { V1StaffWorkspace } from "./V1StaffWorkspace";

afterEach(cleanup);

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

function mount(path: string, client: ApiClient) {
  const query = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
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

it("blocks an auditor's direct approval URL without requesting approval data", () => {
  const request = vi.fn();
  mount("/staff/approvals", { request } as unknown as ApiClient);
  expect(screen.getByRole("alert").textContent).toContain(
    "Bạn không có quyền mở khu vực này.",
  );
  expect(screen.queryByRole("link", { name: "Yêu cầu phê duyệt" })).toBeNull();
  expect(request).not.toHaveBeenCalled();
});

it("reads only masked accounts for an auditor's exact-ID customer URL", async () => {
  const request = vi.fn(async (path: string) => {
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
  expect(screen.queryByRole("heading", { name: "Hồ sơ" })).toBeNull();
  await waitFor(() => expect(request).toHaveBeenCalledTimes(1));
});
