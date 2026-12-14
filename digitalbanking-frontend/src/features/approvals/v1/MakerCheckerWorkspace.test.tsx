// @vitest-environment jsdom
import "../../../test/setup-dom";
import {
  afterAll,
  afterEach,
  beforeAll,
  beforeEach,
  expect,
  it,
  vi,
} from "vitest";
import {
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { setupServer } from "msw/node";
import { http, HttpResponse } from "msw";
import { MakerCheckerWorkspace } from "./MakerCheckerWorkspace";
import { createApiClient } from "../../../shared/api/client";
import {
  makerCheckerHandlers,
  prepareMakerCheckerPreview,
  resetMakerCheckerPreview,
  p2Actors,
} from "../../../mocks/maker-checker-handlers";
const server = setupServer(...makerCheckerHandlers);
beforeAll(() => server.listen({ onUnhandledRequest: "error" }));
beforeEach(() => prepareMakerCheckerPreview());
afterEach(() => {
  cleanup();
  server.resetHandlers();
  resetMakerCheckerPreview();
});
afterAll(() => server.close());
function mount(actor = p2Actors[0]) {
  const client = createApiClient({ baseUrl: "http://localhost/api/v1" });
  const guard = {
    claim: vi.fn(async () => {}),
    clear: vi.fn(async () => {}),
    acknowledge: vi.fn(async () => {}),
    dispose: vi.fn(),
  };
  const query = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  const view = render(
    <QueryClientProvider client={query}>
      <MakerCheckerWorkspace
        actor={actor}
        client={client}
        csrfToken="p2-csrf"
        guardFactory={() => guard}
      />
    </QueryClientProvider>,
  );
  return { ...view, guard, query };
}
function clickButton(label: string) {
  const button = screen.getByText(label).closest("button");
  if (!button || button.disabled)
    throw new Error("Nút chưa sẵn sàng: " + label);
  fireEvent.click(button);
}
function fillLimit() {
  fireEvent.change(
    screen.getByLabelText("Mã khách hàng", { selector: "input" }),
    {
      target: { value: "2001" },
    },
  );
  fireEvent.change(
    screen.getByLabelText("Hạn mức mỗi giao dịch (VND)", { selector: "input" }),
    { target: { value: "5000000" } },
  );
  fireEvent.change(
    screen.getByLabelText("Hạn mức ngày (VND)", { selector: "input" }),
    { target: { value: "20000000" } },
  );
  clickButton("Kiểm tra yêu cầu");
}
it("reviews a limit, locks fields during step-up, then shows server PENDING", async () => {
  mount();
  await screen.findByText("Không có yêu cầu phù hợp.");
  fillLimit();
  expect(screen.getByText("Kiểm tra trước khi gửi")).toBeTruthy();
  expect(screen.getByText("5.000.000 ₫")).toBeTruthy();
  clickButton("Xác nhận gửi");
  await screen.findByText("Xác thực thao tác");
  expect(
    (
      screen.getByLabelText("Mã khách hàng", {
        selector: "input",
      }) as HTMLInputElement
    ).disabled,
  ).toBe(true);
  fireEvent.change(screen.getByLabelText("Mã OTP"), {
    target: { value: "123456" },
  });
  clickButton("Xác thực và tiếp tục");
  await screen.findByText("Trạng thái yêu cầu · Chờ duyệt.");
  await screen.findByText("Yêu cầu #8100");
  expect(
    screen.queryByRole("button", { name: "Kiểm tra quyết định" }),
  ).toBeNull();
  expect(
    screen.queryByLabelText("Mã OTP") as HTMLInputElement | null,
  ).toBeNull();
});
it("requires a fresh successful read and explicit confirmation to acknowledge", async () => {
  const f = mount();
  await screen.findByText("Không có yêu cầu phù hợp.");
  expect(
    (
      screen.getByRole("button", {
        name: "Xác nhận đã đối chiếu",
      }) as HTMLButtonElement
    ).disabled,
  ).toBe(true);
  fireEvent.click(screen.getByRole("button", { name: "Đọc lại để đối chiếu" }));
  const check = await screen.findByRole("checkbox");
  await vi.waitFor(() =>
    expect((check as HTMLInputElement).disabled).toBe(false),
  );
  fireEvent.click(check);
  fireEvent.click(
    screen.getByRole("button", { name: "Xác nhận đã đối chiếu" }),
  );
  await screen.findByText("Đã ghi nhận xác nhận đối chiếu của bạn.");
  expect(f.guard.acknowledge).toHaveBeenCalledOnce();
});
it("does not issue requests or render forms for Auditor", () => {
  mount(p2Actors[3]);
  expect(screen.getByRole("alert").textContent).toContain("không có quyền");
  expect(screen.queryByRole("button", { name: "Kiểm tra yêu cầu" })).toBeNull();
});
it("removes all review/actions after an authoritative 403", async () => {
  const f = mount();
  await screen.findByText("Không có yêu cầu phù hợp.");
  fillLimit();
  server.use(
    http.post("*/api/v1/admin/limits", () =>
      HttpResponse.json(
        {
          type: "about:blank",
          title: "Forbidden",
          detail: "hidden-private",
          instance: "/admin",
          status: 403,
          code: "AUTH_FORBIDDEN",
          correlationId: "fixture",
          timestamp: new Date().toISOString(),
          retryable: false,
        },
        { status: 403 },
      ),
    ),
  );
  clickButton("Xác nhận gửi");
  await screen.findByText(/Bạn không có quyền xử lý đề xuất/);
  expect(screen.queryByText("5.000.000 ₫")).toBeNull();
  expect(screen.queryByText("hidden-private")).toBeNull();
  expect(
    f.query
      .getQueriesData({ queryKey: ["p2"] })
      .every(([, data]) => data === undefined),
  ).toBe(true);
});
it("rejects malformed money before opening review", async () => {
  mount();
  await screen.findByText("Không có yêu cầu phù hợp.");
  fireEvent.change(
    screen.getByLabelText("Mã khách hàng", { selector: "input" }),
    {
      target: { value: "2001" },
    },
  );
  fireEvent.change(
    screen.getByLabelText("Hạn mức mỗi giao dịch (VND)", { selector: "input" }),
    { target: { value: "1.001" } },
  );
  clickButton("Kiểm tra yêu cầu");
  expect(
    within(screen.getByRole("alert")).getByText(/Kiểm tra mã/),
  ).toBeTruthy();
  expect(screen.queryByRole("button", { name: "Xác nhận gửi" })).toBeNull();
});
