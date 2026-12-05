// @vitest-environment jsdom
import "../../../test/setup-dom";
import { afterEach, expect, it, vi } from "vitest";
import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
} from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { createApiClient } from "../../../shared/api/client";
import {
  createTransferRecoveryGate,
  TRANSFER_REVIEW_FLAG,
} from "./transfer-recovery";
import { TransferRecoveryView } from "./TransferRecoveryView";

afterEach(cleanup);

it("respects a valid Retry-After across reference edits without retrying automatically", async () => {
  const problem = {
    type: "https://fixture.invalid/problem",
    title: "Rate limited",
    detail: "Fixture",
    instance: "/api/v1/transfers/reference",
    code: "RATE_LIMITED",
    status: 429,
    retryable: true,
    correlationId: "fixture",
    timestamp: "2026-11-28T00:00:00Z",
  };
  const fetcher = vi.fn<typeof fetch>().mockResolvedValue(
    Response.json(problem, {
      status: 429,
      headers: { "Retry-After": "60" },
    }),
  );
  const { gate } = setup(fetcher);
  fireEvent.click(screen.getByRole("button", { name: "Kiểm tra trạng thái" }));
  expect(await screen.findByText(/Có thể kiểm tra lại sau/)).toBeTruthy();
  fireEvent.change(screen.getByLabelText("Mã giao dịch"), {
    target: { value: "TXN20261128ZZZZZZZZ" },
  });
  expect(
    (
      screen.getByRole("button", {
        name: "Kiểm tra trạng thái",
      }) as HTMLButtonElement
    ).disabled,
  ).toBe(true);
  expect(fetcher).toHaveBeenCalledTimes(1);
  expect(gate.read()).toBe("review-required");
});
const ref = "TXN20261128ABCDEFGH";
const payload = (status: string) => ({
  reference: ref,
  status,
  amount: "150000.00",
  currency: "VND",
  correlationId: "fixture",
  sourceAccount: {
    accountId: "1",
    accountNumberMasked: "**** **** 1111",
    accountNumberLast4: "1111",
  },
  destinationAccount: {
    accountId: "2",
    accountNumberMasked: "**** **** 2222",
    accountNumberLast4: "2222",
  },
  createdAt: "2026-11-28T01:00:00Z",
});
function setup(fetcher: typeof fetch) {
  const memory = new Map([[TRANSFER_REVIEW_FLAG, "1"]]);
  const gate = createTransferRecoveryGate({
    storage: () => ({
      getItem: (key) => memory.get(key) ?? null,
      setItem: (key, value) => {
        memory.set(key, value);
      },
      removeItem: (key) => {
        memory.delete(key);
      },
    }),
    exclusive: async (operation) => operation(),
  });
  const client = createApiClient({ baseUrl: "/api/v1", fetch: fetcher });
  render(
    <MemoryRouter>
      <TransferRecoveryView client={client} gate={gate} />
    </MemoryRouter>,
  );
  fireEvent.change(screen.getByLabelText("Mã giao dịch"), {
    target: { value: ref },
  });
  return { gate };
}
it("queries only existing GET by reference; PENDING keeps the warning and blocks acknowledgement", async () => {
  const fetcher = vi
    .fn<typeof fetch>()
    .mockResolvedValue(Response.json(payload("PENDING")));
  const { gate } = setup(fetcher);
  fireEvent.click(screen.getByRole("button", { name: "Kiểm tra trạng thái" }));
  expect(
    await screen.findByText("Đang xử lý — tiếp tục đối chiếu"),
  ).toBeTruthy();
  expect(gate.read()).toBe("review-required");
  expect((screen.getByRole("checkbox") as HTMLInputElement).disabled).toBe(
    true,
  );
  expect(
    fetcher.mock.calls.map(([url, options]) => [String(url), options?.method]),
  ).toEqual([[`/api/v1/transfers/${ref}`, "GET"]]);
  expect(
    screen
      .getByRole("link", { name: "Mở lịch sử giao dịch" })
      .getAttribute("href"),
  ).toBe("/customer/history");
});
it("does not infer an old attempt from an arbitrary terminal lookup after reload; manual acknowledgement is explicit", async () => {
  const { gate } = setup(
    vi
      .fn<typeof fetch>()
      .mockResolvedValue(Response.json(payload("COMPLETED"))),
  );
  fireEvent.click(screen.getByRole("button", { name: "Kiểm tra trạng thái" }));
  expect(await screen.findByText("Hoàn tất")).toBeTruthy();
  expect(gate.read()).toBe("review-required");
  const finish = screen.getByRole("button", { name: "Kết thúc đối chiếu" });
  expect((finish as HTMLButtonElement).disabled).toBe(true);
  fireEvent.click(screen.getByRole("checkbox"));
  fireEvent.click(finish);
  expect(await screen.findByText("Hoàn tất")).toBeTruthy();
  expect(gate.read()).toBe("clear");
});
it("keeps a missing transfer uncertain rather than interpreting 404 as a failed submission", async () => {
  const problem = {
    type: "https://fixture.invalid/problem",
    title: "Not found",
    detail: "Fixture",
    instance: "/api/v1/transfers/" + ref,
    code: "TRANSFER_NOT_FOUND",
    status: 404,
    retryable: false,
    correlationId: "fixture",
    timestamp: "2026-11-28T00:00:00Z",
  };
  const { gate } = setup(
    vi
      .fn<typeof fetch>()
      .mockResolvedValue(Response.json(problem, { status: 404 })),
  );
  fireEvent.click(screen.getByRole("button", { name: "Kiểm tra trạng thái" }));
  expect(
    await screen.findByText(
      /Điều đó không chứng minh yêu cầu trước chưa được thực hiện/,
    ),
  ).toBeTruthy();
  expect(gate.read()).toBe("review-required");
  expect(screen.queryByText("Thất bại")).toBeNull();
});
it("ignores stale terminal GET when the reference input changes", async () => {
  let complete!: (response: Response) => void;
  const { gate } = setup(
    vi.fn<typeof fetch>().mockImplementation(
      () =>
        new Promise((resolve) => {
          complete = resolve;
        }),
    ),
  );
  fireEvent.click(screen.getByRole("button", { name: "Kiểm tra trạng thái" }));
  fireEvent.change(screen.getByLabelText("Mã giao dịch"), {
    target: { value: "TXN20261128ZZZZZZZZ" },
  });
  await act(async () => {
    complete(Response.json(payload("COMPLETED")));
  });
  expect(screen.queryByText("Hoàn tất")).toBeNull();
  expect(gate.read()).toBe("review-required");
});
