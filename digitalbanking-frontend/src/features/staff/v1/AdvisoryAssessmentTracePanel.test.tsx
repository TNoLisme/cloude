// @vitest-environment jsdom
import "../../../test/setup-dom";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { MemoryRouter } from "react-router-dom";
import { createApiClient } from "../../../shared/api/client";
import type { AuthResponse } from "../../../shared/auth/contracts";
import { V1StaffWorkspace } from "./V1StaffWorkspace";

afterEach(cleanup);

const adminAuth: AuthResponse = {
  user: {
    userId: "9001",
    customerId: null,
    displayName: "QA Admin",
    userType: "STAFF",
    roles: ["ADMIN"],
    privileges: [],
  },
  session: {
    idleExpiresAt: "2026-12-06T00:00:00Z",
    absoluteExpiresAt: "2026-12-06T08:00:00Z",
    csrfToken: "csrf-1",
    deviceTrusted: true,
  },
  correlationId: "corr-1",
};

const sampleSummary1 = {
  assessmentId: "101",
  draftId: "draft-abc",
  evaluationPhase: "RULE_ONLY",
  customerId: "1",
  sourceAccountId: "10",
  sourceAccountMasked: "**** **** 0011",
  destinationAccountId: "20",
  destinationAccountMasked: "**** **** 0014",
  amount: "350000.00",
  currency: "VND",
  purposeCategory: "INVOICE",
  purposeSelfDeclared: true,
  finalStatus: "WARNING",
  ruleStatus: "WARNING",
  ruleReasons: ["NEW_RECIPIENT", "AMOUNT_ABOVE_BASELINE"],
  classifierStatus: "SKIPPED",
  classifierScore: null,
  contributingSources: ["RULE"],
  totalDurationMs: 12,
  assessedAt: "2026-12-05T10:00:00Z",
  correlationId: "corr-101",
  transferReference: "TXN20261205TEST0001",
};

const sampleSummary2 = {
  ...sampleSummary1,
  assessmentId: "102",
  evaluationPhase: "COMBINED",
  classifierStatus: "TIMEOUT",
  classifierScore: null,
  totalDurationMs: 1980,
  assessedAt: "2026-12-05T10:00:02Z",
  correlationId: "corr-102",
};

const sampleDetail101 = {
  ...sampleSummary1,
  actorUserId: "11",
  requestId: "req-101",
  destinationSameCustomer: false,
  featureVersion: "internal-advisory-v2",
  featureSnapshot: { historyCount: 10, historyMedianAmount: 100000 },
  rulePolicyVersion: 1,
  rulePolicySnapshot: { amountMultiplier: 3, minimumHistory: 5 },
  classifierModel: null,
  promptVersion: null,
  classifierConfigVersion: 1,
  classifierThreshold: 0.4,
  classifierHttpStatus: null,
  ruleDurationMs: 8,
  classifierDurationMs: null,
  explanation: {
    summaryCode: "RULE_WARNING_PRESERVED",
    ruleEvaluated: true,
    ruleMatchedReasons: ["NEW_RECIPIENT", "AMOUNT_ABOVE_BASELINE"],
    classifierParticipated: false,
    classifierTriggered: false,
    finalDecisionBasis: "OR_RULE_TRIGGERED_KEPT_INDEPENDENTLY",
  },
  relatedPasses: [sampleSummary2],
};

function renderWorkspace(
  initialPath: string,
  fetcher: typeof fetch,
  auth: AuthResponse = adminAuth,
) {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  return render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter initialEntries={[initialPath]}>
        <V1StaffWorkspace
          auth={auth}
          client={createApiClient({ baseUrl: "/api/v1", fetch: fetcher })}
          logout={async () => {}}
          ending={false}
        />
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

describe("AdvisoryAssessmentTracePanel", () => {
  it("explains scenarios-v2 classifier score without a rule case as non-contributing", async () => {
    const fetcher = vi.fn<typeof fetch>().mockImplementation(async (input) =>
      String(input).includes("/admin/advisory-assessments/101")
        ? Response.json({
            ...sampleDetail101,
            finalStatus: "NO_WARNING",
            ruleStatus: "NO_WARNING",
            classifierStatus: "SUCCESS",
            classifierScore: 0.9,
            featureVersion: "scenarios-qa-v1",
            evaluationPhase: "COMBINED",
            rulePolicySnapshot: {
              policyVersion: "scenarios-qa-v1",
              caseCode: "NONE",
            },
            explanation: {
              summaryCode: "SCENARIO_RULE_AND_SYSTEMONE_NO_CASE",
              ruleEvaluated: true,
              ruleMatchedReasons: [],
              classifierParticipated: true,
              classifierTriggered: true,
              finalDecisionBasis:
                "SCENARIO_RULE_NO_CASE_SYSTEMONE_SCORE_ABOVE_THRESHOLD_NON_CONTRIBUTING",
            },
            relatedPasses: [],
          })
        : Response.json({
            items: [sampleSummary1],
            page: {
              number: 0,
              size: 20,
              totalElements: 1,
              totalPages: 1,
              first: true,
              last: true,
            },
            asOf: "2026-12-05T10:05:00Z",
          }),
    );
    renderWorkspace("/staff/advisory", fetcher);
    fireEvent.click(await screen.findByText("#101"));
    expect(
      await screen.findByText(
        /SystemOne vượt ngưỡng nhưng không được phép tự tạo cảnh báo/i,
      ),
    ).toBeTruthy();
  });

  it("renders scenarios-v4 warningLevel, decisionSource, dual thresholds and provider explanation", async () => {
    const v4Summary = {
      ...sampleSummary1,
      assessmentId: "201",
      finalStatus: "WARNING",
      ruleStatus: "NO_WARNING",
      ruleReasons: [],
      classifierStatus: "SUCCESS",
      classifierScore: 0.93,
      contributingSources: ["SYSTEMONE"],
      warningLevel: "RED",
      decisionSource: "PROVIDER",
    };
    const fetcher = vi.fn<typeof fetch>().mockImplementation(async (input) =>
      String(input).includes("/admin/advisory-assessments/201")
        ? Response.json({
            ...sampleDetail101,
            ...v4Summary,
            classifierConfigVersion: 2,
            classifierThreshold: 0.7,
            classifierRedThreshold: 0.9,
            classifierModel: "cf/@cf/cloudflare/clef-omni",
            promptVersion: "internal-advisory-v5",
            featureSnapshot: {
              ...sampleDetail101.featureSnapshot,
              recipientActivity: {
                version: "recipient-activity-v1",
                currentWindowComplete: true,
                baselineStatus: "AVAILABLE",
                baselineAvailableWindows: 14,
                externalIncomingCount24h: 4,
                externalIncomingAmount24h: 1200000,
                externalDistinctSenders24h: 3,
                externalOutgoingCount24h: 1,
                externalOutgoingAmount24h: 300000,
                externalDistinctRecipients24h: 1,
                sameOwnerIncomingCount24h: 1,
                sameOwnerOutgoingCount24h: 0,
                baselineIncomingActiveWindows: 5,
                baselineOutgoingActiveWindows: 0,
                baselineIncomingCountMedian: 0.5,
                baselineIncomingAmountMedian: 150000,
                baselineOutgoingCountMedian: 0,
                baselineOutgoingAmountMedian: 0,
                incomingCountRatio: 8,
                incomingAmountRatio: 8,
                outgoingCountRatio: null,
                outgoingAmountRatio: null,
              },
            },
            explanation: {
              summaryCode: "PROVIDER_RED_WARNING",
              ruleEvaluated: true,
              ruleMatchedReasons: [],
              classifierParticipated: true,
              classifierTriggered: true,
              finalDecisionBasis: "PROVIDER_SCORE_AT_OR_ABOVE_RED_THRESHOLD",
            },
            relatedPasses: [],
          })
        : Response.json({
            items: [v4Summary],
            page: {
              number: 0,
              size: 20,
              totalElements: 1,
              totalPages: 1,
              first: true,
              last: true,
            },
            asOf: "2026-12-08T10:05:00Z",
          }),
    );
    renderWorkspace("/staff/advisory", fetcher);
    fireEvent.click(await screen.findByText("#201"));
    expect(
      await screen.findByText(/mức cảnh báo đỏ do nhà cung cấp quyết định/i),
    ).toBeTruthy();
    expect(screen.getByText(/vàng 0.7 \/ đỏ 0.9/i)).toBeTruthy();
    expect(
      screen.getAllByText(/recipient-activity-v1/i).length,
    ).toBeGreaterThanOrEqual(1);
    expect(screen.getByText(/14\/30 cửa sổ đầy đủ/i)).toBeTruthy();
    expect(
      screen.getByText(/Tỷ lệ:\s*Không xác định\s*\/\s*Không xác định/i),
    ).toBeTruthy();
  });

  it("navigates to advisory trace, renders list, filters, detail, and sibling pass", async () => {
    const fetcher = vi.fn<typeof fetch>().mockImplementation(async (input) => {
      const url = String(input);
      if (url.includes("/admin/advisory-assessments/101")) {
        return Response.json(sampleDetail101);
      }
      if (url.includes("/admin/advisory-assessments/102")) {
        return Response.json({
          ...sampleDetail101,
          ...sampleSummary2,
          classifierModel: "cf/@cf/cloudflare/clef-omni",
          promptVersion: "internal-advisory-v2",
          relatedPasses: [sampleSummary1],
        });
      }
      return Response.json({
        items: [sampleSummary1, sampleSummary2],
        page: {
          number: 0,
          size: 20,
          totalElements: 2,
          totalPages: 1,
          first: true,
          last: true,
        },
        asOf: "2026-12-05T10:05:00Z",
      });
    });

    renderWorkspace("/staff/advisory", fetcher);

    expect(
      await screen.findByText(/Lịch sử đánh giá trước khi chuyển tiền/i),
    ).toBeTruthy();
    expect(await screen.findByText("#101")).toBeTruthy();
    expect(screen.getByText("#102")).toBeTruthy();
    expect(
      screen.getByRole("button", {
        name: /#101.*Chỉ dùng quy tắc.*350.000 ₫.*Thanh toán hóa đơn.*Có cảnh báo/,
      }),
    ).toBeTruthy();
    expect(screen.queryByText("RULE_ONLY")).toBeNull();
    expect(screen.getAllByText(/Không có điểm/i).length).toBeGreaterThan(0);

    fireEvent.click(screen.getByText("#101"));
    expect(await screen.findByText(/Chi tiết đánh giá #101/i)).toBeTruthy();
    expect(await screen.findByText(/Dữ liệu tự khai/i)).toBeTruthy();
    expect(screen.getByText(/RULE_WARNING_PRESERVED/i)).toBeTruthy();
    expect(screen.getByText("TXN20261205TEST0001")).toBeTruthy();
    expect(screen.getByText(/Các lượt khác thuộc cùng nháp:/i)).toBeTruthy();

    // Navigate to sibling pass #102 from detail panel
    const siblingButtons = screen.getAllByText("#102");
    fireEvent.click(siblingButtons[siblingButtons.length - 1]);
    expect(await screen.findByText(/Chi tiết đánh giá #102/i)).toBeTruthy();
    expect(await screen.findByText(/clef-omni/i)).toBeTruthy();
  });

  it("handles empty state, error retry, and blocks customer role", async () => {
    const fetcher = vi
      .fn<typeof fetch>()
      .mockResolvedValueOnce(Response.json({ title: "Error" }, { status: 500 }))
      .mockResolvedValueOnce(
        Response.json({
          items: [],
          page: {
            number: 0,
            size: 20,
            totalElements: 0,
            totalPages: 0,
            first: true,
            last: true,
          },
          asOf: "2026-12-05T10:05:00Z",
        }),
      );

    renderWorkspace("/staff/advisory", fetcher);
    expect(
      await screen.findByText(/Không thể tải lịch sử đánh giá rủi ro/i),
    ).toBeTruthy();

    fireEvent.click(screen.getByText("Thử lại"));
    expect(
      await screen.findByText(
        /Không có bản ghi đánh giá rủi ro nào trong phạm vi lọc/i,
      ),
    ).toBeTruthy();

    cleanup();
    const customerAuth: AuthResponse = {
      ...adminAuth,
      user: { ...adminAuth.user, userType: "CUSTOMER", roles: ["CUSTOMER"] },
    };
    renderWorkspace("/staff/advisory", vi.fn(), customerAuth);
    await waitFor(() =>
      expect(
        screen.getByText(/Bạn không có quyền mở khu vực này/i),
      ).toBeTruthy(),
    );
  });

  it("aborts stale list request when filter changes", async () => {
    let resolveFirst!: (res: Response) => void;
    const fetcher = vi
      .fn<typeof fetch>()
      .mockImplementationOnce(
        () =>
          new Promise((resolve) => {
            resolveFirst = resolve;
          }),
      )
      .mockResolvedValueOnce(
        Response.json({
          items: [sampleSummary2],
          page: {
            number: 0,
            size: 20,
            totalElements: 1,
            totalPages: 1,
            first: true,
            last: true,
          },
          asOf: "2026-12-05T10:05:00Z",
        }),
      );

    renderWorkspace("/staff/advisory", fetcher);
    const draftInput = screen.getByLabelText("Mã bản nháp");
    fireEvent.change(draftInput, { target: { value: "draft-abc" } });
    fireEvent.click(screen.getByText("Áp dụng bộ lọc"));

    expect(fetcher.mock.calls[0][1]?.signal?.aborted).toBe(true);
    expect(await screen.findByText("#102")).toBeTruthy();

    resolveFirst(
      Response.json({
        items: [sampleSummary1],
        page: {
          number: 0,
          size: 20,
          totalElements: 1,
          totalPages: 1,
          first: true,
          last: true,
        },
        asOf: "2026-12-05T10:05:00Z",
      }),
    );
    expect(screen.queryByText("#101")).toBeNull();
  });
});
