import { Descriptions, Tag } from "antd";
import { Panel, date } from "../../../components/shared";
import { formatMoney } from "../../../shared/lib/money";
import type { V1AccountDetail } from "./customer-read-api";

export function AccountDetail({ account }: { account: V1AccountDetail }) {
  const status =
    account.status === "ACTIVE"
      ? "Đang hoạt động"
      : account.status === "LOCKED"
        ? "Đã khóa"
        : account.status === "CLOSED"
          ? "Đã đóng"
          : "Trạng thái chưa hỗ trợ";
  return (
    <Panel narrow title="Tài khoản VND">
      <p className="balance-value">{formatMoney(account.availableBalance)}</p>
      <Descriptions
        column={1}
        colon={false}
        items={[
          {
            key: "owner",
            label: "Mã khách hàng",
            children: account.owner.customerId,
          },
          {
            key: "number",
            label: "Số tài khoản",
            children: account.accountNumber ?? account.accountNumberMasked,
          },
          { key: "currency", label: "Loại tiền", children: account.currency },
          { key: "status", label: "Trạng thái", children: <Tag>{status}</Tag> },
          {
            key: "created",
            label: "Ngày mở",
            children: date(account.createdAt),
          },
          { key: "asof", label: "Cập nhật", children: date(account.asOf) },
        ]}
      />
    </Panel>
  );
}
