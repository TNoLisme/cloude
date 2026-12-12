import { useState } from "react";
import { Button } from "antd";
import { Icon } from "../../../components/icons";
import { formatMoney } from "../../../shared/lib/money";
import type { V1AccountSummary } from "./customer-read-api";
import styles from "./V1HomeOverview.module.css";

export function HomeAccountSummary({
  account,
  onDetails,
}: {
  account: V1AccountSummary;
  onDetails: () => void;
}) {
  const [hidden, setHidden] = useState(true);
  return (
    <section className={styles.accountCard} aria-label="Tài khoản VND">
      <div className={styles.accountHeader}>
        <h2>Tài khoản thanh toán</h2>
        <span>{account.currency}</span>
      </div>
      <Button type="text" onClick={onDetails} className={styles.accountNumber}>
        {account.accountNumber ?? account.accountNumberMasked}
        <Icon name="chevronRight" size="sm" />
      </Button>
      <p className={styles.balanceLabel}>Số dư khả dụng</p>
      <div className={styles.balanceRow}>
        <strong aria-live="polite">
          {hidden ? (
            <span aria-label="Số dư đang được che">••••••••</span>
          ) : (
            formatMoney(account.availableBalance)
          )}
        </strong>
        <Button
          type="text"
          aria-label={hidden ? "Hiện số dư" : "Ẩn số dư"}
          aria-pressed={!hidden}
          onClick={() => setHidden((value) => !value)}
          icon={<Icon name={hidden ? "eye" : "eyeOff"} />}
        />
      </div>
    </section>
  );
}
