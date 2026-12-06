import { useState } from "react";
import { Alert, Button, Descriptions, Input, Select, Spin } from "antd";
import { useQuery } from "@tanstack/react-query";
import { Link, NavLink, useLocation, useNavigate } from "react-router-dom";
import type { AuthResponse } from "../../../shared/auth/contracts";
import { ApiError, type ApiClient } from "../../../shared/api/client";
import {
  canReadStaffCustomerAccounts,
  canReadStaffCustomerProfile,
  canReviewFraud,
  canReadStaffTransactions,
} from "../../../shared/auth/feature-policy";
import { isApiId } from "../../../shared/lib/id";
import { formatMoney } from "../../../shared/lib/money";
import { Brand, Heading, Panel, date } from "../../../components/shared";
import { staffCustomerApi } from "../v2/staff-customer-api";
import { v1ApprovalApi } from "../../approvals/v2/approval-api";
import { fraudSeverities, fraudStatuses } from "../../fraud/v2/fraud-api";
import {
  FraudReviewAction,
  type ReviewGuard,
} from "../../fraud/v1/FraudReviewAction";
import {
  fraudReviewApi,
  type ReviewFlag,
} from "../../fraud/v1/fraud-review-api";
import { AuditRead } from "../../audit/v1/AuditSearch";
import styles from "../../../layouts/AppLayout.module.css";
import { StaffAccountRead, StaffTransactionRead } from "./StaffLookup";
import { MakerCheckerWorkspace } from "../../approvals/v1/MakerCheckerWorkspace";

type User = AuthResponse["user"];
type Props = {
  auth: AuthResponse;
  client: ApiClient;
  logout: () => Promise<void>;
  ending: boolean;
  securitySettings?: boolean;
};
const staffKey = (user: User, ...parts: unknown[]) => [
  "staff-v1",
  user.userId,
  [...user.roles].sort().join(","),
  ...parts,
];
const queryOptions = { retry: false as const, staleTime: 0, gcTime: 0 };

function Problem({ error, retry }: { error: unknown; retry: () => void }) {
  const message =
    error instanceof ApiError && error.meta.status === 403
      ? "Bạn không còn quyền xem dữ liệu này."
      : error instanceof ApiError && error.meta.status === 404
        ? "Không tìm thấy dữ liệu trong phạm vi được phép."
        : "Không thể tải dữ liệu. Vui lòng thử lại.";
  return (
    <Alert
      type="error"
      role="alert"
      message={message}
      action={<Button onClick={retry}>Thử lại</Button>}
    />
  );
}

function CustomerRead({ user, client }: { user: User; client: ApiClient }) {
  const location = useLocation();
  const navigate = useNavigate();
  const customerId =
    location.pathname.match(/^\/staff\/customers\/([^/]+)$/)?.[1] ?? "";
  const [inputId, setInputId] = useState(customerId);
  const valid = isApiId(customerId);
  const mayProfile = canReadStaffCustomerProfile(user);
  const mayAccounts = canReadStaffCustomerAccounts(user);
  const profile = useQuery({
    queryKey: staffKey(user, "customer", customerId),
    queryFn: ({ signal }) =>
      staffCustomerApi.profile(client, customerId, signal),
    enabled: valid && mayProfile,
    ...queryOptions,
  });
  const accounts = useQuery({
    queryKey: staffKey(user, "accounts", customerId),
    queryFn: ({ signal }) =>
      staffCustomerApi.accounts(client, customerId, signal),
    enabled: valid && mayAccounts,
    ...queryOptions,
  });
  return (
    <>
      <Heading
        title="Thông tin khách hàng"
        sub="Tra cứu chỉ đọc theo customerId trong phạm vi quyền của phiên."
      />
      <Panel title="Tra cứu theo ID">
        <label htmlFor="staff-customer-id">Customer ID</label>
        <div style={{ display: "flex", gap: 12, flexWrap: "wrap" }}>
          <Input
            id="staff-customer-id"
            value={inputId}
            onChange={(event) => setInputId(event.target.value)}
            style={{ maxWidth: 300 }}
          />
          <Button
            type="primary"
            disabled={!isApiId(inputId)}
            onClick={() => void navigate(`/staff/customers/${inputId}`)}
          >
            Xem
          </Button>
        </div>
        <p role="note">Tìm theo số điện thoại chờ contract BE/BA.</p>
      </Panel>
      {customerId && !valid && (
        <Alert
          type="warning"
          role="alert"
          message="Customer ID không hợp lệ."
        />
      )}
      {valid && mayProfile && (
        <Panel title="Hồ sơ">
          {profile.isPending && <Spin />}
          {profile.isError && (
            <Problem
              error={profile.error}
              retry={() => void profile.refetch()}
            />
          )}
          {profile.data && (
            <Descriptions
              column={1}
              items={[
                {
                  key: "id",
                  label: "Customer ID",
                  children: profile.data.customerId,
                },
                {
                  key: "name",
                  label: "Họ tên",
                  children: profile.data.fullName,
                },
                {
                  key: "phone",
                  label: "Điện thoại",
                  children: profile.data.phoneMasked ?? "—",
                },
                {
                  key: "email",
                  label: "Email",
                  children: profile.data.emailMasked ?? "—",
                },
              ]}
            />
          )}
        </Panel>
      )}
      {valid && mayAccounts && (
        <Panel title="Tài khoản">
          {accounts.isPending && <Spin />}
          {accounts.isError && (
            <Problem
              error={accounts.error}
              retry={() => void accounts.refetch()}
            />
          )}
          {accounts.data &&
            (accounts.data.items.length ? (
              <ul>
                {accounts.data.items.map((item) => (
                  <li key={item.accountId}>
                    <Link to={`/staff/accounts/${item.accountId}`}>
                      {item.accountNumberMasked}
                    </Link>{" "}
                    · {formatMoney(item.availableBalance)} · {item.status}
                  </li>
                ))}
              </ul>
            ) : (
              <p>Không có tài khoản trong phạm vi được phép.</p>
            ))}
        </Panel>
      )}
    </>
  );
}

function ApprovalRead({ user, client }: { user: User; client: ApiClient }) {
  const location = useLocation();
  const navigate = useNavigate();
  const approvalId = location.pathname.match(
    /^\/staff\/approvals\/([^/]+)$/,
  )?.[1];
  const [page, setPage] = useState(0);
  const [requestType, setRequestType] = useState<
    "LIMIT_CHANGE" | "ROLE_CHANGE" | undefined
  >();
  const list = useQuery({
    queryKey: staffKey(user, "approvals", page, requestType),
    queryFn: ({ signal }) =>
      v1ApprovalApi.list(client, { page, requestType }, signal),
    enabled: !approvalId,
    ...queryOptions,
  });
  const detail = useQuery({
    queryKey: staffKey(user, "approval", approvalId),
    queryFn: ({ signal }) =>
      v1ApprovalApi.detail(client, approvalId ?? "", signal),
    enabled: !!approvalId && isApiId(approvalId),
    ...queryOptions,
  });
  return (
    <>
      <Heading
        title={approvalId ? "Chi tiết yêu cầu phê duyệt" : "Yêu cầu phê duyệt"}
        sub="Chỉ hiển thị metadata được phép; thao tác duyệt/từ chối thuộc task sau."
      />
      {approvalId ? (
        <Panel title="Chi tiết">
          <Button onClick={() => void navigate("/staff/approvals")}>
            Về danh sách
          </Button>
          <Button
            disabled={!isApiId(approvalId) || detail.isFetching}
            onClick={() => void detail.refetch()}
          >
            Cập nhật trạng thái
          </Button>
          {!isApiId(approvalId) && (
            <Alert type="warning" message="Approval ID không hợp lệ." />
          )}
          {detail.isPending && isApiId(approvalId) && <Spin />}
          {detail.isError && (
            <Problem error={detail.error} retry={() => void detail.refetch()} />
          )}
          {detail.data && !detail.isError && (
            <Descriptions
              column={1}
              items={[
                {
                  key: "id",
                  label: "Approval ID",
                  children: detail.data.approvalId,
                },
                {
                  key: "type",
                  label: "Loại yêu cầu",
                  children: detail.data.requestType,
                },
                {
                  key: "target",
                  label: "Đối tượng",
                  children: `${detail.data.targetType} · ${detail.data.targetId}`,
                },
                {
                  key: "status",
                  label: "Trạng thái",
                  children: detail.data.status,
                },
                {
                  key: "maker",
                  label: "Người tạo",
                  children: `${detail.data.maker.displayName} · ${detail.data.maker.userId}`,
                },
                {
                  key: "checker",
                  label: "Người quyết định",
                  children: detail.data.checker
                    ? `${detail.data.checker.displayName} · ${detail.data.checker.userId}`
                    : "—",
                },
                {
                  key: "created",
                  label: "Tạo lúc",
                  children: date(detail.data.createdAt),
                },
                {
                  key: "decided",
                  label: "Quyết định lúc",
                  children: detail.data.decidedAt
                    ? date(detail.data.decidedAt)
                    : "—",
                },
                {
                  key: "applied",
                  label: "Áp dụng lúc",
                  children: detail.data.appliedAt
                    ? date(detail.data.appliedAt)
                    : "—",
                },
                {
                  key: "note",
                  label: "Ghi chú quyết định",
                  children: detail.data.decisionNote || "—",
                },
                {
                  key: "correlation",
                  label: "Correlation ID",
                  children: detail.data.correlationId,
                },
              ]}
            />
          )}
          <Button disabled>Duyệt / từ chối · chờ task ghi</Button>
        </Panel>
      ) : (
        <Panel title="Danh sách">
          <Select
            aria-label="Loại yêu cầu"
            value={requestType ?? "ALL"}
            style={{ width: 200 }}
            onChange={(value) => {
              setRequestType(
                value === "LIMIT_CHANGE" || value === "ROLE_CHANGE"
                  ? value
                  : undefined,
              );
              setPage(0);
            }}
            options={[
              { value: "ALL", label: "Tất cả" },
              { value: "LIMIT_CHANGE", label: "Hạn mức" },
              { value: "ROLE_CHANGE", label: "Vai trò" },
            ]}
          />
          {list.isPending && <Spin />}
          {list.isError && (
            <Problem error={list.error} retry={() => void list.refetch()} />
          )}
          {list.data &&
            (list.data.items.length ? (
              <ul>
                {list.data.items.map((item) => (
                  <li key={item.approvalId}>
                    <Link to={`/staff/approvals/${item.approvalId}`}>
                      #{item.approvalId}
                    </Link>{" "}
                    · {item.requestType} · {item.status} ·{" "}
                    {date(item.createdAt)}
                  </li>
                ))}
              </ul>
            ) : (
              <p>Không có yêu cầu trong phạm vi được phép.</p>
            ))}
          <Button disabled={!page} onClick={() => setPage(page - 1)}>
            Trước
          </Button>
          <Button
            disabled={!list.data || list.data.page.last}
            onClick={() => setPage(page + 1)}
          >
            Sau
          </Button>
        </Panel>
      )}
    </>
  );
}

function FraudRead({
  user,
  client,
  csrfToken,
  ending,
  mayReview,
  guards,
  onGuard,
  onDenied,
}: {
  user: User;
  client: ApiClient;
  csrfToken: string;
  ending: boolean;
  mayReview: boolean;
  guards: ReadonlyMap<string, ReviewGuard>;
  onGuard: (flagId: string, guard?: ReviewGuard) => void;
  onDenied: () => void;
}) {
  const [page, setPage] = useState(0);
  const [status, setStatus] = useState<
    (typeof fraudStatuses)[number] | undefined
  >();
  const [severity, setSeverity] = useState<
    (typeof fraudSeverities)[number] | undefined
  >();
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [observed, setObserved] = useState<ReviewFlag | null>(null);
  const list = useQuery({
    queryKey: staffKey(user, "fraud", page, status, severity),
    queryFn: ({ signal }) =>
      fraudReviewApi.list(client, { page, status, severity }, signal),
    ...queryOptions,
  });
  const selected = list.isError
    ? undefined
    : observed?.flagId === selectedId
      ? observed
      : list.data?.items.find((item) => item.flagId === selectedId);
  return (
    <>
      <Heading
        title="Cờ rủi ro"
        sub="Xem các cờ rủi ro và kết quả thẩm định."
      />
      <Panel title="Bộ lọc">
        <Select
          aria-label="Trạng thái cờ"
          value={status ?? "ALL"}
          style={{ width: 200 }}
          onChange={(value) => {
            setStatus(fraudStatuses.find((item) => item === value));
            setPage(0);
            setSelectedId(null);
          }}
          options={[
            { value: "ALL", label: "Tất cả" },
            ...fraudStatuses.map((value) => ({ value, label: value })),
          ]}
        />
        <Select
          aria-label="Mức độ"
          value={severity ?? "ALL"}
          style={{ width: 200 }}
          onChange={(value) => {
            setSeverity(fraudSeverities.find((item) => item === value));
            setPage(0);
            setSelectedId(null);
          }}
          options={[
            { value: "ALL", label: "Tất cả" },
            ...fraudSeverities.map((value) => ({ value, label: value })),
          ]}
        />
      </Panel>
      <Panel title="Danh sách">
        {list.isPending && <Spin />}
        {list.isError && (
          <Problem error={list.error} retry={() => void list.refetch()} />
        )}
        {list.data &&
          (list.data.items.length ? (
            <ul>
              {list.data.items.map((item) => (
                <li key={item.flagId}>
                  <Button
                    type="link"
                    onClick={() => {
                      if (selectedId !== item.flagId) setObserved(null);
                      setSelectedId(item.flagId);
                    }}
                  >
                    #{item.flagId}
                  </Button>{" "}
                  · {item.rule.code} · {item.severity} · {item.status}
                </li>
              ))}
            </ul>
          ) : (
            <p>Không có cờ rủi ro trong phạm vi được phép.</p>
          ))}
        <Button
          disabled={!page}
          onClick={() => {
            setSelectedId(null);
            setPage(page - 1);
          }}
        >
          Trước
        </Button>
        <Button
          disabled={!list.data || list.data.page.last}
          onClick={() => {
            setSelectedId(null);
            setPage(page + 1);
          }}
        >
          Sau
        </Button>
      </Panel>
      {selected && (
        <Panel title="Chi tiết cờ rủi ro">
          <Descriptions
            column={1}
            items={[
              {
                key: "reference",
                label: "Reference",
                children: selected.transferReference,
              },
              { key: "rule", label: "Quy tắc", children: selected.rule.code },
              { key: "severity", label: "Mức độ", children: selected.severity },
              { key: "status", label: "Trạng thái", children: selected.status },
              ...(selected.decision
                ? [
                    {
                      key: "decision",
                      label: "Quyết định",
                      children: selected.decision,
                    },
                    {
                      key: "reviewer",
                      label: "Người thẩm định",
                      children: selected.reviewedBy?.displayName ?? "—",
                    },
                    {
                      key: "reviewedAt",
                      label: "Thẩm định lúc",
                      children: selected.reviewedAt
                        ? date(selected.reviewedAt)
                        : "—",
                    },
                  ]
                : []),
              {
                key: "created",
                label: "Tạo lúc",
                children: date(selected.createdAt),
              },
              {
                key: "correlation",
                label: "Correlation ID",
                children: selected.correlationId,
              },
            ]}
          />
          {mayReview && (
            <FraudReviewAction
              key={selected.flagId}
              flag={selected}
              client={client}
              csrfToken={csrfToken}
              ending={ending}
              guard={guards.get(selected.flagId)}
              onGuard={(guard) => onGuard(selected.flagId, guard)}
              onObserved={(flag) => {
                setObserved(flag);
                void list.refetch();
              }}
              onDenied={() => {
                setSelectedId(null);
                setObserved(null);
                onDenied();
              }}
            />
          )}
        </Panel>
      )}
    </>
  );
}

export function V1StaffWorkspace({
  auth,
  client,
  logout,
  ending,
  securitySettings = false,
}: Props) {
  const user = auth.user;
  const [reviewDenied, setReviewDenied] = useState(false);
  const [reviewGuards, setReviewGuards] = useState<
    ReadonlyMap<string, ReviewGuard>
  >(() => new Map());
  const location = useLocation();
  const mayProfile = canReadStaffCustomerProfile(user);
  const mayAccounts = canReadStaffCustomerAccounts(user);
  const mayApprovals =
    user.userType === "STAFF" &&
    user.roles.some((role) => role === "OPERATIONS" || role === "ADMIN");
  const mayFraud =
    user.userType === "STAFF" &&
    user.roles.some((role) =>
      ["OPERATIONS", "ADMIN", "AUDITOR"].includes(role),
    );
  const mayAudit = mayFraud;
  const mayTransactions = canReadStaffTransactions(user);
  const section =
    location.pathname === "/staff/maker-checker"
      ? "maker-checker"
      : location.pathname.startsWith("/staff/transactions")
        ? "transactions"
        : location.pathname.startsWith("/staff/accounts")
          ? "accounts"
          : location.pathname.startsWith("/staff/customers")
            ? "customers"
            : location.pathname.startsWith("/staff/approvals")
              ? "approvals"
              : location.pathname === "/staff/risk"
                ? "risk"
                : location.pathname.startsWith("/staff/audit")
                  ? "audit"
                  : "unknown";
  return (
    <div className={`banking-shell ${styles.shell} ${styles.staffV1}`}>
      <a className="skip-link" href="#staff-main">
        Bỏ qua điều hướng
      </a>
      <aside className={styles.sidebar}>
        <Brand compact />
        <nav className={styles.nav} aria-label="Điều hướng staff">
          {(mayProfile || mayAccounts) && (
            <p>
              <NavLink to="/staff/customers">Khách hàng / tài khoản</NavLink>
            </p>
          )}
          {mayAccounts && (
            <p>
              <NavLink to="/staff/accounts">Tra cứu tài khoản</NavLink>
            </p>
          )}
          {mayTransactions && (
            <p>
              <NavLink to="/staff/transactions">Tra soát giao dịch</NavLink>
            </p>
          )}
          {mayApprovals && (
            <p>
              <NavLink to="/staff/approvals">Yêu cầu phê duyệt</NavLink>
            </p>
          )}
          {mayApprovals && (
            <p>
              <NavLink to="/staff/maker-checker">Tạo và duyệt thay đổi</NavLink>
            </p>
          )}
          {mayFraud && (
            <p>
              <NavLink to="/staff/risk">Cờ rủi ro</NavLink>
            </p>
          )}
          {mayAudit && (
            <p>
              <NavLink to="/staff/audit">Nhật ký kiểm toán</NavLink>
            </p>
          )}
        </nav>
        <div className="workspace-footer">
          <strong>{user.displayName}</strong>Khu vực nhân viên
        </div>
      </aside>
      <div className={styles.workspace}>
        <header className={styles.topbar}>
          <Brand compact />
          <span>{user.displayName}</span>
          {securitySettings && <Link to="/security/devices">Bảo mật</Link>}
          <Button onClick={() => void logout()} loading={ending}>
            Đăng xuất
          </Button>
        </header>
        <main id="staff-main" tabIndex={-1} className={styles.main}>
          {section === "customers" && (mayProfile || mayAccounts) && (
            <CustomerRead user={user} client={client} />
          )}
          {section === "accounts" && mayAccounts && (
            <StaffAccountRead
              key={user.userId + location.pathname}
              user={user}
              client={client}
              ending={ending}
            />
          )}
          {section === "transactions" && mayTransactions && (
            <StaffTransactionRead
              key={user.userId + location.pathname}
              user={user}
              client={client}
              ending={ending}
            />
          )}
          {section === "approvals" && mayApprovals && (
            <ApprovalRead user={user} client={client} />
          )}
          {section === "maker-checker" &&
            mayApprovals &&
            (ending ? (
              <Spin />
            ) : (
              <MakerCheckerWorkspace
                key={[
                  user.userId,
                  ...user.roles,
                  ...user.privileges,
                  auth.session.csrfToken,
                ].join(":")}
                actor={user}
                client={client}
                csrfToken={auth.session.csrfToken}
              />
            ))}
          {section === "risk" && mayFraud && (
            <>
              {reviewDenied && (
                <Alert
                  type="warning"
                  message="Bạn không có quyền thẩm định cờ rủi ro."
                />
              )}
              <FraudRead
                user={user}
                client={client}
                csrfToken={auth.session.csrfToken}
                ending={ending}
                mayReview={canReviewFraud(user) && !reviewDenied}
                guards={reviewGuards}
                onGuard={(flagId, guard) =>
                  setReviewGuards((current) => {
                    const next = new Map(current);
                    if (guard) next.set(flagId, guard);
                    else next.delete(flagId);
                    return next;
                  })
                }
                onDenied={() => {
                  setReviewGuards(new Map());
                  setReviewDenied(true);
                }}
              />
            </>
          )}
          {section === "audit" && mayAudit && (
            <AuditRead user={user} client={client} ending={ending} />
          )}
          {((section === "customers" && !mayProfile && !mayAccounts) ||
            (section === "approvals" && !mayApprovals) ||
            (section === "maker-checker" && !mayApprovals) ||
            (section === "risk" && !mayFraud) ||
            (section === "audit" && !mayAudit) ||
            (section === "accounts" && !mayAccounts) ||
            (section === "transactions" && !mayTransactions) ||
            section === "unknown") && (
            <Alert
              type="error"
              role="alert"
              message="Bạn không có quyền mở khu vực này."
            />
          )}
        </main>
      </div>
    </div>
  );
}
