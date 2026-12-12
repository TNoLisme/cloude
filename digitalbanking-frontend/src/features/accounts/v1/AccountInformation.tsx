import { useState, type FormEvent } from "react";
import { Alert, Button, Spin } from "antd";
import { AccountVisibilityButton } from "../../../shared/ui/AccountVisibilityButton";
import { ownerNumber } from "../../../shared/lib/owner-number";

import { useQuery } from "@tanstack/react-query";
import { useNavigate } from "react-router-dom";
import {
  formatMoney,
  formatMinorUnits,
  moneyToMinorUnits,
} from "../../../shared/lib/money";
import type { createV1CustomerReadApi } from "./customer-read-api";
import styles from "./AccountInformation.module.css";

export function AccountInformation({
  reader,
  userId,
  customerId,
  displayName,
  accountId,
}: {
  reader: ReturnType<typeof createV1CustomerReadApi>;
  userId: string;
  customerId?: string | null;
  displayName: string;
  accountId: string;
}) {
  const navigate = useNavigate();
  const [visible, setVisible] = useState(false);
  const [selected, setSelected] = useState(accountId);
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [error, setError] = useState("");
  const accounts = useQuery({
    queryKey: ["v1", userId, customerId, "customer", "accounts"],
    queryFn: ({ signal }) => reader.accounts(signal),
    retry: false,
    staleTime: 0,
  });
  const items = accounts.data?.items ?? [];
  const total = items.reduce(
    (sum, item) => sum + moneyToMinorUnits(item.availableBalance),
    0n,
  );
  const totalLabel = formatMinorUnits(total);
  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (!items.some((item) => item.accountId === selected)) {
      setError("Vui lòng chọn tài khoản.");
      return;
    }
    if (from && to && from >= to) {
      setError("Ngày đến (không bao gồm) phải sau ngày từ.");
      return;
    }
    const params = new URLSearchParams({ accountId: selected });
    if (from)
      params.set("from", new Date(`${from}T00:00:00+07:00`).toISOString());
    if (to) params.set("to", new Date(`${to}T00:00:00+07:00`).toISOString());
    void navigate(`/customer/history?${params}`);
  };

  if (accounts.isPending)
    return (
      <div role="status">
        <Spin /> Đang tải tài khoản
      </div>
    );
  if (accounts.isError)
    return (
      <Alert
        type="error"
        showIcon
        role="alert"
        message="Không thể tải danh sách tài khoản."
        action={
          <Button onClick={() => void accounts.refetch()}>Thử lại</Button>
        }
      />
    );
  if (!items.length) return <p>Chưa có tài khoản.</p>;

  return (
    <div className={styles.page}>
      <section
        className={styles.overview}
        aria-label="Tài khoản nguồn"
        aria-busy={accounts.isFetching}
      >
        <div className={styles.summary}>
          <div className={styles.summaryHeading}>
            <h2>Tổng số dư</h2>
            <AccountVisibilityButton
              subject="số dư và số tài khoản"
              visible={visible}
              onChange={setVisible}
            />
          </div>
          <div className={styles.ring}>
            <span
              aria-label={
                visible ? "Tổng số dư khả dụng" : "Số dư đang được che"
              }
            >
              {visible ? totalLabel : "••••••••"}
            </span>
          </div>
        </div>
        <div className={styles.accounts}>
          <h2>{items.length} tài khoản</h2>
          <ul className={styles.list}>
            {items.map((item, index) => (
              <li key={item.accountId}>
                <button
                  className={styles.account}
                  aria-pressed={selected === item.accountId}
                  onClick={() => {
                    setSelected(item.accountId);
                    setError("");
                  }}
                >
                  <span className={styles.owner}>{displayName}</span>
                  <span className={styles.accountLine}>
                    <strong>
                      {ownerNumber(
                        item,
                        visible,
                        items.length > 1 ? index + 1 : undefined,
                      )}
                    </strong>
                    <strong>
                      {visible
                        ? formatMoney(item.availableBalance).replace(/ ₫$/, "")
                        : "••••••••"}{" "}
                      <small>{item.currency}</small>
                    </strong>
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </div>
      </section>
      <section aria-labelledby="account-history-title">
        <h2 id="account-history-title" className={styles.sectionTitle}>
          Truy vấn lịch sử giao dịch
        </h2>
        <form className={styles.search} onSubmit={submit}>
          <h3>Tìm kiếm</h3>
          <div className={styles.field}>
            <label htmlFor="account-history-account">Số tài khoản</label>
            <select
              id="account-history-account"
              value={selected}
              onChange={(event) => {
                setSelected(event.target.value);
                setError("");
              }}
            >
              <option value="" disabled>
                Chọn tài khoản
              </option>
              {items.map((item, index) => (
                <option key={item.accountId} value={item.accountId}>
                  {ownerNumber(
                    item,
                    visible,
                    items.length > 1 ? index + 1 : undefined,
                  )}{" "}
                  / {displayName} ({item.currency})
                </option>
              ))}
            </select>
          </div>
          <div className={styles.field}>
            <span>Khoảng thời gian</span>
            <div className={styles.dateRange}>
              <label>
                Từ ngày
                <input
                  type="date"
                  value={from}
                  onChange={(event) => setFrom(event.target.value)}
                  aria-describedby={error ? "account-history-error" : undefined}
                />
              </label>
              <span className={styles.arrow} aria-hidden="true">
                →
              </span>
              <label>
                Đến ngày (không bao gồm)
                <input
                  type="date"
                  value={to}
                  min={from || undefined}
                  onChange={(event) => setTo(event.target.value)}
                  aria-describedby={error ? "account-history-error" : undefined}
                />
              </label>
            </div>
            <Button type="primary" htmlType="submit">
              Truy vấn
            </Button>
          </div>
          {error && (
            <p id="account-history-error" role="alert" className={styles.error}>
              {error}
            </p>
          )}
        </form>
      </section>
    </div>
  );
}
