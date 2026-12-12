import { useQuery } from "@tanstack/react-query";
import { Alert, Descriptions } from "antd";
import { Icon } from "../../../components/icons";
import { Panel, date } from "../../../components/shared";
import type { ApiClient } from "../../../shared/api/client";
import { formatMoney } from "../../../shared/lib/money";
import { readTransferStatus, type TransferStatus } from "./transfer-status-api";
import styles from "./TransferSummary.module.css";

export function TransferReceipt({
  client,
  userId,
  reference,
  status,
  receipt,
}: {
  client: ApiClient;
  userId: string;
  reference: string;
  status: "COMPLETED" | "FAILED";
  receipt?: TransferStatus;
}) {
  // A terminal 422 Problem has a reference but no receipt fields.
  const detail = useQuery({
    queryKey: ["v1", userId, "transfer-receipt", reference],
    queryFn: ({ signal }) => readTransferStatus(client, reference, signal),
    enabled: !receipt,
    retry: false,
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
    gcTime: 0,
  });
  const candidate = receipt ?? detail.data;
  const result =
    candidate?.reference === reference && candidate.status === status
      ? candidate
      : undefined;
  return (
    <Panel
      narrow
      title={
        status === "COMPLETED" ? "Chuyển tiền thành công" : "Giao dịch thất bại"
      }
    >
      <div className={styles.summary}>
        <div className="banking-status-icon" data-failed={status === "FAILED"}>
          <Icon name={status === "COMPLETED" ? "check" : "close"} />
        </div>
        {result && (
          <div className={styles.amountBlock}>
            <span>Số tiền chuyển</span>
            <p className={styles.amount}>
              {formatMoney(result.amount)} <small>({result.currency})</small>
            </p>
          </div>
        )}
        <Descriptions
          className={styles.details}
          layout="vertical"
          colon={false}
          column={1}
          items={[
            { key: "reference", label: "Mã giao dịch", children: reference },
            ...(status === "FAILED"
              ? [
                  {
                    key: "status",
                    label: "Trạng thái",
                    children: "Thất bại",
                  },
                ]
              : []),
            ...(result
              ? [
                  {
                    key: "source",
                    label: "Tài khoản nguồn",
                    children: result.sourceAccount.accountNumberMasked,
                  },
                  {
                    key: "destination",
                    label: "Tài khoản nhận",
                    children: result.destinationAccount.accountNumberMasked,
                  },
                  {
                    key: "created",
                    label: result.completedAt
                      ? "Thời gian hoàn thành giao dịch"
                      : "Thời điểm tạo",
                    children: (
                      <time dateTime={result.completedAt ?? result.createdAt}>
                        {date(result.completedAt ?? result.createdAt)}
                      </time>
                    ),
                  },
                ]
              : []),
          ]}
        />
      </div>
      {!receipt && detail.isPending && <p role="status">Đang tải biên nhận…</p>}
      {!result && (receipt || !detail.isPending) && (
        <Alert
          type="warning"
          message="Chưa tải được chi tiết biên nhận. Hãy kiểm tra trong Lịch sử giao dịch hoặc Đối chiếu kết quả / tra soát."
        />
      )}
    </Panel>
  );
}
