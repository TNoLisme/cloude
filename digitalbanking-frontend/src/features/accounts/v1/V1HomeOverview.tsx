import { ownerNumber } from "../../../shared/lib/owner-number";
import { TransactionAmount } from "../../../shared/ui/TransactionAmount";
import { useState } from "react";
import { Alert, Button, Select, Spin } from "antd";
import { useQuery } from "@tanstack/react-query";
import { useNavigate } from "react-router-dom";
import { Icon } from "../../../components/icons";
import { date } from "../../../components/shared";
import { formatMoney } from "../../../shared/lib/money";
import { HomeAccountSummary } from "./HomeAccountSummary";
import type { createV1LimitsReadApi } from "../../limits/v1/limits-read-api";
import type { V1AccountSummary } from "./customer-read-api";
import type { createV1HistoryReadApi } from "../../history/v1/history-read-api";
import styles from "./V1HomeOverview.module.css";

export function V1HomeOverview({
  accounts,
  userId,
  history,
  limits,
}: {
  accounts: V1AccountSummary[];
  userId: string;
  history: ReturnType<typeof createV1HistoryReadApi>;
  limits: ReturnType<typeof createV1LimitsReadApi>;
}) {
  const navigate = useNavigate();
  const [showNumbers, setShowNumbers] = useState(false);
  const [selectedId, setSelectedId] = useState(accounts[0]?.accountId);
  const [direction, setDirection] = useState<"DEBIT" | "CREDIT">("DEBIT");
  const account =
    accounts.find((item) => item.accountId === selectedId) ?? accounts[0];
  const incoming = direction === "CREDIT";
  const recent = useQuery({
    queryKey: [
      "v1",
      userId,
      "customer",
      "home-recent",
      account?.accountId,
      direction,
    ],
    queryFn: ({ signal }) =>
      history.list(
        {
          page: 0,
          size: 5,
          status: "COMPLETED",
          accountId: account.accountId,
          direction,
        },
        signal,
      ),
    enabled: !!account,
    retry: false,
    staleTime: 0,
    gcTime: 0,
  });
  const quota = useQuery({
    queryKey: ["v1", userId, "home-limits", account?.accountId],
    queryFn: ({ signal }) => limits.get(account?.accountId, signal),
    enabled: !!account,
    retry: false,
    gcTime: 0,
  });
  if (!account) return null;
  return (
    <div>
      {accounts.length > 1 && (
        <div className={styles.accountSelect}>
          <label htmlFor="home-account">Tài khoản đang xem</label>
          <Select
            id="home-account"
            value={account.accountId}
            key={String(showNumbers)}
            onChange={(id) => {
              setSelectedId(id);
              setShowNumbers(false);
            }}
            options={accounts.map((item, index) => ({
              value: item.accountId,
              label: ownerNumber(item, showNumbers, index + 1),
            }))}
          />
        </div>
      )}
      <div className={styles.grid}>
        <div className={styles.accountColumn}>
          <HomeAccountSummary
            key={`${userId}-${account.accountId}`}
            account={account}
            showNumbers={showNumbers}
            onShowNumbers={setShowNumbers}
            onDetails={() =>
              void navigate(`/customer/accounts/${account.accountId}`)
            }
          />
          <section className={styles.quota} aria-labelledby="home-quota-title">
            <h2 id="home-quota-title">Hạn mức chuyển tiền</h2>
            {quota.isPending && <p role="status">Đang tải hạn mức.</p>}
            {quota.isError && (
              <Alert
                type="error"
                message="Chưa tải được hạn mức."
                action={
                  <Button onClick={() => void quota.refetch()}>Thử lại</Button>
                }
              />
            )}
            {!quota.isError && quota.data && (
              <dl>
                <div>
                  <dt>Mỗi giao dịch</dt>
                  <dd>
                    {quota.data.effectivePerTransactionLimit == null
                      ? "Chưa có thông tin"
                      : formatMoney(quota.data.effectivePerTransactionLimit)}
                  </dd>
                </div>
                <div>
                  <dt>Còn lại hôm nay</dt>
                  <dd>
                    {quota.data.effectiveRemainingDaily == null
                      ? "Chưa có thông tin"
                      : formatMoney(quota.data.effectiveRemainingDaily)}
                  </dd>
                </div>
              </dl>
            )}
          </section>
        </div>
        <section className={styles.recent} aria-labelledby="home-recent-title">
          <header className={styles.header}>
            <div className={styles.title}>
              <Icon name="history" />
              <div>
                <h2 id="home-recent-title">Giao dịch gần đây</h2>
                <p aria-live="polite">
                  {incoming ? "Nhận tiền" : "Chuyển tiền đi"}
                </p>
              </div>
            </div>
            <div
              className={styles.directionChoice}
              role="group"
              aria-label="Loại giao dịch gần đây"
            >
              <Button
                type={incoming ? "default" : "primary"}
                aria-label="Xem 5 giao dịch chuyển đi gần nhất"
                aria-pressed={!incoming}
                onClick={() => setDirection("DEBIT")}
              >
                Chuyển đi
              </Button>
              <Button
                type={incoming ? "primary" : "default"}
                aria-label="Xem 5 giao dịch nhận tiền gần nhất"
                aria-pressed={incoming}
                onClick={() => setDirection("CREDIT")}
              >
                Nhận tiền
              </Button>
            </div>
          </header>
          <div className={styles.body}>
            {recent.isFetching && !recent.isPending && (
              <p role="status">Đang cập nhật giao dịch gần đây.</p>
            )}
            {recent.isPending && (
              <div role="status" className={styles.empty}>
                <Spin /> Đang tải giao dịch
              </div>
            )}
            {recent.isError && (
              <Alert
                type="error"
                showIcon
                role="alert"
                message="Không thể tải giao dịch gần đây."
                action={
                  <Button onClick={() => void recent.refetch()}>Thử lại</Button>
                }
              />
            )}
            {!recent.isError &&
              recent.data &&
              (recent.data.items.length ? (
                <ul className={styles.list}>
                  {recent.data.items.map((item) => (
                    <li key={item.reference}>
                      <button
                        className={styles.transaction}
                        onClick={() =>
                          void navigate(`/customer/history/${item.reference}`)
                        }
                      >
                        <span
                          className={styles.direction}
                          data-incoming={incoming}
                        >
                          <Icon
                            name={incoming ? "arrowDownLeft" : "arrowUpRight"}
                          />
                        </span>
                        <span className={styles.counterparty}>
                          <strong>{item.counterparty.displayName}</strong>
                          <span>{item.counterparty.accountNumberMasked}</span>
                          <small>{date(item.createdAt)}</small>
                        </span>
                        <TransactionAmount
                          className={styles.amount}
                          amount={item.amount}
                          direction={item.direction}
                        />
                        <Icon name="chevronRight" size="sm" />
                      </button>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className={styles.empty}>
                  {incoming
                    ? "Chưa có giao dịch nhận tiền hoàn tất."
                    : "Chưa có giao dịch chuyển đi hoàn tất."}
                </p>
              ))}
          </div>
          <footer className={styles.footer}>
            <Button
              type="link"
              onClick={() => void navigate("/customer/history")}
            >
              Xem lịch sử giao dịch <Icon name="chevronRight" size="sm" />
            </Button>
          </footer>
        </section>
      </div>
    </div>
  );
}
