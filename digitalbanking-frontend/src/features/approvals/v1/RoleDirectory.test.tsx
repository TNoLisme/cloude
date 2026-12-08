// @vitest-environment jsdom
import "../../../test/setup-dom";
import { afterEach, expect, it, vi } from "vitest";
import {
  cleanup,
  fireEvent,
  render,
  act,
  screen,
  waitFor,
} from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { MemoryRouter } from "react-router-dom";
import type { ApiClient } from "../../../shared/api/client";
import { RoleProposal } from "./RoleApprovalActions";

afterEach(cleanup);
function mount(
  request: ReturnType<typeof vi.fn>,
  query = new QueryClient({ defaultOptions: { queries: { retry: false } } }),
) {
  return render(
    <QueryClientProvider client={query}>
      <MemoryRouter>
        <RoleProposal
          client={{ request } as unknown as ApiClient}
          csrf="synthetic-csrf"
          user={{
            userId: "21",
            customerId: null,
            displayName: "Synthetic Admin",
            userType: "STAFF",
            roles: ["ADMIN"],
            privileges: [],
          }}
        />
      </MemoryRouter>
    </QueryClientProvider>,
  );
}
it("only enables a role proposal for a target returned by the real directory contract", async () => {
  const request = vi.fn(async () => ({
    status: 200,
    data: {
      items: [
        {
          userId: "22",
          roleCodes: ["OPERATIONS"],
          privilegeCodes: [],
          version: 0,
        },
      ],
      hasMore: false,
      nextAfter: null,
    },
  }));
  mount(request);
  const review = screen.getByRole("button", {
    name: "Xem lại đề xuất",
  }) as HTMLButtonElement;
  expect(review.disabled).toBe(true);
  await screen.findByRole("option", { name: "22 · OPERATIONS" });
  fireEvent.change(screen.getByLabelText("Mã người dùng"), {
    target: { value: "22" },
  });
  expect(review.disabled).toBe(false);
  expect(screen.queryByRole("option", { name: /^21/ })).toBeNull();
  expect(screen.queryByRole("option", { name: "CUSTOMER" })).toBeNull();
  expect(request).toHaveBeenCalledWith(
    "/admin/users",
    expect.objectContaining({ query: expect.any(URLSearchParams) }),
  );
  expect(request).toHaveBeenCalledTimes(1);
});
it("clears selection when moving to another server-controlled page", async () => {
  const request = vi.fn(async (_path, options) => ({
    status: 200,
    data:
      options.query.get("after") === "0"
        ? {
            items: [
              {
                userId: "22",
                roleCodes: ["OPERATIONS"],
                privilegeCodes: [],
                version: 0,
              },
            ],
            hasMore: true,
            nextAfter: "22",
          }
        : {
            items: [
              {
                userId: "23",
                roleCodes: ["AUDITOR"],
                privilegeCodes: [],
                version: 0,
              },
            ],
            hasMore: false,
            nextAfter: null,
          },
  }));
  mount(request);
  await screen.findByRole("option", { name: "22 · OPERATIONS" });
  fireEvent.change(screen.getByLabelText("Mã người dùng"), {
    target: { value: "22" },
  });
  fireEvent.click(screen.getByRole("button", { name: "Nhân viên tiếp theo" }));
  await screen.findByRole("option", { name: "23 · AUDITOR" });
  expect(
    (
      screen.getByRole("button", {
        name: "Xem lại đề xuất",
      }) as HTMLButtonElement
    ).disabled,
  ).toBe(true);
  expect(screen.queryByRole("option", { name: "22 · OPERATIONS" })).toBeNull();
  await waitFor(() => expect(request).toHaveBeenCalledTimes(2));
});
it("keeps mutation disabled when the directory is unavailable", async () => {
  const request = vi.fn(async () => {
    throw new Error("synthetic unavailable");
  });
  mount(request);
  await screen.findByText("Không tải được danh sách nhân viên.");
  expect(
    (
      screen.getByRole("button", {
        name: "Xem lại đề xuất",
      }) as HTMLButtonElement
    ).disabled,
  ).toBe(true);
});

it("locks a previously selected target after a failed background refresh", async () => {
  let fail = false;
  const request = vi.fn(async () => {
    if (fail) throw new Error("synthetic directory failure");
    return {
      status: 200,
      data: {
        items: [
          {
            userId: "22",
            roleCodes: ["OPERATIONS"],
            privilegeCodes: [],
            version: 0,
          },
        ],
        hasMore: false,
        nextAfter: null,
      },
    };
  });
  const query = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  mount(request, query);
  await screen.findByRole("option", { name: "22 · OPERATIONS" });
  fireEvent.change(screen.getByLabelText("Mã người dùng"), {
    target: { value: "22" },
  });
  const review = screen.getByRole("button", {
    name: "Xem lại đề xuất",
  }) as HTMLButtonElement;
  expect(review.disabled).toBe(false);
  fail = true;
  await act(async () => {
    await query.refetchQueries({
      queryKey: ["staff-v1", "21", "role-targets", "0"],
    });
  });
  await screen.findByText("Không tải được danh sách nhân viên.");
  expect(review.disabled).toBe(true);
});
