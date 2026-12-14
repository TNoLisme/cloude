import { AccountNumberField } from "../../../shared/ui/AccountNumberField";
import { ownerNumber } from "../../../shared/lib/owner-number";
import { Alert, Button, Spin } from "antd";
import { useState } from "react";
import {
  DownOutlined,
  FilterOutlined,
  UpOutlined,
  ClockCircleOutlined,
  SwapOutlined,
} from "@ant-design/icons";
import { useQuery } from "@tanstack/react-query";
import { Navigate, useLocation, useNavigate } from "react-router-dom";
import { ApiError, type ApiClient } from "../../../shared/api/client";
import { historyApi } from "./history-api";
import type { createV1HistoryReadApi } from "../v1/history-read-api";
import type { createV1CustomerReadApi } from "../../accounts/v1/customer-read-api";
import { customerApi } from "../../accounts/v2/customer-api";
import { TransactionAmount } from "../../../shared/ui/TransactionAmount";
import { BackButton } from "../../../shared/ui/BackAction";
import {
  wholeVndToMoney,
  moneyToWholeVndInput,
} from "../../../shared/lib/money";
import { Heading, Panel, date } from "../../../components/shared";
import styles from "./HistoryView.module.css";
import { purposeLabels } from "../../transfers/v1/transfer-purpose";

const statusText: Record<string, string> = {
  PENDING: "Đang xử lý",
  COMPLETED: "Hoàn tất",
  FAILED: "Thất bại",
};
const directionText: Record<string, string> = {
  DEBIT: "Tiền ra",
  CREDIT: "Tiền vào",
  INTERNAL: "Nội bộ",
};
const label = (value: string, dictionary: Record<string, string>) =>
  Object.hasOwn(dictionary, value) ? dictionary[value] : "Chưa hỗ trợ";
export function HistoryView({
  client,
  userId,
  mode,
  reference,
  scenario,
  v1History,
  v1Customer,
}: {
  client: ApiClient;
  userId: string;
  mode: "authPreview" | "customerPreview" | "v1";
  reference?: string;
  scenario?: string;
  v1History?: ReturnType<typeof createV1HistoryReadApi>;
  v1Customer?: ReturnType<typeof createV1CustomerReadApi>;
}) {
  const location = useLocation(),
    navigate = useNavigate();
  const params = new URLSearchParams(location.search);
  const status = "COMPLETED";
  const accountId = params.get("accountId") ?? "";
  const direction = ["DEBIT", "CREDIT", "INTERNAL"].includes(
    params.get("direction") ?? "",
  )
    ? (params.get("direction") ?? "")
    : "";
  const from = params.get("from") ?? "",
    to = params.get("to") ?? "";
  const minAmount = params.get("minAmount") ?? "",
    maxAmount = params.get("maxAmount") ?? "";
  const localDay = (value: string) =>
    value && !Number.isNaN(Date.parse(value))
      ? new Date(Date.parse(value) + 7 * 60 * 60_000).toISOString().slice(0, 10)
      : "";
  const [draft, setDraft] = useState({
    accountId,
    direction,
    from: localDay(from),
    to: localDay(to),
    minAmount: moneyToWholeVndInput(minAmount),
    maxAmount: moneyToWholeVndInput(maxAmount),
  });
  const [filterError, setFilterError] = useState("");
  const [showNumbers, setShowNumbers] = useState(false);
  const [filtersOpen, setFiltersOpen] = useState(true);
  const rawPage = params.get("page") ?? "0";
  const page =
    /^(0|[1-9][0-9]*)$/.test(rawPage) && Number.isSafeInteger(Number(rawPage))
      ? Number(rawPage)
      : 0;
  const goList = (nextPage = page, overrides?: Record<string, string>) => {
    const query = new URLSearchParams(
      mode === "v1" ? undefined : { [mode]: "v2" },
    );
    query.set("status", status);
    if (nextPage) query.set("page", String(nextPage));
    for (const key of [
      "accountId",
      "direction",
      "from",
      "to",
      "minAmount",
      "maxAmount",
    ]) {
      const value = overrides ? overrides[key] : params.get(key);
      if (value) query.set(key, value);
    }
    void navigate(`/customer/history?${query}`);
  };
  const accountList = useQuery({
    queryKey: [mode, userId, "history-accounts"],
    queryFn: ({ signal }) =>
      v1Customer
        ? v1Customer.accounts(signal)
        : customerApi.accounts(client, signal),
    enabled: !reference,
    retry: false,
  });
  const applyFilters = () => {
    if (draft.direction && !draft.accountId)
      return setFilterError("Chọn tài khoản khi lọc chiều giao dịch.");
    if (
      (draft.minAmount && !wholeVndToMoney(draft.minAmount)) ||
      (draft.maxAmount && !wholeVndToMoney(draft.maxAmount))
    )
      return setFilterError("Nhập số tiền nguyên không âm, ví dụ 20000.");
    if (
      draft.minAmount &&
      draft.maxAmount &&
      BigInt(draft.minAmount) > BigInt(draft.maxAmount)
    )
      return setFilterError("Số tiền tối thiểu phải không lớn hơn tối đa.");
    if (draft.from && draft.to && draft.from >= draft.to)
      return setFilterError("Ngày đến (không bao gồm) phải sau ngày từ.");
    setFilterError("");
    const atStart = (value: string) =>
      value ? new Date(`${value}T00:00:00+07:00`).toISOString() : "";
    goList(0, {
      ...draft,
      minAmount: wholeVndToMoney(draft.minAmount) ?? "",
      maxAmount: wholeVndToMoney(draft.maxAmount) ?? "",
      from: atStart(draft.from),
      to: atStart(draft.to),
    });
  };
  const list = useQuery({
    queryKey: [
      mode,
      userId,
      "history",
      status,
      accountId,
      direction,
      from,
      to,
      minAmount,
      maxAmount,
      page,
      scenario,
    ],
    queryFn: ({ signal }) =>
      v1History
        ? v1History.list(
            {
              page,
              status,
              accountId: accountId || undefined,
              direction: (direction || undefined) as
                | "DEBIT"
                | "CREDIT"
                | "INTERNAL"
                | undefined,
              from: from || undefined,
              to: to || undefined,
              minAmount: minAmount || undefined,
              maxAmount: maxAmount || undefined,
            },
            signal,
          )
        : historyApi.list(
            client,
            {
              page,
              status,
              accountId: accountId || undefined,
              direction: direction || undefined,
              from: from || undefined,
              to: to || undefined,
              minAmount: minAmount || undefined,
              maxAmount: maxAmount || undefined,
            },
            signal,
          ),
    enabled: !reference,
    retry: false,
  });
  const detail = useQuery({
    queryKey: [mode, userId, "transaction", reference, scenario],
    queryFn: ({ signal }) =>
      v1History
        ? v1History.detail(reference!, signal)
        : historyApi.detail(client, reference!, signal),
    enabled: Boolean(reference),
    retry: false,
  });
  const current = reference ? detail : list;
  if (
    !reference &&
    list.data &&
    page > 0 &&
    page >= list.data.page.totalPages
  ) {
    const corrected = new URLSearchParams(location.search);
    corrected.set("page", String(Math.max(0, list.data.page.totalPages - 1)));
    return <Navigate to={`/customer/history?${corrected}`} replace />;
  }
  return (
    <>
      <Heading
        title={reference ? "Chi tiết giao dịch" : "Lịch sử giao dịch"}
        sub={
          mode === "v1"
            ? "Các giao dịch đã hoàn tất của bạn."
            : "Các giao dịch mô phỏng đã hoàn tất của bạn."
        }
      />
      {reference ? (
        <div className={styles.backRow}>
          <BackButton onClick={() => goList(page)}>Về lịch sử</BackButton>
        </div>
      ) : (
        <section
          className={styles.filterBox}
          aria-labelledby="history-filter-title"
        >
          <header className={styles.filterHeader}>
            <span aria-hidden="true">
              <FilterOutlined />
            </span>
            <div className={styles.filterHeading}>
              <h2 id="history-filter-title">Bộ lọc giao dịch</h2>
              <p>Tìm giao dịch theo tài khoản, thời gian và số tiền</p>
            </div>
            <Button
              className={styles.filterToggle}
              icon={
                filtersOpen ? (
                  <UpOutlined aria-hidden="true" />
                ) : (
                  <DownOutlined aria-hidden="true" />
                )
              }
              aria-expanded={filtersOpen}
              aria-controls="history-filter-fields"
              onClick={() => {
                setShowNumbers(false);
                setFiltersOpen((open) => !open);
              }}
            >
              {filtersOpen ? "Thu gọn bộ lọc" : "Mở rộng bộ lọc"}
            </Button>
          </header>
          <div id="history-filter-fields" hidden={!filtersOpen}>
            <div className={styles.filters}>
              <label htmlFor="history-account">Tài khoản</label>
              <AccountNumberField
                visible={showNumbers}
                onChange={setShowNumbers}
                canReveal={!!v1Customer && !!accountList.data?.items.length}
              >
                <select
                  id="history-account"
                  value={draft.accountId}
                  onChange={(event) =>
                    setDraft({
                      ...draft,
                      accountId: event.target.value,
                      direction: "",
                    })
                  }
                >
                  <option value="">Tất cả</option>
                  {accountList.data?.items.map((account, index, items) => (
                    <option key={account.accountId} value={account.accountId}>
                      {v1Customer
                        ? ownerNumber(
                            account,
                            showNumbers,
                            items.length > 1 ? index + 1 : undefined,
                          )
                        : account.accountNumberMasked}
                    </option>
                  ))}
                </select>
              </AccountNumberField>
              <label htmlFor="history-direction">Chiều giao dịch</label>
              <select
                id="history-direction"
                value={draft.direction}
                disabled={!draft.accountId}
                onChange={(event) =>
                  setDraft({ ...draft, direction: event.target.value })
                }
              >
                <option value="">Tất cả</option>
                <option value="DEBIT">Tiền ra</option>
                <option value="CREDIT">Tiền vào</option>
                <option value="INTERNAL">Nội bộ</option>
              </select>
              <label htmlFor="history-from">Từ ngày</label>
              <input
                id="history-from"
                type="date"
                value={draft.from}
                onChange={(event) =>
                  setDraft({ ...draft, from: event.target.value })
                }
              />
              <label htmlFor="history-to">Đến ngày (không bao gồm)</label>
              <input
                id="history-to"
                type="date"
                value={draft.to}
                onChange={(event) =>
                  setDraft({ ...draft, to: event.target.value })
                }
              />
              <label htmlFor="history-min">Số tiền tối thiểu</label>
              <input
                id="history-min"
                inputMode="numeric"
                placeholder="0"
                value={draft.minAmount}
                onChange={(event) =>
                  setDraft({ ...draft, minAmount: event.target.value })
                }
              />
              <label htmlFor="history-max">Số tiền tối đa</label>
              <input
                id="history-max"
                inputMode="numeric"
                placeholder="0"
                value={draft.maxAmount}
                onChange={(event) =>
                  setDraft({ ...draft, maxAmount: event.target.value })
                }
              />
              <Button
                type="primary"
                icon={<FilterOutlined aria-hidden="true" />}
                onClick={applyFilters}
              >
                Lọc
              </Button>
              {filterError && <span role="alert">{filterError}</span>}
            </div>
          </div>
        </section>
      )}
      {current.isPending && (
        <div role="status">
          <Spin /> Đang tải giao dịch
        </div>
      )}
      {current.isError && (
        <Alert
          type="error"
          showIcon
          message={
            current.error instanceof ApiError &&
            current.error.meta.status === 403
              ? "Bạn không có quyền xem giao dịch này."
              : current.error instanceof ApiError &&
                  current.error.meta.status === 404
                ? "Không tìm thấy giao dịch."
                : reference
                  ? "Không thể tải chi tiết giao dịch."
                  : "Không thể tải lịch sử giao dịch."
          }
          action={
            <Button onClick={() => void current.refetch()}>Thử lại</Button>
          }
        />
      )}
      {!reference && list.data && (
        <Panel title="Giao dịch của tôi">
          {list.data.items.length === 0 ? (
            <p>Chưa có giao dịch phù hợp.</p>
          ) : (
            <div
              className={styles.tableRegion}
              role="region"
              aria-label="Danh sách giao dịch"
              tabIndex={0}
            >
              <table className={styles.dataTable}>
                <thead>
                  <tr>
                    <th scope="col">Thời gian</th>
                    <th scope="col">Người giao dịch / mã giao dịch</th>
                    <th scope="col">Chiều</th>
                    <th scope="col">Số tiền</th>
                    <th scope="col">Trạng thái</th>
                  </tr>
                </thead>
                <tbody>
                  {list.data.items.map((item) => (
                    <tr key={item.reference}>
                      <td>{date(item.createdAt)}</td>
                      <td>
                        <button
                          className={styles.rowLink}
                          onClick={() =>
                            void navigate(
                              `/customer/history/${item.reference}${location.search}`,
                            )
                          }
                        >
                          <strong>{item.counterparty.displayName}</strong>
                          <small>{item.counterparty.accountNumberMasked}</small>
                          <small>{item.reference}</small>
                        </button>
                      </td>
                      <td>{label(item.direction, directionText)}</td>
                      <td className={styles.moneyCell}>
                        <TransactionAmount
                          amount={item.amount}
                          direction={item.direction}
                        />
                      </td>
                      <td>
                        <span
                          className={styles.statusBadge}
                          data-status={item.status}
                        >
                          {label(item.status, statusText)}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          <div className={styles.paging}>
            <Button
              disabled={list.data.page.first}
              onClick={() => goList(page - 1)}
            >
              Trang trước
            </Button>
            <span>
              Trang {list.data.page.number + 1}/
              {Math.max(1, list.data.page.totalPages)}
            </span>
            <Button
              disabled={list.data.page.last}
              onClick={() => goList(page + 1)}
            >
              Trang sau
            </Button>
          </div>
        </Panel>
      )}
      {reference && detail.data && (
        <section
          className={styles.detailCard}
          aria-labelledby="transaction-info-title"
        >
          <header className={styles.detailHeader}>
            <span className={styles.detailIcon} aria-hidden="true">
              <SwapOutlined />
            </span>
            <h2 id="transaction-info-title">Thông tin giao dịch</h2>
          </header>
          <div
            className={styles.amountHero}
            data-direction={detail.data.direction}
          >
            <span>Số tiền giao dịch</span>
            <p>
              <TransactionAmount
                className={`${styles.detailAmount} ${detail.data.amount.length > 17 ? styles.longAmount : ""}`}
                amount={detail.data.amount}
                direction={detail.data.direction}
              />
            </p>
            <div className={styles.transactionTime}>
              <ClockCircleOutlined aria-hidden="true" />
              <span>Thời gian giao dịch</span>
              <time dateTime={detail.data.createdAt}>
                {date(detail.data.createdAt)}
              </time>
            </div>
          </div>
          <dl className={styles.detailGrid}>
            <div className={styles.fullWidth}>
              <dt>Mã giao dịch</dt>
              <dd className={styles.reference}>{detail.data.reference}</dd>
            </div>
            <div>
              <dt>Đối tác</dt>
              <dd>{detail.data.counterparty.displayName}</dd>
            </div>
            <div>
              <dt>Tài khoản đối tác</dt>
              <dd>{detail.data.counterparty.accountNumberMasked}</dd>
            </div>
            <div className={styles.fullWidth}>
              <dt>Nội dung</dt>
              <dd>{detail.data.description || "—"}</dd>
            </div>
            <div className={styles.fullWidth}>
              <dt>Mục đích chuyển tiền</dt>
              <dd>{purposeLabels[detail.data.purposeCategory ?? "UNKNOWN"]}</dd>
            </div>
          </dl>
        </section>
      )}
    </>
  );
}

export function RecentTransactions({
  client,
  userId,
  mode,
}: {
  client: ApiClient;
  userId: string;
  mode: "authPreview" | "customerPreview";
}) {
  const navigate = useNavigate();
  const recent = useQuery({
    queryKey: [userId, "recent-transactions"],
    queryFn: ({ signal }) =>
      historyApi.list(
        client,
        { page: 0, size: 5, status: "COMPLETED" },
        signal,
      ),
    retry: false,
  });
  return (
    <Panel title="Giao dịch gần đây">
      {recent.isPending && (
        <div role="status">
          <Spin /> Đang tải giao dịch gần đây
        </div>
      )}
      {recent.isError && (
        <Alert
          type="error"
          message="Không thể tải giao dịch gần đây."
          action={
            <Button onClick={() => void recent.refetch()}>Thử lại</Button>
          }
        />
      )}
      {recent.data &&
        (recent.data.items.length ? (
          <div className={styles.items}>
            {recent.data.items.map((item) => (
              <button
                className={styles.item}
                key={item.reference}
                type="button"
                onClick={() =>
                  void navigate(
                    `/customer/history/${item.reference}?${mode}=v2`,
                  )
                }
              >
                <span>
                  <strong>{item.counterparty.displayName}</strong>
                  <small>{date(item.createdAt)}</small>
                </span>
                <TransactionAmount
                  amount={item.amount}
                  direction={item.direction}
                />
              </button>
            ))}
          </div>
        ) : (
          <p>Chưa có giao dịch gần đây.</p>
        ))}
      <Button onClick={() => void navigate(`/customer/history?${mode}=v2`)}>
        Xem lịch sử
      </Button>
    </Panel>
  );
}
