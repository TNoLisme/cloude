import { accountStates, displayCode } from "../../../shared/lib/staff-labels";
import { TransactionAmount } from "../../../shared/ui/TransactionAmount";
import { BackLink } from "../../../shared/ui/BackAction";
import {
  SearchOutlined,
  FilterOutlined,
  UnorderedListOutlined,
  FileSearchOutlined,
} from "@ant-design/icons";
import { AccountStatusProposal } from "../../approvals/v1/AccountStatusActions";
import { useState } from "react";
import { Alert, Button, Descriptions, Spin } from "antd";
import { useQuery } from "@tanstack/react-query";
import { Link, Navigate, useLocation, useNavigate } from "react-router-dom";
import type { AuthResponse } from "../../../shared/auth/contracts";
import { ApiError, type ApiClient } from "../../../shared/api/client";
import { isApiId } from "../../../shared/lib/id";
import {
  formatMoney,
  wholeVndToMoney,
  moneyToWholeVndInput,
} from "../../../shared/lib/money";
import { Heading, Panel, date } from "../../../components/shared";
import {
  isStaffReference,
  staffFilters,
  staffLookupApi,
} from "./staff-lookup-api";
import styles from "./StaffLookup.module.css";

type Props = { user: AuthResponse["user"]; client: ApiClient; ending: boolean };
const statuses: Record<string, string> = {
  PENDING: "Đang xử lý",
  COMPLETED: "Hoàn tất",
  FAILED: "Thất bại",
};
const directions: Record<string, string> = {
  DEBIT: "Tiền ra",
  CREDIT: "Tiền vào",
  INTERNAL: "Nội bộ",
};
const label = (value: string, labels: Record<string, string>) =>
  Object.hasOwn(labels, value) ? labels[value] : "Chưa hỗ trợ";
const options = { retry: false as const, staleTime: 0, gcTime: 0 };
const scopeKey = (user: Props["user"], ...parts: unknown[]) => [
  "staff-v1",
  user.userId,
  [...user.roles].sort().join(","),
  "lookup",
  ...parts,
];
function ReadError({
  error,
  retry,
  ending,
}: {
  error: unknown;
  retry: () => void;
  ending: boolean;
}) {
  const status = error instanceof ApiError ? error.meta.status : 0;
  return (
    <Alert
      type="error"
      role="alert"
      message={
        status === 403
          ? "Bạn không có quyền xem dữ liệu này."
          : status === 404
            ? "Không tìm thấy dữ liệu trong phạm vi được phép."
            : "Không thể tải dữ liệu. Vui lòng thử lại."
      }
      action={
        status !== 403 &&
        status !== 404 && (
          <Button disabled={ending} onClick={retry}>
            Thử lại
          </Button>
        )
      }
    />
  );
}
export function StaffAccountRead({
  user,
  client,
  ending,
  csrf,
}: Props & { csrf?: string }) {
  const location = useLocation();
  const navigate = useNavigate();
  const id = location.pathname.match(/^\/staff\/accounts\/([^/]+)$/)?.[1] ?? "";
  const [draft, setDraft] = useState(id);
  const valid = isApiId(id);
  const detail = useQuery({
    queryKey: scopeKey(user, "account", id),
    queryFn: ({ signal }) => staffLookupApi.account(client, id, signal),
    enabled: valid && !ending,
    ...options,
  });
  const data = detail.isError ? undefined : detail.data;
  return (
    <>
      <Heading
        title="Chi tiết tài khoản"
        sub="Tra cứu chỉ đọc theo mã tài khoản."
      />
      <Panel
        icon={<SearchOutlined aria-hidden="true" />}
        title="Tra cứu tài khoản"
      >
        <form
          className={styles.filters}
          onSubmit={(event) => {
            event.preventDefault();
            if (isApiId(draft) && !ending)
              void navigate(`/staff/accounts/${draft}`);
          }}
        >
          <label>
            Mã tài khoản
            <input
              value={draft}
              onChange={(event) => setDraft(event.target.value)}
            />
          </label>
          <Button htmlType="submit" disabled={!isApiId(draft) || ending}>
            Xem tài khoản
          </Button>
        </form>
      </Panel>
      {id && !valid && (
        <Alert
          type="warning"
          role="alert"
          message="Mã tài khoản không hợp lệ."
        />
      )}
      {valid && detail.isPending && (
        <div role="status">
          <Spin /> Đang tải tài khoản
        </div>
      )}
      {detail.isError && (
        <ReadError
          error={detail.error}
          retry={() => void detail.refetch()}
          ending={ending}
        />
      )}
      {data && (
        <Panel
          title={data.accountNumberMasked}
          sub={`Cập nhật: ${date(data.asOf)}`}
        >
          <Descriptions
            column={1}
            items={[
              { key: "id", label: "Mã tài khoản", children: data.accountId },
              {
                key: "owner",
                label: "Mã khách hàng",
                children: data.owner.customerId,
              },
              {
                key: "ownerStatus",
                label: "Trạng thái khách hàng",
                children: displayCode(
                  { ACTIVE: "Đang hoạt động", INACTIVE: "Không hoạt động" },
                  data.owner.status,
                ),
              },
              {
                key: "status",
                label: "Trạng thái tài khoản",
                children: displayCode(accountStates, data.status),
              },
              {
                key: "available",
                label: "Số dư khả dụng",
                children: formatMoney(data.availableBalance),
              },
              {
                key: "ledger",
                label: "Số dư sổ cái",
                children: formatMoney(data.ledgerBalance),
              },
              {
                key: "created",
                label: "Ngày tạo",
                children: date(data.createdAt),
              },
              {
                key: "updated",
                label: "Ngày cập nhật",
                children: date(data.updatedAt),
              },
            ]}
          />
          {csrf && !ending && (
            <AccountStatusProposal
              account={data}
              user={user}
              client={client}
              csrf={csrf}
            />
          )}
          <Link to={`/staff/transactions?accountId=${data.accountId}`}>
            Lịch sử tài khoản
          </Link>
        </Panel>
      )}
    </>
  );
}
function FilterForm({
  search,
  apply,
}: {
  search: string;
  apply: (query: URLSearchParams) => void;
}) {
  const [error, setError] = useState("");
  const params = new URLSearchParams(search);
  return (
    <form
      className={styles.filters}
      onSubmit={(event) => {
        event.preventDefault();
        const query = new URLSearchParams();
        for (const [key, value] of new FormData(event.currentTarget)) {
          const text = String(value).trim();
          if (!text) continue;
          if (["minAmount", "maxAmount"].includes(key)) {
            const money = wholeVndToMoney(text);
            if (!money) {
              setError("Nhập số tiền nguyên không âm, ví dụ 20000.");
              return;
            }
            query.set(key, money);
          } else query.set(key, text);
        }
        try {
          const validated = staffFilters(query);
          validated.delete("size");
          setError("");
          apply(validated);
        } catch (cause) {
          setError(
            cause instanceof Error ? cause.message : "Bộ lọc không hợp lệ.",
          );
        }
      }}
    >
      {[
        ["customerId", "Mã khách hàng"],
        ["accountId", "Mã tài khoản"],
        ["from", "Từ thời điểm (ISO, bao gồm)"],
        ["to", "Đến thời điểm (ISO, không bao gồm)"],
        ["minAmount", "Số tiền tối thiểu"],
        ["maxAmount", "Số tiền tối đa"],
      ].map(([name, title]) => (
        <label key={name}>
          {title}
          <input
            name={name}
            defaultValue={
              ["minAmount", "maxAmount"].includes(name)
                ? moneyToWholeVndInput(params.get(name) ?? "")
                : (params.get(name) ?? "")
            }
            inputMode={
              ["minAmount", "maxAmount"].includes(name) ? "numeric" : undefined
            }
            placeholder={
              name === "from" || name === "to"
                ? "2026-12-01T00:00:00+07:00"
                : undefined
            }
          />
        </label>
      ))}
      <label>
        Trạng thái
        <select name="status" defaultValue={params.get("status") ?? ""}>
          <option value="">Tất cả</option>
          {Object.entries(statuses).map(([value, text]) => (
            <option key={value} value={value}>
              {text}
            </option>
          ))}
        </select>
      </label>
      <label>
        Chiều giao dịch (cần mã tài khoản)
        <select name="direction" defaultValue={params.get("direction") ?? ""}>
          <option value="">Tất cả</option>
          {Object.entries(directions).map(([value, text]) => (
            <option key={value} value={value}>
              {text}
            </option>
          ))}
        </select>
      </label>
      <Button htmlType="submit">Lọc</Button>
      <Button onClick={() => apply(new URLSearchParams())}>Xóa bộ lọc</Button>
      {error && <p role="alert">{error}</p>}
    </form>
  );
}
export function StaffTransactionRead({ user, client, ending }: Props) {
  const location = useLocation();
  const navigate = useNavigate();
  const ref = location.pathname.match(/^\/staff\/transactions\/([^/]+)$/)?.[1];
  const [draft, setDraft] = useState(ref ?? "");
  let query = new URLSearchParams();
  let invalid = "";
  try {
    query = staffFilters(new URLSearchParams(location.search));
  } catch (cause) {
    invalid = cause instanceof Error ? cause.message : "Bộ lọc không hợp lệ.";
  }
  const validRef = !!ref && isStaffReference(ref);
  const list = useQuery({
    queryKey: scopeKey(user, "transactions", query.toString()),
    queryFn: ({ signal }) => staffLookupApi.list(client, query, signal),
    enabled: !ref && !invalid && !ending,
    ...options,
  });
  const detail = useQuery({
    queryKey: scopeKey(user, "transaction", ref),
    queryFn: ({ signal }) => staffLookupApi.transaction(client, ref!, signal),
    enabled: validRef && !ending,
    ...options,
  });
  const data = detail.isError ? undefined : detail.data;
  const page = list.isError ? undefined : list.data;
  const goList = (params: URLSearchParams) =>
    void navigate(`/staff/transactions?${params}`);
  if (
    !ref &&
    !invalid &&
    page &&
    Number(query.get("page")) > 0 &&
    Number(query.get("page")) >= page.page.totalPages
  ) {
    query.set("page", String(Math.max(0, page.page.totalPages - 1)));
    return <Navigate replace to={`/staff/transactions?${query}`} />;
  }
  return (
    <>
      <Heading
        title="Tra soát giao dịch"
        sub="Chỉ đọc trong phạm vi quyền của phiên. Thời gian đến không bao gồm mốc đã nhập."
      />
      <Panel
        icon={<SearchOutlined aria-hidden="true" />}
        title="Tra cứu theo mã"
      >
        <form
          className={styles.filters}
          onSubmit={(event) => {
            event.preventDefault();
            if (isStaffReference(draft.trim()) && !ending)
              void navigate(
                `/staff/transactions/${draft.trim()}${location.search}`,
              );
          }}
        >
          <label>
            Mã giao dịch
            <input
              value={draft}
              onChange={(event) => setDraft(event.target.value)}
            />
          </label>
          <Button
            htmlType="submit"
            disabled={!isStaffReference(draft.trim()) || ending}
          >
            Xem giao dịch
          </Button>
        </form>
      </Panel>
      {ref ? (
        <BackLink to={`/staff/transactions${location.search}`}>
          Về danh sách giao dịch
        </BackLink>
      ) : (
        <Panel icon={<FilterOutlined aria-hidden="true" />} title="Bộ lọc">
          <fieldset disabled={ending}>
            <FilterForm
              key={location.search}
              search={location.search}
              apply={goList}
            />
          </fieldset>
        </Panel>
      )}
      {ref && !validRef && (
        <Alert
          type="warning"
          role="alert"
          message="Mã giao dịch không hợp lệ."
        />
      )}
      {!ref && invalid && (
        <Alert type="warning" role="alert" message={invalid} />
      )}
      {((validRef && detail.isPending) ||
        (!ref && !invalid && list.isPending)) && (
        <div role="status">
          <Spin /> Đang tải giao dịch
        </div>
      )}
      {(ref ? detail.isError : list.isError) && (
        <ReadError
          error={ref ? detail.error : list.error}
          retry={() => void (ref ? detail.refetch() : list.refetch())}
          ending={ending}
        />
      )}
      {!ref && !invalid && page && (
        <Panel
          icon={<UnorderedListOutlined aria-hidden="true" />}
          title="Danh sách giao dịch"
          sub={`Cập nhật: ${date(page.asOf)}`}
        >
          {page.items.length ? (
            <ul className={styles.items}>
              {page.items.map((item) => (
                <li key={item.reference}>
                  <Link
                    to={`/staff/transactions/${item.reference}${location.search}`}
                  >
                    {item.reference}
                  </Link>
                  <span>
                    <TransactionAmount
                      amount={item.amount}
                      direction={item.direction}
                    />{" "}
                    · {label(item.status, statuses)} ·{" "}
                    {label(item.direction, directions)}
                  </span>
                  <span>
                    {item.counterparty.displayName} ·{" "}
                    {item.counterparty.accountNumberMasked} ·{" "}
                    {date(item.createdAt)}
                  </span>
                </li>
              ))}
            </ul>
          ) : (
            <p>Không có giao dịch phù hợp.</p>
          )}
          <div className={styles.paging}>
            <Button
              disabled={page.page.first || ending}
              onClick={() => {
                query.set("page", String(page.page.number - 1));
                goList(query);
              }}
            >
              Trang trước
            </Button>
            <span>
              Trang {page.page.number + 1}/{Math.max(1, page.page.totalPages)}
            </span>
            <Button
              disabled={page.page.last || ending}
              onClick={() => {
                query.set("page", String(page.page.number + 1));
                goList(query);
              }}
            >
              Trang sau
            </Button>
          </div>
        </Panel>
      )}
      {ref && data && (
        <Panel
          icon={<FileSearchOutlined aria-hidden="true" />}
          title="Thông tin giao dịch"
        >
          <Descriptions
            column={1}
            items={[
              { key: "ref", label: "Mã giao dịch", children: data.reference },
              {
                key: "amount",
                label: "Số tiền",
                children: (
                  <TransactionAmount
                    amount={data.amount}
                    direction={data.direction}
                  />
                ),
              },
              {
                key: "status",
                label: "Trạng thái",
                children: label(data.status, statuses),
              },
              {
                key: "direction",
                label: "Chiều giao dịch",
                children: label(data.direction, directions),
              },
              {
                key: "source",
                label: "Tài khoản nguồn",
                children: (
                  <Link to={`/staff/accounts/${data.sourceAccount.accountId}`}>
                    {data.sourceAccount.accountNumberMasked}
                  </Link>
                ),
              },
              {
                key: "destination",
                label: "Tài khoản nhận",
                children: (
                  <Link
                    to={`/staff/accounts/${data.destinationAccount.accountId}`}
                  >
                    {data.destinationAccount.accountNumberMasked}
                  </Link>
                ),
              },
              {
                key: "party",
                label: "Đối tác",
                children: data.counterparty.displayName,
              },
              {
                key: "description",
                label: "Nội dung",
                children: data.description || "—",
              },
              {
                key: "created",
                label: "Tạo lúc",
                children: date(data.createdAt),
              },
              {
                key: "completed",
                label: "Hoàn tất lúc",
                children: data.completedAt ? date(data.completedAt) : "—",
              },
              {
                key: "failed",
                label: "Thất bại lúc",
                children: data.failedAt ? date(data.failedAt) : "—",
              },
              {
                key: "correlation",
                label: "Mã hỗ trợ",
                children: data.correlationId,
              },
            ]}
          />
        </Panel>
      )}
    </>
  );
}
