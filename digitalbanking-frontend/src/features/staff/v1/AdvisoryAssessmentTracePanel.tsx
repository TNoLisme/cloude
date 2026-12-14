import { FilterOutlined, FileSearchOutlined } from "@ant-design/icons";
import { useState } from "react";
import { Alert, Button, Descriptions, Input, Select, Spin } from "antd";
import { useQuery } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import type { AuthResponse } from "../../../shared/auth/contracts";
import { ApiError, type ApiClient } from "../../../shared/api/client";
import { isApiId } from "../../../shared/lib/id";
import { Heading, Panel, date } from "../../../components/shared";
import {
  advisoryAssessmentApi,
  advisoryStatuses,
  classifierStatuses,
  evaluationPhases,
  type AdvisoryAssessmentFilters,
  type AdvisoryAssessmentSummary,
} from "../../fraud/v1/advisory-assessment-api";

import { StaffPager, StatusLabel } from "../../../shared/ui/StaffRecords";
import { displayCode } from "../../../shared/lib/staff-labels";
import { formatMoney, isMoney } from "../../../shared/lib/money";
import { purposeLabels } from "../../transfers/v1/transfer-purpose";

const conclusions = {
  WARNING: "Có cảnh báo",
  NO_WARNING: "Không có cảnh báo",
  INSUFFICIENT_HISTORY: "Chưa đủ lịch sử",
  UNAVAILABLE: "Không thể đánh giá",
};
const classifier = {
  DISABLED: "Đã tắt",
  SKIPPED: "Bỏ qua",
  SUCCESS: "Thành công",
  TIMEOUT: "Quá thời gian chờ",
  HTTP_ERROR: "Lỗi kết nối HTTP",
  INVALID_RESPONSE: "Phản hồi không hợp lệ",
};
const phases = {
  RULE_ONLY: "Chỉ dùng quy tắc",
  COMBINED: "Quy tắc và SystemOne",
};
const levels = { NONE: "Không phân mức", YELLOW: "Mức vàng", RED: "Mức đỏ" };
const sources = {
  PROVIDER: "Nhà cung cấp",
  RULE: "Quy tắc",
  SYSTEMONE: "SystemOne",
  NONE: "Không có",
};
const purposes = {
  ...purposeLabels,
  TRANSFER_OWN: "Chuyển giữa tài khoản cùng chủ",
};
const ruleReasons = {
  NEW_RECIPIENT: "Người nhận mới",
  AMOUNT_ABOVE_BASELINE: "Số tiền cao hơn mức thông thường",
};
function amountText(item: AdvisoryAssessmentSummary) {
  return isMoney(item.amount)
    ? formatMoney(item.amount)
    : item.amount + " " + item.currency;
}
function scoreText(score?: number | null) {
  return score == null ? "Không có điểm" : score.toFixed(4).replace(".", ",");
}

type User = AuthResponse["user"];

const queryOptions = { retry: false as const, staleTime: 0, gcTime: 0 };

const basisDescriptions: Record<string, string> = {
  SENDER_HISTORY_BELOW_MINIMUM:
    "Người gửi chưa có đủ giao dịch hoàn tất nên không thể kết luận an toàn hay cảnh báo.",
  POLICY_OR_BUDGET_UNAVAILABLE:
    "Không đọc được quy tắc đang áp dụng hoặc đã hết thời gian xử lý.",
  OR_BOTH_RULE_AND_SYSTEMONE_TRIGGERED:
    "Cả quy tắc và SystemOne đều vượt ngưỡng.",
  OR_RULE_TRIGGERED_KEPT_INDEPENDENTLY:
    "Quy tắc đã kích hoạt cảnh báo và được giữ nguyên bất kể điểm SystemOne thấp, lỗi hoặc không chạy.",
  OR_SYSTEMONE_SCORE_EXCEEDED_THRESHOLD:
    "Quy tắc không cảnh báo nhưng điểm SystemOne đạt hoặc vượt ngưỡng đang hiệu lực.",
  NEITHER_RULE_NOR_SYSTEMONE_TRIGGERED:
    "Quy tắc không kích hoạt và SystemOne trả kết quả hợp lệ dưới ngưỡng.",
  SCENARIO_RULE_AND_SYSTEMONE_NO_CASE:
    "Không có quy tắc nào khớp với tình huống này. Điểm SystemOne chỉ được ghi nhận để đối chiếu, không tự tạo cảnh báo.",
  SCENARIO_RULE_NO_CASE_SYSTEMONE_SCORE_ABOVE_THRESHOLD_NON_CONTRIBUTING:
    "Không có quy tắc nào khớp với tình huống này. SystemOne vượt ngưỡng nhưng không được phép tự tạo cảnh báo.",
  SCENARIO_RULE_NO_CASE_SYSTEMONE_BELOW_THRESHOLD:
    "Không có quy tắc nào khớp với tình huống này và SystemOne dưới ngưỡng.",
  SCENARIO_RULE_WARNING_SYSTEMONE_CROSS_CHECKED:
    "Quy tắc đã cảnh báo. SystemOne đạt ngưỡng và chỉ bổ sung lời nhắc xác minh.",
  SCENARIO_RULE_WARNING_SYSTEMONE_NOT_TRIGGERED:
    "Quy tắc đã cảnh báo. SystemOne không bổ sung tín hiệu, cảnh báo theo quy tắc vẫn được giữ.",
  PROVIDER_SCORE_AT_OR_ABOVE_RED_THRESHOLD:
    "SystemOne trả kết quả hợp lệ đạt hoặc vượt ngưỡng đỏ. Mức cảnh báo đỏ do nhà cung cấp quyết định.",
  PROVIDER_SCORE_IN_YELLOW_BAND:
    "SystemOne trả kết quả hợp lệ nằm trong ngưỡng vàng. Mức cảnh báo vàng do nhà cung cấp quyết định.",
  PROVIDER_SCORE_BELOW_YELLOW_THRESHOLD:
    "SystemOne trả kết quả hợp lệ dưới ngưỡng vàng. Không hiện cảnh báo rủi ro (kể cả khi quy tắc có dấu hiệu).",
  PROVIDER_UNAVAILABLE_FALLBACK_TO_RULE_WARNING:
    "SystemOne không trả kết quả hợp lệ. Hệ thống dùng cảnh báo vàng từ quy tắc hiện tại.",
  PROVIDER_UNAVAILABLE_FALLBACK_TO_RULE_NO_WARNING:
    "SystemOne không trả kết quả hợp lệ. Hệ thống dùng kết quả không cảnh báo từ quy tắc hiện tại.",
};

function Problem({ error, retry }: { error: unknown; retry: () => void }) {
  const message =
    error instanceof ApiError && error.meta.status === 403
      ? "Bạn không có quyền truy cập lịch sử đánh giá rủi ro."
      : error instanceof ApiError && error.meta.status === 404
        ? "Không tìm thấy bản ghi đánh giá rủi ro."
        : "Không thể tải lịch sử đánh giá rủi ro. Vui lòng thử lại.";
  return (
    <Alert
      type="error"
      role="alert"
      message={message}
      action={<Button onClick={retry}>Thử lại</Button>}
    />
  );
}

function toIsoStart(localDate: string): string | undefined {
  if (!localDate) return undefined;
  const parsed = new Date(`${localDate}T00:00:00.000Z`);
  return Number.isNaN(parsed.getTime()) ? undefined : parsed.toISOString();
}

function toIsoEnd(localDate: string): string | undefined {
  if (!localDate) return undefined;
  const parsed = new Date(`${localDate}T23:59:59.999Z`);
  return Number.isNaN(parsed.getTime()) ? undefined : parsed.toISOString();
}

function formatMetric(value: unknown, suffix = ""): string {
  if (value === null || value === undefined) {
    return "Không xác định";
  }
  return `${String(value)}${suffix}`;
}

function renderRecipientActivitySummary(ra: Record<string, unknown>) {
  return (
    <div style={{ display: "grid", gap: 4 }}>
      <div>
        <strong>Phiên bản:</strong> {formatMetric(ra.version)} ·{" "}
        <strong>Cửa sổ 24h:</strong>{" "}
        {ra.currentWindowComplete === true ? "Đầy đủ" : "Không đầy đủ"} ·{" "}
        <strong>Nền:</strong>{" "}
        {displayCode(
          {
            AVAILABLE: "Có dữ liệu",
            UNAVAILABLE: "Không có dữ liệu",
            INSUFFICIENT_HISTORY: "Chưa đủ lịch sử",
          },
          formatMetric(ra.baselineStatus),
        )}{" "}
        ({formatMetric(ra.baselineAvailableWindows)}/30 cửa sổ đầy đủ)
      </div>
      <div>
        <strong>24h vào (khác chủ):</strong>{" "}
        {formatMetric(ra.externalIncomingCount24h)} GD ·{" "}
        {formatMetric(ra.externalIncomingAmount24h, " VND")} ·{" "}
        {formatMetric(ra.externalDistinctSenders24h)} người gửi khác nhau
      </div>
      <div>
        <strong>24h ra (khác chủ):</strong>{" "}
        {formatMetric(ra.externalOutgoingCount24h)} GD ·{" "}
        {formatMetric(ra.externalOutgoingAmount24h, " VND")} ·{" "}
        {formatMetric(ra.externalDistinctRecipients24h)} người nhận khác nhau
      </div>
      <div>
        <strong>24h cùng chủ:</strong> Vào{" "}
        {formatMetric(ra.sameOwnerIncomingCount24h)} GD · Ra{" "}
        {formatMetric(ra.sameOwnerOutgoingCount24h)} GD
      </div>
      <div>
        <strong>Cửa sổ nền có hoạt động:</strong> Vào{" "}
        {formatMetric(ra.baselineIncomingActiveWindows)} · Ra{" "}
        {formatMetric(ra.baselineOutgoingActiveWindows)}
      </div>
      <div>
        <strong>Trung vị và tỷ lệ vào (SL / Tiền):</strong>{" "}
        {formatMetric(ra.baselineIncomingCountMedian)} /{" "}
        {formatMetric(ra.baselineIncomingAmountMedian, " VND")} · Tỷ lệ:{" "}
        {formatMetric(ra.incomingCountRatio)} /{" "}
        {formatMetric(ra.incomingAmountRatio)}
      </div>
      <div>
        <strong>Trung vị và tỷ lệ ra (SL / Tiền):</strong>{" "}
        {formatMetric(ra.baselineOutgoingCountMedian)} /{" "}
        {formatMetric(ra.baselineOutgoingAmountMedian, " VND")} · Tỷ lệ:{" "}
        {formatMetric(ra.outgoingCountRatio)} /{" "}
        {formatMetric(ra.outgoingAmountRatio)}
      </div>
    </div>
  );
}

export function AdvisoryAssessmentTracePanel({
  user,
  client,
}: {
  user: User;
  client: ApiClient;
}) {
  const [page, setPage] = useState(0);
  const [sort, setSort] = useState<"assessedAt,desc" | "assessedAt,asc">(
    "assessedAt,desc",
  );
  const [status, setStatus] = useState<
    (typeof advisoryStatuses)[number] | undefined
  >();
  const [classifierStatus, setClassifierStatus] = useState<
    (typeof classifierStatuses)[number] | undefined
  >();
  const [evaluationPhase, setEvaluationPhase] = useState<
    (typeof evaluationPhases)[number] | undefined
  >();
  const [customerIdInput, setCustomerIdInput] = useState("");
  const [assessmentIdInput, setAssessmentIdInput] = useState("");
  const [draftIdInput, setDraftIdInput] = useState("");
  const [correlationIdInput, setCorrelationIdInput] = useState("");
  const [transferRefInput, setTransferRefInput] = useState("");
  const [fromDateInput, setFromDateInput] = useState("");
  const [toDateInput, setToDateInput] = useState("");

  const [appliedFilters, setAppliedFilters] = useState<
    Omit<AdvisoryAssessmentFilters, "page" | "size" | "sort">
  >({});
  const [selectedId, setSelectedId] = useState<string | null>(null);

  const staffScopeKey = [
    "staff-v1",
    user.userId,
    [...user.roles].sort().join(","),
  ];

  const list = useQuery({
    queryKey: [...staffScopeKey, "advisory-list", page, sort, appliedFilters],
    queryFn: ({ signal }) =>
      advisoryAssessmentApi.list(
        client,
        { page, size: 20, sort, ...appliedFilters },
        signal,
      ),
    ...queryOptions,
  });

  const detail = useQuery({
    queryKey: [...staffScopeKey, "advisory-detail", selectedId],
    queryFn: ({ signal }) =>
      advisoryAssessmentApi.detail(client, selectedId ?? "", signal),
    enabled: !!selectedId && isApiId(selectedId),
    ...queryOptions,
  });

  const applyFilters = () => {
    const next: Omit<AdvisoryAssessmentFilters, "page" | "size" | "sort"> = {
      status,
      classifierStatus,
      evaluationPhase,
      customerId: isApiId(customerIdInput.trim())
        ? customerIdInput.trim()
        : undefined,
      assessmentId: isApiId(assessmentIdInput.trim())
        ? assessmentIdInput.trim()
        : undefined,
      draftId: draftIdInput.trim() || undefined,
      correlationId: correlationIdInput.trim() || undefined,
      transferReference: transferRefInput.trim() || undefined,
      from: toIsoStart(fromDateInput),
      to: toIsoEnd(toDateInput),
    };
    setAppliedFilters(next);
    setPage(0);
    setSelectedId(null);
  };

  const resetFilters = () => {
    setStatus(undefined);
    setClassifierStatus(undefined);
    setEvaluationPhase(undefined);
    setCustomerIdInput("");
    setAssessmentIdInput("");
    setDraftIdInput("");
    setCorrelationIdInput("");
    setTransferRefInput("");
    setFromDateInput("");
    setToDateInput("");
    setSort("assessedAt,desc");
    setAppliedFilters({});
    setPage(0);
    setSelectedId(null);
  };

  return (
    <>
      <Heading
        title="Lịch sử đánh giá trước khi chuyển tiền"
        sub="Tra cứu kết quả trước khi khách hàng xác nhận chuyển tiền. Cờ rủi ro của giao dịch được xử lý riêng."
      />
      <Panel
        icon={<FilterOutlined aria-hidden="true" />}
        title="Bộ lọc truy vết"
      >
        <div className="staff-filters">
          <div>
            <label htmlFor="adv-filter-status">Kết luận cuối</label>
            <Select
              id="adv-filter-status"
              aria-label="Kết luận cuối"
              value={status ?? "ALL"}
              style={{ width: "100%" }}
              onChange={(value) =>
                setStatus(advisoryStatuses.find((item) => item === value))
              }
              options={[
                { value: "ALL", label: "Tất cả" },
                ...advisoryStatuses.map((v) => ({
                  value: v,
                  label: conclusions[v],
                })),
              ]}
            />
          </div>
          <div>
            <label htmlFor="adv-filter-classifier">Trạng thái SystemOne</label>
            <Select
              id="adv-filter-classifier"
              aria-label="Trạng thái SystemOne"
              value={classifierStatus ?? "ALL"}
              style={{ width: "100%" }}
              onChange={(value) =>
                setClassifierStatus(
                  classifierStatuses.find((item) => item === value),
                )
              }
              options={[
                { value: "ALL", label: "Tất cả" },
                ...classifierStatuses.map((v) => ({
                  value: v,
                  label: classifier[v],
                })),
              ]}
            />
          </div>
          <div>
            <label htmlFor="adv-filter-phase">Giai đoạn đánh giá</label>
            <Select
              id="adv-filter-phase"
              aria-label="Giai đoạn đánh giá"
              value={evaluationPhase ?? "ALL"}
              style={{ width: "100%" }}
              onChange={(value) =>
                setEvaluationPhase(
                  evaluationPhases.find((item) => item === value),
                )
              }
              options={[
                { value: "ALL", label: "Tất cả" },
                { value: "RULE_ONLY", label: phases.RULE_ONLY },
                { value: "COMBINED", label: phases.COMBINED },
              ]}
            />
          </div>
          <div>
            <label htmlFor="adv-filter-sort">Sắp xếp</label>
            <Select
              id="adv-filter-sort"
              aria-label="Sắp xếp"
              value={sort}
              style={{ width: "100%" }}
              onChange={(value) => {
                setSort(value);
                setPage(0);
              }}
              options={[
                { value: "assessedAt,desc", label: "Mới nhất trước" },
                { value: "assessedAt,asc", label: "Cũ nhất trước" },
              ]}
            />
          </div>
          <div>
            <label htmlFor="adv-filter-customer">Mã khách hàng</label>
            <Input
              id="adv-filter-customer"
              value={customerIdInput}
              onChange={(e) => setCustomerIdInput(e.target.value)}
              placeholder="Ví dụ: 1"
            />
          </div>
          <div>
            <label htmlFor="adv-filter-assessment">Mã lượt đánh giá</label>
            <Input
              id="adv-filter-assessment"
              value={assessmentIdInput}
              onChange={(e) => setAssessmentIdInput(e.target.value)}
              placeholder="Ví dụ: 42"
            />
          </div>
          <div>
            <label htmlFor="adv-filter-draft">Mã bản nháp</label>
            <Input
              id="adv-filter-draft"
              value={draftIdInput}
              onChange={(e) => setDraftIdInput(e.target.value)}
              placeholder="Mã bản nháp chuyển tiền"
            />
          </div>
          <div>
            <label htmlFor="adv-filter-correlation">Mã truy vết</label>
            <Input
              id="adv-filter-correlation"
              value={correlationIdInput}
              onChange={(e) => setCorrelationIdInput(e.target.value)}
            />
          </div>
          <div>
            <label htmlFor="adv-filter-reference">Mã giao dịch</label>
            <Input
              id="adv-filter-reference"
              value={transferRefInput}
              onChange={(e) => setTransferRefInput(e.target.value)}
              placeholder="TXN..."
            />
          </div>
          <div>
            <label htmlFor="adv-filter-from">Từ ngày (UTC)</label>
            <Input
              id="adv-filter-from"
              type="date"
              value={fromDateInput}
              onChange={(e) => setFromDateInput(e.target.value)}
            />
          </div>
          <div>
            <label htmlFor="adv-filter-to">Đến ngày (UTC)</label>
            <Input
              id="adv-filter-to"
              type="date"
              value={toDateInput}
              onChange={(e) => setToDateInput(e.target.value)}
            />
          </div>
        </div>
        <div className="staff-filter-actions">
          <Button type="primary" onClick={applyFilters}>
            Áp dụng bộ lọc
          </Button>
          <Button onClick={resetFilters}>Đặt lại</Button>
        </div>
      </Panel>

      <Panel
        icon={<FileSearchOutlined aria-hidden="true" />}
        title="Danh sách lượt đánh giá"
      >
        {list.isPending && <Spin />}
        {list.isError && (
          <Problem error={list.error} retry={() => void list.refetch()} />
        )}
        {list.data &&
          (list.data.items.length ? (
            <ul className="staff-records">
              {list.data.items.map((item) => (
                <li key={item.assessmentId}>
                  <button
                    type="button"
                    className="staff-record staff-assessment"
                    aria-pressed={selectedId === item.assessmentId}
                    onClick={() => setSelectedId(item.assessmentId)}
                  >
                    <span className="staff-record-main">
                      <strong>
                        <span>#{item.assessmentId}</span> ·{" "}
                        {phases[item.evaluationPhase]}
                      </strong>
                      <small>
                        {date(item.assessedAt)} · {item.totalDurationMs} ms
                      </small>
                      <small>
                        {item.transferReference
                          ? "Giao dịch " + item.transferReference
                          : "Chưa liên kết giao dịch"}
                      </small>
                    </span>
                    <span className="staff-record-main">
                      <strong>{amountText(item)}</strong>
                      <small>
                        {item.sourceAccountMasked} →{" "}
                        {item.destinationAccountMasked ?? "—"}
                      </small>
                      <small>Mục đích · {purposes[item.purposeCategory]}</small>
                    </span>
                    <span className="staff-record-main">
                      <span>
                        <StatusLabel code={item.finalStatus}>
                          {conclusions[item.finalStatus]}
                        </StatusLabel>
                        {item.warningLevel && " · " + levels[item.warningLevel]}
                      </span>
                      <small>
                        SystemOne · {classifier[item.classifierStatus]} ·{" "}
                        {scoreText(item.classifierScore)}
                      </small>
                      {item.decisionSource && (
                        <small>
                          Nguồn kết luận · {sources[item.decisionSource]}
                        </small>
                      )}
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          ) : (
            <p>Không có bản ghi đánh giá rủi ro nào trong phạm vi lọc.</p>
          ))}
        <StaffPager
          page={page}
          last={!list.data || list.data.page.last}
          onChange={setPage}
        />
      </Panel>

      {selectedId && (
        <Panel title={`Chi tiết đánh giá #${selectedId}`}>
          {detail.isPending && <Spin />}
          {detail.isError && (
            <Problem error={detail.error} retry={() => void detail.refetch()} />
          )}
          {detail.data && (
            <>
              <Descriptions
                column={1}
                items={[
                  {
                    key: "id",
                    label: "Mã lượt đánh giá / Mã bản nháp",
                    children: `#${detail.data.assessmentId} · Bản nháp: ${detail.data.draftId}`,
                  },
                  {
                    key: "phase",
                    label: "Giai đoạn đánh giá",
                    children: phases[detail.data.evaluationPhase],
                  },
                  {
                    key: "assessedAt",
                    label: "Thời điểm đánh giá",
                    children: date(detail.data.assessedAt),
                  },
                  {
                    key: "durations",
                    label: "Thời gian xử lý",
                    children: `Toàn lượt: ${detail.data.totalDurationMs} ms · Quy tắc: ${detail.data.ruleDurationMs} ms · SystemOne: ${
                      detail.data.classifierDurationMs != null
                        ? `${detail.data.classifierDurationMs} ms`
                        : "Không gọi"
                    }`,
                  },
                  {
                    key: "parties",
                    label: "Khách hàng & Tài khoản (đã che)",
                    children: `Khách hàng #${detail.data.customerId} · Nguồn: ${detail.data.sourceAccountMasked} → Đích: ${
                      detail.data.destinationAccountMasked ?? "—"
                    }${
                      detail.data.destinationSameCustomer === true
                        ? " (Cùng chủ)"
                        : detail.data.destinationSameCustomer === false
                          ? " (Khác chủ)"
                          : ""
                    }`,
                  },
                  {
                    key: "amountPurpose",
                    label: "Số tiền & Mục đích",
                    children: `${amountText(detail.data)} · ${purposes[detail.data.purposeCategory]}${detail.data.purposeSelfDeclared ? " (Dữ liệu tự khai)" : ""}`,
                  },
                  {
                    key: "final",
                    label: "Kết luận cuối & Nguồn đóng góp",
                    children: `${conclusions[detail.data.finalStatus]}${
                      detail.data.warningLevel
                        ? ` · ${levels[detail.data.warningLevel]}`
                        : ""
                    }${
                      detail.data.decisionSource
                        ? ` · Quyết định bởi: ${sources[detail.data.decisionSource]}`
                        : ""
                    } · Nguồn: ${
                      detail.data.contributingSources.length
                        ? detail.data.contributingSources
                            .map((v) => displayCode(sources, v))
                            .join(", ")
                        : "Không có"
                    }`,
                  },
                  {
                    key: "explanation",
                    label: "Giải thích kết luận",
                    children: (
                      <div>
                        {basisDescriptions[
                          detail.data.explanation.finalDecisionBasis
                        ] ?? detail.data.explanation.finalDecisionBasis}
                        <details>
                          <summary>Mã đối chiếu</summary>
                          <code>{detail.data.explanation.summaryCode}</code>
                        </details>
                      </div>
                    ),
                  },
                  {
                    key: "rule",
                    label: "Đánh giá theo quy tắc",
                    children: `Trạng thái: ${conclusions[detail.data.ruleStatus]} · Lý do: ${
                      detail.data.ruleReasons.length
                        ? detail.data.ruleReasons
                            .map((v) => displayCode(ruleReasons, v))
                            .join(", ")
                        : "Không có"
                    } · Phiên bản quy tắc: ${
                      detail.data.rulePolicyVersion ?? "Không khả dụng"
                    }`,
                  },
                  {
                    key: "rulePolicy",
                    label: "Ngưỡng áp dụng",
                    children: detail.data.rulePolicySnapshot ? (
                      <details>
                        <summary>Xem cấu hình gốc</summary>
                        <code>
                          {JSON.stringify(detail.data.rulePolicySnapshot)}
                        </code>
                      </details>
                    ) : (
                      "Không có dữ liệu cấu hình"
                    ),
                  },
                  {
                    key: "classifier",
                    label: "Đánh giá SystemOne",
                    children: `Trạng thái: ${classifier[detail.data.classifierStatus]} · Điểm: ${scoreText(
                      detail.data.classifierScore,
                    )} · Ngưỡng cấu hình v${
                      detail.data.classifierConfigVersion ?? "—"
                    }: ${
                      detail.data.classifierThreshold != null
                        ? detail.data.classifierRedThreshold != null
                          ? `vàng ${detail.data.classifierThreshold} / đỏ ${detail.data.classifierRedThreshold}`
                          : detail.data.classifierThreshold
                        : "—"
                    } · Mô hình: ${detail.data.classifierModel ?? "—"} · Phiên bản chỉ dẫn: ${
                      detail.data.promptVersion ?? "—"
                    }${
                      detail.data.classifierHttpStatus != null
                        ? ` · HTTP ${detail.data.classifierHttpStatus}`
                        : ""
                    }`,
                  },
                  {
                    key: "recipientActivity",
                    label: "Hoạt động người nhận (24h & nền 30 cửa sổ)",
                    children:
                      detail.data.featureSnapshot &&
                      typeof detail.data.featureSnapshot.recipientActivity ===
                        "object" &&
                      detail.data.featureSnapshot.recipientActivity !== null
                        ? renderRecipientActivitySummary(
                            detail.data.featureSnapshot
                              .recipientActivity as Record<string, unknown>,
                          )
                        : "Không có dữ liệu hoạt động người nhận",
                  },
                  {
                    key: "features",
                    label: `Dữ liệu đầu vào (${detail.data.featureVersion})`,
                    children: (
                      <details>
                        <summary>Xem dữ liệu gốc</summary>
                        <code>
                          {JSON.stringify(detail.data.featureSnapshot)}
                        </code>
                      </details>
                    ),
                  },
                  {
                    key: "transfer",
                    label: "Liên kết giao dịch sau xác nhận",
                    children: detail.data.transferReference ? (
                      <Link
                        to={`/staff/audit?reference=${encodeURIComponent(
                          detail.data.transferReference,
                        )}`}
                      >
                        {detail.data.transferReference}
                      </Link>
                    ) : (
                      "Chưa có giao dịch liên kết (nháp chưa xác nhận, liên kết đang ghi hoặc bị mất)"
                    ),
                  },
                  {
                    key: "correlation",
                    label: "Mã truy vết / Mã yêu cầu",
                    children: `${detail.data.correlationId} / ${detail.data.requestId ?? "—"}`,
                  },
                ]}
              />
              {detail.data.relatedPasses.length > 0 && (
                <div style={{ marginTop: 12 }}>
                  <strong>Các lượt khác thuộc cùng nháp:</strong>
                  <ul>
                    {detail.data.relatedPasses.map((sibling) => (
                      <li key={sibling.assessmentId}>
                        <Button
                          type="link"
                          onClick={() => setSelectedId(sibling.assessmentId)}
                        >
                          #{sibling.assessmentId}
                        </Button>{" "}
                        · {phases[sibling.evaluationPhase]} ·{" "}
                        {conclusions[sibling.finalStatus]} · SystemOne:{" "}
                        {classifier[sibling.classifierStatus]} ·{" "}
                        {date(sibling.assessedAt)}
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </>
          )}
        </Panel>
      )}
    </>
  );
}
