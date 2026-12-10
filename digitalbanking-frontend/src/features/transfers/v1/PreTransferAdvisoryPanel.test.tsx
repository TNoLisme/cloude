// @vitest-environment jsdom
import "../../../test/setup-dom";
import { afterEach, expect, it, vi } from "vitest";
import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { createApiClient } from "../../../shared/api/client";
import {
  PreTransferAdvisoryPanel,
  advisoryTimeoutMs,
  responseSchemaV2,
  responseSchemaV3,
  responseSchemaV4,
  type AdvisoryMemory,
} from "./PreTransferAdvisoryPanel";

const draft = {
  sourceAccountId: "3001",
  destination: { accountId: "3002" },
  amount: "6000.00",
  currency: "VND" as const,
  description: "private text",
};
const response = (
  caseCode: string | null,
  questionCode: string | null = null,
  status = caseCode ? "WARNING" : "NO_WARNING",
  warningLevel: "NONE" | "YELLOW" | "RED" = status === "WARNING"
    ? "YELLOW"
    : "NONE",
  reasons: string[] = [],
) =>
  Response.json({
    status,
    warningLevel,
    reasons,
    correlationId: "fixture",
    caseCode,
    questionCode,
  });
const client = (fetcher: typeof fetch) =>
  createApiClient({ baseUrl: "/api/v1", fetch: fetcher });
afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

it("validates burst only in the scenarios-v3 response schema", () => {
  const burst = {
    status: "WARNING",
    reasons: ["UNUSUAL_TRANSFER_BURST"],
    correlationId: "fixture",
    caseCode: null,
    questionCode: null,
    reviewRecommended: false,
  };
  expect(responseSchemaV3.safeParse(burst).success).toBe(true);
  expect(responseSchemaV2.safeParse(burst).success).toBe(false);
});

it.each([
  ["C1", /đối chiếu tên/i],
  ["C3", /đối chiếu tổng tiền/i],
  ["C4", /đối chiếu số tiền/i],
])(
  "renders rule-only banner for %s without question",
  async (scenario, text) => {
    const fetcher = vi.fn<typeof fetch>().mockResolvedValue(response(scenario));
    render(
      <PreTransferAdvisoryPanel
        client={client(fetcher)}
        csrfToken="fixture"
        draft={draft}
      />,
    );
    expect(await screen.findByText(text)).toBeTruthy();
    expect(screen.queryByRole("group")).toBeNull();
    await waitFor(() => expect(fetcher).toHaveBeenCalledTimes(1));
    const options = fetcher.mock.calls[0][1]!;
    expect(new Headers(options.headers).get("X-Advisory-Capability")).toBe(
      "scenarios-v4",
    );
    expect(JSON.parse(String(options.body))).not.toHaveProperty("description");
    expect(JSON.parse(String(options.body)).includeClassifier).toBe(true);
  },
);

it("renders UNUSUAL_TRANSFER_BURST banner without question and supports RED warning level", async () => {
  const fetcher = vi.fn<typeof fetch>().mockResolvedValue(
    Response.json({
      status: "WARNING",
      warningLevel: "RED",
      reasons: ["UNUSUAL_TRANSFER_BURST"],
      correlationId: "fixture",
      caseCode: null,
      questionCode: null,
    }),
  );
  render(
    <PreTransferAdvisoryPanel
      client={client(fetcher)}
      csrfToken="fixture"
      draft={draft}
    />,
  );
  expect(
    await screen.findByText(/giao dịch có dấu hiệu bất thường/i),
  ).toBeTruthy();
  expect(
    screen.getByText(
      /nhiều giao dịch với tổng số tiền lớn trong thời gian ngắn/i,
    ),
  ).toBeTruthy();
  expect(screen.getByText(/kênh liên hệ độc lập/i)).toBeTruthy();
  expect(screen.queryByRole("group")).toBeNull();
});

it.each([
  ["C2", "SECOND_TRANSFER_ESCALATION", /chuyển thêm tiền để nhận lại/i],
  [
    "C5",
    "RECENT_INCOMING_FORWARD",
    /chuyển tiền vừa nhận sang một tài khoản khác/i,
  ],
])(
  "asks %s and gives independent verification guidance",
  async (scenario, code, text) => {
    const fetcher = vi
      .fn<typeof fetch>()
      .mockResolvedValue(response(scenario, code));
    render(
      <PreTransferAdvisoryPanel
        client={client(fetcher)}
        csrfToken="fixture"
        draft={draft}
      />,
    );
    expect(await screen.findByText(text)).toBeTruthy();
    fireEvent.click(screen.getByLabelText("Có"));
    expect(screen.getByText(/kênh liên hệ độc lập/i)).toBeTruthy();
    expect(screen.queryByText(/hoàn tiền/i)).toBeNull();
    await waitFor(() => expect(fetcher).toHaveBeenCalledTimes(1));
    expect(
      JSON.stringify(fetcher.mock.calls.map((call) => call[1]?.body)),
    ).not.toContain('"yes"');
    expect(screen.getByLabelText("Có")).toHaveProperty("checked", true);
  },
);

it("keeps a neutral caution when the customer answers Không", async () => {
  const fetcher = vi
    .fn<typeof fetch>()
    .mockResolvedValue(response("C5", "RECENT_INCOMING_FORWARD"));
  render(
    <PreTransferAdvisoryPanel
      client={client(fetcher)}
      csrfToken="fixture"
      draft={draft}
    />,
  );
  expect(
    await screen.findByText(/chuyển tiền vừa nhận sang một tài khoản khác/i),
  ).toBeTruthy();
  fireEvent.click(screen.getByLabelText("Không"));
  expect(
    screen.getByText(/kiểm tra lại thông tin người nhận và mục đích/i),
  ).toBeTruthy();
  expect(screen.queryByText(/hoàn tiền/i)).toBeNull();
  expect(screen.queryByText(/an toàn/i)).toBeNull();
  expect(
    screen.getByText(/bạn nên kiểm tra kỹ thông tin người nhận/i),
  ).toBeTruthy();
});

it("never opens an AI-only or combined question", async () => {
  const fetcher = vi.fn<typeof fetch>().mockResolvedValue(response(null));
  render(
    <PreTransferAdvisoryPanel
      client={client(fetcher)}
      csrfToken="fixture"
      draft={draft}
    />,
  );
  expect(
    await screen.findByText(/chưa ghi nhận dấu hiệu cần cảnh báo/i),
  ).toBeTruthy();
  await waitFor(() => expect(fetcher).toHaveBeenCalledTimes(1));
  expect(screen.queryByText(/chuyển tiền vừa nhận/i)).toBeNull();
  expect(screen.queryByText(/dấu hiệu bất thường/i)).toBeNull();
});

it("rejects missing fields or inconsistent question/case", async () => {
  const fetcher = vi
    .fn<typeof fetch>()
    .mockResolvedValue(response("C1", "RECENT_INCOMING_FORWARD"));
  render(
    <PreTransferAdvisoryPanel
      client={client(fetcher)}
      csrfToken="fixture"
      draft={draft}
    />,
  );
  expect(await screen.findByText(/chưa thể đánh giá/i)).toBeTruthy();
  expect(screen.queryByRole("group")).toBeNull();
});

it("does not repeat a question on return to unchanged draft, but resets for changed amount", async () => {
  const memory: { current: AdvisoryMemory | undefined } = {
    current: undefined,
  };
  const fetcher = vi
    .fn<typeof fetch>()
    .mockImplementation(async () =>
      response("C2", "SECOND_TRANSFER_ESCALATION"),
    );
  const api = client(fetcher);
  const element = (value = draft) => (
    <PreTransferAdvisoryPanel
      client={api}
      csrfToken="fixture"
      draft={value}
      memory={memory}
    />
  );
  const view = render(element());
  expect(await screen.findByText(/chuyển thêm tiền để nhận lại/i)).toBeTruthy();
  fireEvent.click(screen.getByLabelText("Có"));
  view.unmount();
  const returned = render(element());
  await waitFor(() =>
    expect(
      screen.queryByText(/hãy kiểm tra yêu cầu chuyển thêm/i),
    ).toBeTruthy(),
  );
  expect(screen.queryByText(/chuyển thêm tiền để nhận lại/i)).toBeNull();
  expect(screen.queryByText(/kênh liên hệ độc lập/i)).toBeNull();
  returned.rerender(element({ ...draft, amount: "9000.00" }));
  expect(await screen.findByText(/chuyển thêm tiền để nhận lại/i)).toBeTruthy();
  expect(screen.getByLabelText("Có")).toHaveProperty("checked", false);
});

it("ignores stale rule response after draft changes", async () => {
  let finish!: (r: Response) => void;
  const fetcher = vi
    .fn<typeof fetch>()
    .mockImplementationOnce(
      () =>
        new Promise((resolve) => {
          finish = resolve;
        }),
    )
    .mockImplementation(async () =>
      response(null, null, "INSUFFICIENT_HISTORY"),
    );
  const api = client(fetcher);
  const view = render(
    <PreTransferAdvisoryPanel client={api} csrfToken="fixture" draft={draft} />,
  );
  view.rerender(
    <PreTransferAdvisoryPanel
      client={api}
      csrfToken="fixture"
      draft={{ ...draft, amount: "9000.00" }}
    />,
  );
  expect(await screen.findByText(/chưa đủ dữ liệu để đánh giá/i)).toBeTruthy();
  await act(async () => finish(response("C2", "SECOND_TRANSFER_ESCALATION")));
  expect(screen.queryByText(/chuyển thêm tiền để nhận lại/i)).toBeNull();
});

it("times out without blocking", async () => {
  vi.useFakeTimers();
  const fetcher = vi
    .fn<typeof fetch>()
    .mockImplementation(() => new Promise(() => {}));
  render(
    <PreTransferAdvisoryPanel
      client={client(fetcher)}
      csrfToken="fixture"
      draft={draft}
    />,
  );
  await act(async () => vi.advanceTimersByTimeAsync(advisoryTimeoutMs));
  expect(screen.getByText(/chưa thể đánh giá/i)).toBeTruthy();
});

it("renders generic YELLOW and RED provider warnings without jargon", async () => {
  expect(advisoryTimeoutMs).toBe(5000);
  expect(
    responseSchemaV4.safeParse({
      status: "WARNING",
      warningLevel: "RED",
      reasons: [],
      correlationId: "v4-red",
      caseCode: null,
      questionCode: null,
    }).success,
  ).toBe(true);

  const fetcher = vi
    .fn<typeof fetch>()
    .mockResolvedValueOnce(response(null, null, "WARNING", "YELLOW", []))
    .mockResolvedValueOnce(response(null, null, "WARNING", "RED", []));
  const api = client(fetcher);
  const view = render(
    <PreTransferAdvisoryPanel client={api} csrfToken="fixture" draft={draft} />,
  );
  expect(
    await screen.findByText(/bạn nên kiểm tra kỹ thông tin người nhận/i),
  ).toBeTruthy();
  expect(screen.queryByRole("group")).toBeNull();
  expect(document.body.textContent).not.toMatch(
    /SystemOne|fallback|timeout|clef|score/i,
  );

  view.rerender(
    <PreTransferAdvisoryPanel
      client={api}
      csrfToken="fixture"
      draft={{ ...draft, amount: "7000.00" }}
    />,
  );
  expect(
    await screen.findByText(/giao dịch có dấu hiệu bất thường/i),
  ).toBeTruthy();
  expect(screen.getByText(/kênh liên hệ độc lập/i)).toBeTruthy();
  expect(fetcher).toHaveBeenCalledTimes(2);
  expect(document.body.textContent).not.toMatch(
    /SystemOne|fallback|timeout|clef|score/i,
  );
});
