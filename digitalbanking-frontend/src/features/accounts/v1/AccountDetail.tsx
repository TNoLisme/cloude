import { AccountVisibilityButton } from "../../../shared/ui/AccountVisibilityButton";
import { ownerNumber } from "../../../shared/lib/owner-number";
import { useState } from "react";
import { Descriptions, Tag } from "antd";
import { Panel, date } from "../../../components/shared";
import { formatMoney } from "../../../shared/lib/money";
import type { V1AccountDetail } from "./customer-read-api";

export function AccountDetail({ account }: { account: V1AccountDetail }) {
  const [visible, setVisible] = useState(false);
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
      <p className="balance-value">
        {visible ? formatMoney(account.availableBalance) : "••••••••"}{" "}
        <AccountVisibilityButton
          subject="số dư và số tài khoản"
          visible={visible}
          onChange={setVisible}
        />
      </p>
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
            children: ownerNumber(account, visible),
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
