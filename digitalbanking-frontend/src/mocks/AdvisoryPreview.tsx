import { useMemo, useState } from "react";
import { Button, Descriptions, Space } from "antd";
import { delay, http, HttpResponse } from "msw";
import { Heading, Panel } from "../components/shared";
import {
  PreTransferAdvisoryPanel,
  advisoryTimeoutMs,
  type Assessment,
} from "../features/transfers/v1/PreTransferAdvisoryPanel";
import { transferInputSchema } from "../features/transfers/v1/transfer-api";
import { createApiClient } from "../shared/api/client";
import styles from "../layouts/AppLayout.module.css";

const scenarios = [
  { label: "Số tiền cao, người nhận mới", id: "3002", status: "WARNING" },
  { label: "Không có cảnh báo", id: "3005", status: "NO_WARNING" },
  { label: "Chưa đủ lịch sử", id: "3003", status: "INSUFFICIENT_HISTORY" },
  { label: "Phản hồi chậm (quá hạn chờ)", id: "3004", status: "WARNING" },
  { label: "Không đánh giá được", id: "3006", status: "UNAVAILABLE" },
  {
    label: "C2 — Chuyển ít rồi yêu cầu chuyển thêm",
    id: "3007",
    status: "WARNING",
  },
  {
    label: "C3 — Dồn nhiều khoản tới cùng người nhận",
    id: "3008",
    status: "WARNING",
  },
  {
    label: "C4 — Tiền và nhịp chuyển lệch lịch sử",
    id: "3009",
    status: "WARNING",
  },
  {
    label: "C5 — Nhận tiền rồi được yêu cầu chuyển tiếp",
    id: "3010",
    status: "WARNING",
  },
  {
    label: "Burst — Nhiều giao dịch, đổi người nhận",
    id: "3011",
    status: "WARNING",
  },
  { label: "Đỏ — Cần dừng lại xác minh", id: "3012", status: "WARNING" },
] as const;
const amount = "350000.00";
const sourceAccountId = "3001";
const caseByDestination: Record<string, Assessment["caseCode"]> = {
  "3002": "C1",
  "3007": "C2",
  "3008": "C3",
  "3009": "C4",
  "3010": "C5",
};

export const advisoryPreviewHandler = http.post(
  "*/api/v1/transfer-risk-assessment",
  async ({ request }) => {
    const body = await request.json().catch(() => null);
    if (!body || typeof body !== "object") return HttpResponse.error();
    const data = body as Record<string, unknown>;
    const parsed = transferInputSchema.safeParse({
      sourceAccountId: data.sourceAccountId,
      destination: data.destination,
      amount: data.amount,
      currency: data.currency,
      purposeCategory: data.purposeCategory,
    });
    if (
      !parsed.success ||
      parsed.data.sourceAccountId !== sourceAccountId ||
      parsed.data.amount !== amount
    )
      return HttpResponse.error();
    const { destination } = parsed.data;
    const scenario = scenarios.find(
      (item) => "accountId" in destination && item.id === destination.accountId,
    );
    if (!scenario) return HttpResponse.error();
    // The slow scenario outlives the panel deadline on purpose, so the preview
    // exercises "stops waiting" rather than only a late success.
    if (scenario.id === "3004") await delay(advisoryTimeoutMs + 500);
    // 3006 answers with a server problem: the panel must show "cannot assess",
    // never a green "no warning".
    if (scenario.id === "3006")
      return HttpResponse.json(
        {
          type: "about:blank",
          title: "Service unavailable",
          status: 503,
          code: "SERVICE_UNAVAILABLE",
          detail: "Kịch bản dữ liệu tổng hợp để kiểm tra giao diện.",
          instance: "/api/v1/transfer-risk-assessment",
          timestamp: new Date().toISOString(),
          retryable: true,
          correlationId: "advisory-preview",
        },
        {
          status: 503,
          headers: { "Content-Type": "application/problem+json" },
        },
      );
    const response: Assessment = {
      status: scenario.status,
      warningLevel:
        scenario.id === "3012"
          ? "RED"
          : scenario.status === "WARNING"
            ? "YELLOW"
            : "NONE",
      reasons: scenario.id === "3011" ? ["UNUSUAL_TRANSFER_BURST"] : [],
      correlationId: "advisory-preview",
      caseCode: caseByDestination[scenario.id] ?? null,
      questionCode:
        scenario.id === "3007"
          ? "SECOND_TRANSFER_ESCALATION"
          : scenario.id === "3010"
            ? "RECENT_INCOMING_FORWARD"
            : null,
    };
    return HttpResponse.json(response);
  },
);

export function AdvisoryPreview() {
  const client = useMemo(() => createApiClient({ baseUrl: "/api/v1" }), []);
  const [destinationId, setDestinationId] = useState<string>(scenarios[0].id);
  const [confirmed, setConfirmed] = useState(false);
  return (
    <main className={styles.main}>
      <Heading
        title="Xem lại giao dịch"
        sub="Bản xem thử cảnh báo với dữ liệu tổng hợp"
      />
      <Panel narrow title="Chuyển tiền">
        <Space direction="vertical" size="middle" style={{ width: "100%" }}>
          <label>
            Kịch bản{" "}
            <select
              value={destinationId}
              onChange={(event) => {
                setDestinationId(event.target.value);
                setConfirmed(false);
              }}
            >
              {scenarios.map((scenario) => (
                <option key={scenario.id} value={scenario.id}>
                  {scenario.label}
                </option>
              ))}
            </select>
          </label>
          <Descriptions
            column={1}
            items={[
              {
                key: "source",
                label: "Tài khoản nguồn",
                children: "**** **** 3001",
              },
              {
                key: "recipient",
                label: "Tài khoản nhận",
                children: `**** **** ${destinationId}`,
              },
              { key: "amount", label: "Số tiền", children: "350.000 VND" },
            ]}
          />
          {confirmed ? (
            <p role="status">
              Đã xác nhận trong bản xem thử. Không có lệnh chuyển tiền nào được
              gửi.
            </p>
          ) : (
            <>
              <PreTransferAdvisoryPanel
                client={client}
                csrfToken="advisory-preview-fixture"
                draft={{
                  sourceAccountId,
                  destination: { accountId: destinationId },
                  amount,
                  currency: "VND",
                }}
              />
              <Button type="primary" onClick={() => setConfirmed(true)}>
                Xác nhận chuyển tiền
              </Button>
            </>
          )}
        </Space>
      </Panel>
    </main>
  );
}
