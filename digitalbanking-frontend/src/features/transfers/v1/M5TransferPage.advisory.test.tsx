// @vitest-environment jsdom
import { afterEach, expect, it, vi } from "vitest";
import { cleanup, fireEvent, screen, waitFor } from "@testing-library/react";
import { openTransferReview } from "./M5TransferPage.test-fixture";

const scenario = {
  status: "WARNING",
  warningLevel: "YELLOW",
  reasons: [],
  correlationId: "fixture",
  caseCode: "C2",
  questionCode: "SECOND_TRANSFER_ESCALATION",
};
afterEach(() => {
  cleanup();
  vi.unstubAllEnvs();
});
async function setup(enabled: boolean, checkNumbers = false) {
  vi.stubEnv("VITE_ADVISORY_SCENARIOS", enabled ? "true" : "false");
  const fetcher = vi
    .fn<typeof fetch>()
    .mockImplementation(async () => Response.json(scenario));
  await openTransferReview(fetcher, checkNumbers);
  return fetcher;
}

it("keeps the two owner selectors independent and masks them again on review", async () => {
  await setup(false, true);
  expect(document.body.textContent).not.toContain("00000000300");
  expect(screen.getByText("Xem lại giao dịch")).toBeTruthy();
});
it("flag off renders no advisory and does not request it", async () => {
  const fetcher = await setup(false);
  expect(screen.getByText("Xác nhận chuyển tiền")).toBeTruthy();
  expect(screen.queryByText(/đang kiểm tra thông tin giao dịch/i)).toBeNull();
  expect(fetcher).not.toHaveBeenCalled();
});

it("flag on suppresses repeated prompt for same draft and resets on amount and destination changes", async () => {
  const fetcher = await setup(true);
  expect(await screen.findByText(/chuyển thêm tiền để nhận lại/i)).toBeTruthy();
  fireEvent.click(screen.getByLabelText("Có"));
  fireEvent.click(screen.getByText("Sửa thông tin"));
  fireEvent.click(screen.getByText("Tiếp tục"));
  await waitFor(() =>
    expect(fetcher.mock.calls.length).toBeGreaterThanOrEqual(2),
  );
  expect(
    await screen.findByText(/hãy kiểm tra yêu cầu chuyển thêm/i),
  ).toBeTruthy();
  expect(screen.queryByText(/chuyển thêm tiền để nhận lại/i)).toBeNull();
  expect(screen.queryByText(/kênh liên hệ độc lập/i)).toBeNull();
  fireEvent.click(screen.getByText("Sửa thông tin"));
  fireEvent.change(screen.getByLabelText("Số tiền (VND)"), {
    target: { value: "7000" },
  });
  fireEvent.click(screen.getByText("Tiếp tục"));
  expect(await screen.findByText(/chuyển thêm tiền để nhận lại/i)).toBeTruthy();
  fireEvent.click(screen.getByText("Sửa thông tin"));
  fireEvent.change(screen.getByLabelText("Tài khoản nhận"), {
    target: { value: "3003" },
  });
  fireEvent.click(screen.getByText("Tiếp tục"));
  expect(await screen.findByText(/chuyển thêm tiền để nhận lại/i)).toBeTruthy();
});
