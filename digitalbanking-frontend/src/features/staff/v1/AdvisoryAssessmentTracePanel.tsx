import { useState } from "react";
import { Alert, Button, Descriptions, Input, Select, Spin, Tag } from "antd";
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
} from "../../fraud/v1/advisory-assessment-api";

type User = AuthResponse["user"];

const queryOptions = { retry: false as const, staleTime: 0, gcTime: 0 };

const basisDescriptions: Record<string, string> = {
  SENDER_HISTORY_BELOW_MINIMUM:
    "Lịch sử giao dịch COMPLETED của người gửi chưa đủ mẫu tối thiểu nên không thể kết luận an toàn hay cảnh báo.",
  POLICY_OR_BUDGET_UNAVAILABLE:
    "Không đọc được policy rule hiệu lực hoặc hết ngân sách xử lý trong lượt này.",
  OR_BOTH_RULE_AND_SYSTEMONE_TRIGGERED:
    "Cả Rule và SystemOne đều vượt ngưỡng (kết hợp OR).",
  OR_RULE_TRIGGERED_KEPT_INDEPENDENTLY:
    "Rule đã kích hoạt cảnh báo và được giữ nguyên bất kể điểm SystemOne thấp, lỗi hoặc không chạy.",
  OR_SYSTEMONE_SCORE_EXCEEDED_THRESHOLD:
    "Rule không cảnh báo nhưng điểm SystemOne đạt hoặc vượt ngưỡng policy đang hiệu lực (kết hợp OR).",
  NEITHER_RULE_NOR_SYSTEMONE_TRIGGERED:
    "Rule không kích hoạt và SystemOne trả kết quả hợp lệ dưới ngưỡng.",
  SCENARIO_RULE_AND_SYSTEMONE_NO_CASE:
    "Scenarios-v2 không chọn case Rule; điểm SystemOne chỉ được ghi nhận để đối chiếu, không tự tạo cảnh báo.",
  SCENARIO_RULE_NO_CASE_SYSTEMONE_SCORE_ABOVE_THRESHOLD_NON_CONTRIBUTING:
    "Scenarios-v2 không chọn case Rule; SystemOne vượt ngưỡng nhưng không được phép tự tạo cảnh báo.",
  SCENARIO_RULE_NO_CASE_SYSTEMONE_BELOW_THRESHOLD:
    "Scenarios-v2 không chọn case Rule và SystemOne dưới ngưỡng.",
  SCENARIO_RULE_WARNING_SYSTEMONE_CROSS_CHECKED:
    "Case Rule đã cảnh báo; SystemOne đạt ngưỡng và chỉ bổ sung lời nhắc xác minh.",
  SCENARIO_RULE_WARNING_SYSTEMONE_NOT_TRIGGERED:
    "Case Rule đã cảnh báo; SystemOne không bổ sung tín hiệu, cảnh báo Rule vẫn được giữ.",
};

function Problem({ error, retry }: { error: unknown; retry: () => void }) {
  const message =
    error instanceof ApiError && error.meta.status === 403
      ? "Bạn không có quyền truy cập lịch sử đánh giá advisory."
      : error instanceof ApiError && error.meta.status === 404
        ? "Không tìm thấy bản ghi đánh giá advisory."
        : "Không thể tải dữ liệu truy vết advisory. Vui lòng thử lại.";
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
        title="Truy vết đánh giá advisory (Rule + SystemOne)"
        sub="Lịch sử đánh giá rủi ro trước xác nhận chuyển tiền (chỉ đọc). Tách biệt với danh sách Cờ rủi ro (fraud-flags) của luồng giao dịch."
      />
      <Panel title="Bộ lọc truy vết">
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))",
            gap: 12,
          }}
        >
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
                ...advisoryStatuses.map((v) => ({ value: v, label: v })),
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
                ...classifierStatuses.map((v) => ({ value: v, label: v })),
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
                { value: "RULE_ONLY", label: "RULE_ONLY (lượt độc lập)" },
                { value: "COMBINED", label: "COMBINED (Rule + SystemOne)" },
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
            <label htmlFor="adv-filter-customer">Customer ID</label>
            <Input
              id="adv-filter-customer"
              value={customerIdInput}
              onChange={(e) => setCustomerIdInput(e.target.value)}
              placeholder="Ví dụ: 1"
            />
          </div>
          <div>
            <label htmlFor="adv-filter-assessment">Assessment ID</label>
            <Input
              id="adv-filter-assessment"
              value={assessmentIdInput}
              onChange={(e) => setAssessmentIdInput(e.target.value)}
              placeholder="Ví dụ: 42"
            />
          </div>
          <div>
            <label htmlFor="adv-filter-draft">Draft ID</label>
            <Input
              id="adv-filter-draft"
              value={draftIdInput}
              onChange={(e) => setDraftIdInput(e.target.value)}
              placeholder="UUID nháp"
            />
          </div>
          <div>
            <label htmlFor="adv-filter-correlation">Correlation ID</label>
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
        <div style={{ display: "flex", gap: 8, marginTop: 12 }}>
          <Button type="primary" onClick={applyFilters}>
            Áp dụng bộ lọc
          </Button>
          <Button onClick={resetFilters}>Đặt lại</Button>
        </div>
      </Panel>

      <Panel title="Danh sách lượt đánh giá">
        {list.isPending && <Spin />}
        {list.isError && (
          <Problem error={list.error} retry={() => void list.refetch()} />
        )}
        {list.data &&
          (list.data.items.length ? (
            <ul>
              {list.data.items.map((item) => (
                <li key={item.assessmentId} style={{ marginBottom: 8 }}>
                  <Button
                    type="link"
                    onClick={() => setSelectedId(item.assessmentId)}
                  >
                    #{item.assessmentId}
                  </Button>{" "}
                  · <Tag>{item.evaluationPhase}</Tag> ·{" "}
                  <strong>{item.finalStatus}</strong> · SystemOne:{" "}
                  <span>{item.classifierStatus}</span>
                  {item.classifierScore != null
                    ? ` (${item.classifierScore.toFixed(4)})`
                    : " (Không có điểm)"}{" "}
                  · {item.amount} {item.currency} ({item.sourceAccountMasked} →{" "}
                  {item.destinationAccountMasked ?? "—"}) · Mục đích:{" "}
                  {item.purposeCategory} · Xử lý: {item.totalDurationMs} ms ·
                  Đánh giá lúc: {date(item.assessedAt)} ·{" "}
                  {item.transferReference
                    ? `Giao dịch: ${item.transferReference}`
                    : "Chưa liên kết giao dịch"}
                </li>
              ))}
            </ul>
          ) : (
            <p>Không có bản ghi đánh giá advisory nào trong phạm vi lọc.</p>
          ))}
        <div style={{ display: "flex", gap: 8, marginTop: 12 }}>
          <Button disabled={!page} onClick={() => setPage(page - 1)}>
            Trước
          </Button>
          <Button
            disabled={!list.data || list.data.page.last}
            onClick={() => setPage(page + 1)}
          >
            Sau
          </Button>
        </div>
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
                    label: "Assessment ID / Draft ID",
                    children: `#${detail.data.assessmentId} · Draft: ${detail.data.draftId}`,
                  },
                  {
                    key: "phase",
                    label: "Giai đoạn đánh giá",
                    children: detail.data.evaluationPhase,
                  },
                  {
                    key: "assessedAt",
                    label: "Thời điểm đánh giá",
                    children: date(detail.data.assessedAt),
                  },
                  {
                    key: "durations",
                    label: "Thời gian xử lý",
                    children: `Toàn lượt: ${detail.data.totalDurationMs} ms · Rule: ${detail.data.ruleDurationMs} ms · SystemOne: ${
                      detail.data.classifierDurationMs != null
                        ? `${detail.data.classifierDurationMs} ms`
                        : "Không gọi"
                    }`,
                  },
                  {
                    key: "parties",
                    label: "Khách hàng & Tài khoản (đã che)",
                    children: `Customer #${detail.data.customerId} · Nguồn: ${detail.data.sourceAccountMasked} → Đích: ${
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
                    children: `${detail.data.amount} ${detail.data.currency} · ${detail.data.purposeCategory} (Dữ liệu tự khai)`,
                  },
                  {
                    key: "final",
                    label: "Kết luận cuối & Nguồn đóng góp",
                    children: `${detail.data.finalStatus} · Nguồn: ${
                      detail.data.contributingSources.length
                        ? detail.data.contributingSources.join(", ")
                        : "Không có"
                    }`,
                  },
                  {
                    key: "explanation",
                    label: "Giải thích kết luận",
                    children: `${detail.data.explanation.summaryCode} — ${
                      basisDescriptions[
                        detail.data.explanation.finalDecisionBasis
                      ] ?? detail.data.explanation.finalDecisionBasis
                    }`,
                  },
                  {
                    key: "rule",
                    label: "Đánh giá Rule",
                    children: `Trạng thái: ${detail.data.ruleStatus} · Lý do: ${
                      detail.data.ruleReasons.length
                        ? detail.data.ruleReasons.join(", ")
                        : "Không có"
                    } · Policy version: ${
                      detail.data.rulePolicyVersion ?? "Không khả dụng"
                    }`,
                  },
                  {
                    key: "rulePolicy",
                    label: "Ngưỡng policy thực tế",
                    children: detail.data.rulePolicySnapshot
                      ? JSON.stringify(detail.data.rulePolicySnapshot)
                      : "Không có snapshot policy",
                  },
                  {
                    key: "classifier",
                    label: "Đánh giá SystemOne",
                    children: `Trạng thái: ${detail.data.classifierStatus} · Điểm: ${
                      detail.data.classifierScore != null
                        ? detail.data.classifierScore.toFixed(4)
                        : "Không có điểm"
                    } · Ngưỡng config v${
                      detail.data.classifierConfigVersion ?? "—"
                    }: ${
                      detail.data.classifierThreshold != null
                        ? detail.data.classifierThreshold
                        : "—"
                    } · Model: ${detail.data.classifierModel ?? "—"} · Prompt: ${
                      detail.data.promptVersion ?? "—"
                    }${
                      detail.data.classifierHttpStatus != null
                        ? ` · HTTP ${detail.data.classifierHttpStatus}`
                        : ""
                    }`,
                  },
                  {
                    key: "features",
                    label: `Snapshot đặc trưng (${detail.data.featureVersion})`,
                    children: (
                      <code>{JSON.stringify(detail.data.featureSnapshot)}</code>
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
                    label: "Correlation / Request ID",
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
                        · {sibling.evaluationPhase} · {sibling.finalStatus} ·
                        SystemOne: {sibling.classifierStatus} ·{" "}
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
