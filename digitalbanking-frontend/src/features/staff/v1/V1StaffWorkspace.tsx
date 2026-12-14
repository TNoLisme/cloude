import {
  accountStates,
  displayCode,
  roleNames,
  requestNames,
  approvalStatuses,
  entities,
  flagSeverities,
  flagStates,
  ruleTypes,
  flagDecisions,
} from "../../../shared/lib/staff-labels";
import {
  ApprovalRowContent,
  StatusLabel,
  StaffPager,
} from "../../../shared/ui/StaffRecords";
import { BackButton } from "../../../shared/ui/BackAction";
import {
  AuditOutlined,
  CheckSquareOutlined,
  DatabaseOutlined,
  FileSearchOutlined,
  LogoutOutlined,
  SafetyOutlined,
  SearchOutlined,
  TeamOutlined,
  UserOutlined,
  ControlOutlined,
} from "@ant-design/icons";
import { StaffAccountRead, StaffTransactionRead } from "./StaffLookup";
import { AuditRead } from "../../audit/v1/AuditSearch";
import {
  ApprovalScope,
  scopeFilters,
  inScope,
  type Scope,
} from "../../approvals/v1/ApprovalScope";
import { MakerCheckerWorkspace } from "../../approvals/v1/MakerCheckerWorkspace";
import { AccountStatusDecision } from "../../approvals/v1/AccountStatusActions";
import { RetentionDecision } from "../../approvals/v1/RetentionDecision";
import type { ReactNode } from "react";
import { useState } from "react";
import { Alert, Button, Descriptions, Input, Select, Spin } from "antd";
import { useQuery } from "@tanstack/react-query";
import { Link, NavLink, useLocation, useNavigate } from "react-router-dom";
import type { AuthResponse } from "../../../shared/auth/contracts";
import { ApiError, type ApiClient } from "../../../shared/api/client";
import {
  canReadAdvisoryAssessments,
  canReadStaffCustomerAccounts,
  canReadStaffCustomerProfile,
} from "../../../shared/auth/feature-policy";
import { AdvisoryAssessmentTracePanel } from "./AdvisoryAssessmentTracePanel";
import { isApiId } from "../../../shared/lib/id";
import { formatMoney } from "../../../shared/lib/money";
import { Brand, Heading, Panel, date } from "../../../components/shared";
import { staffCustomerApi } from "../v2/staff-customer-api";
import { v1ApprovalApi as approvalApi } from "../../approvals/v2/approval-api";
import {
  LimitDecision,
  LimitProposal,
} from "../../approvals/v1/LimitApprovalActions";
import {
  canManageRoles,
  RoleProposal,
  RoleDecision,
} from "../../approvals/v1/RoleApprovalActions";
import {
  fraudApi,
  fraudSeverities,
  fraudStatuses,
  type FraudFlag,
} from "../../fraud/v2/fraud-api";
import {
  FraudReviewDialog,
  isReviewable,
} from "../../fraud/v1/FraudReviewDialog";
import styles from "../../../layouts/AppLayout.module.css";

type User = AuthResponse["user"];
type Props = {
  auth: AuthResponse;
  client: ApiClient;
  logout: () => Promise<void>;
  ending: boolean;
  securityTools?: ReactNode;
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

function CustomerRead({
  user,
  client,
  csrf,
}: {
  user: User;
  client: ApiClient;
  csrf: string;
}) {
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
        sub="Xem hồ sơ và tài khoản theo mã khách hàng trong phạm vi được cấp quyền."
      />
      <Panel
        icon={<SearchOutlined aria-hidden="true" />}
        title="Tra cứu theo mã khách hàng"
      >
        <label htmlFor="staff-customer-id">Mã khách hàng</label>
        <div style={{ display: "flex", gap: 12, flexWrap: "wrap" }}>
          <Input
            prefix={<UserOutlined aria-hidden="true" />}
            id="staff-customer-id"
            value={inputId}
            onChange={(event) => setInputId(event.target.value)}
            style={{ maxWidth: 300 }}
          />
          <Button
            type="primary"
            icon={<SearchOutlined aria-hidden="true" />}
            disabled={!isApiId(inputId)}
            onClick={() => void navigate(`/staff/customers/${inputId}`)}
          >
            Xem
          </Button>
        </div>
        <p role="note">Dùng mã khách hàng được cấp cho công việc tra soát.</p>
      </Panel>
      {customerId && !valid && (
        <Alert
          type="warning"
          role="alert"
          message="Mã khách hàng không hợp lệ."
        />
      )}
      {valid && mayProfile && (
        <Panel icon={<UserOutlined aria-hidden="true" />} title="Hồ sơ">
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
                  label: "Mã khách hàng",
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
      {profile.data &&
        !profile.isError &&
        profile.data.customerId === customerId && (
          <LimitProposal
            key={customerId}
            customerId={customerId}
            accounts={accounts.isError ? [] : (accounts.data?.items ?? [])}
            client={client}
            csrf={csrf}
          />
        )}
      {valid && mayAccounts && (
        <Panel icon={<DatabaseOutlined aria-hidden="true" />} title="Tài khoản">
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
                    <Link
                      to={`/staff/accounts/${item.accountId}`}
                      state={{ customerId }}
                    >
                      {item.accountNumberMasked}
                    </Link>{" "}
                    · {formatMoney(item.availableBalance)} ·{" "}
                    {displayCode(accountStates, item.status)}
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

function ApprovalRead({
  user,
  client,
  csrf,
}: {
  user: User;
  client: ApiClient;
  csrf: string;
}) {
  const location = useLocation();
  const navigate = useNavigate();
  const approvalId = location.pathname.match(
    /^\/staff\/approvals\/([^/]+)$/,
  )?.[1];
  const [page, setPage] = useState(0);
  const [scope, setScope] = useState<Scope>("all");
  const [requestType, setRequestType] = useState<
    | "LIMIT_CHANGE"
    | "ROLE_CHANGE"
    | "RETENTION_HOLD"
    | "ACCOUNT_STATUS_CHANGE"
    | undefined
  >();
  const list = useQuery({
    queryKey: staffKey(user, "approvals", scope, page, requestType),
    queryFn: ({ signal }) =>
      approvalApi.list(
        client,
        { page, requestType, ...scopeFilters(scope, user) },
        signal,
      ),
    enabled: !approvalId,
    ...queryOptions,
  });
  const rows =
    list.data?.items.filter((row) => inScope(scope, user, row)) ?? [];
  const detail = useQuery({
    queryKey: staffKey(user, "approval", approvalId),
    queryFn: ({ signal }) =>
      approvalApi.detail(client, approvalId ?? "", signal),
    enabled: !!approvalId && isApiId(approvalId),
    ...queryOptions,
  });
  return (
    <>
      <Heading
        title={approvalId ? "Chi tiết yêu cầu phê duyệt" : "Yêu cầu phê duyệt"}
        sub="Theo dõi trạng thái và lịch sử xử lý yêu cầu."
      />
      {approvalId ? (
        <Panel
          icon={<FileSearchOutlined aria-hidden="true" />}
          title="Chi tiết"
        >
          <BackButton onClick={() => void navigate("/staff/approvals")}>
            Về danh sách
          </BackButton>
          {!isApiId(approvalId) && (
            <Alert type="warning" message="Mã yêu cầu không hợp lệ." />
          )}
          {detail.isPending && isApiId(approvalId) && <Spin />}
          {detail.isError && (
            <Problem error={detail.error} retry={() => void detail.refetch()} />
          )}
          {detail.data && (
            <Descriptions
              column={1}
              items={[
                {
                  key: "id",
                  label: "Mã yêu cầu",
                  children: detail.data.approvalId,
                },
                {
                  key: "type",
                  label: "Loại yêu cầu",
                  children: requestNames[detail.data.requestType],
                },
                {
                  key: "target",
                  label: "Đối tượng",
                  children: `${entities[detail.data.targetType]} · ${detail.data.targetId}`,
                },
                {
                  key: "status",
                  label: "Trạng thái",
                  children: (
                    <StatusLabel code={detail.data.status}>
                      {approvalStatuses[detail.data.status]}
                    </StatusLabel>
                  ),
                },
                {
                  key: "maker",
                  label: "Người tạo",
                  children: detail.data.maker.displayName,
                },
                {
                  key: "created",
                  label: "Tạo lúc",
                  children: date(detail.data.createdAt),
                },
                ...(detail.data.checker
                  ? [
                      {
                        key: "checker",
                        label: "Người xử lý",
                        children: detail.data.checker.displayName,
                      },
                    ]
                  : []),
                ...(detail.data.decidedAt
                  ? [
                      {
                        key: "decided",
                        label: "Quyết định lúc",
                        children: date(detail.data.decidedAt),
                      },
                    ]
                  : []),
                ...(detail.data.appliedAt
                  ? [
                      {
                        key: "applied",
                        label: "Áp dụng lúc",
                        children: date(detail.data.appliedAt),
                      },
                    ]
                  : []),
                {
                  key: "correlation",
                  label: "Mã truy vết",
                  children: detail.data.correlationId,
                },
              ]}
            />
          )}
          {detail.data &&
            !detail.isError &&
            detail.data.requestType === "LIMIT_CHANGE" && (
              <LimitDecision
                key={detail.data.approvalId}
                detail={detail.data}
                user={user}
                client={client}
                csrf={csrf}
                onRefresh={() => void detail.refetch()}
              />
            )}
          {detail.data &&
            detail.isSuccess &&
            !detail.isFetching &&
            detail.data.requestType === "ACCOUNT_STATUS_CHANGE" && (
              <AccountStatusDecision
                key={detail.data.approvalId}
                detail={detail.data}
                user={user}
                client={client}
                csrf={csrf}
                onRefresh={() => void detail.refetch()}
              />
            )}
          {detail.data &&
            !detail.isError &&
            detail.data.requestType === "RETENTION_HOLD" && (
              <RetentionDecision
                detail={detail.data}
                user={user}
                client={client}
                csrf={csrf}
                onRefresh={() => void detail.refetch()}
              />
            )}
          {detail.data &&
            !detail.isError &&
            detail.data.requestType === "ROLE_CHANGE" && (
              <RoleDecision
                key={detail.data.approvalId}
                detail={detail.data}
                user={user}
                client={client}
                csrf={csrf}
                onRefresh={() => void detail.refetch()}
              />
            )}
        </Panel>
      ) : (
        <Panel
          icon={<CheckSquareOutlined aria-hidden="true" />}
          title="Theo dõi và xử lý"
        >
          <ApprovalScope
            actor={user}
            scope={scope}
            onChange={(value) => {
              setScope(value);
              setPage(0);
            }}
          />
          <div className="staff-filter">
            <label htmlFor="approval-type">Loại yêu cầu</label>
            <Select
              id="approval-type"
              value={requestType ?? "ALL"}
              onChange={(value) => {
                setRequestType(
                  (
                    Object.keys(requestNames) as (keyof typeof requestNames)[]
                  ).find((type) => type === value),
                );
                setPage(0);
              }}
              options={[
                { value: "ALL", label: "Tất cả loại yêu cầu" },
                ...Object.entries(requestNames).map(([value, label]) => ({
                  value,
                  label,
                })),
              ]}
            />
          </div>
          {list.isPending && <Spin />}
          {list.isError && (
            <Problem error={list.error} retry={() => void list.refetch()} />
          )}
          {list.isSuccess &&
            (rows.length ? (
              <ul className="staff-records">
                {rows.map((item) => (
                  <li key={item.approvalId}>
                    <Link
                      className="staff-record"
                      to={`/staff/approvals/${item.approvalId}`}
                    >
                      <ApprovalRowContent item={item} userId={user.userId} />
                    </Link>
                  </li>
                ))}
              </ul>
            ) : (
              <p role="status">
                {scope === "review"
                  ? "Không có yêu cầu bạn có thể duyệt trên trang này."
                  : "Không có yêu cầu phù hợp."}
              </p>
            ))}
          <StaffPager
            page={page}
            last={!list.data || list.data.page.last}
            onChange={setPage}
          />
        </Panel>
      )}
    </>
  );
}

function FraudRead({
  user,
  client,
  csrf,
}: {
  user: User;
  client: ApiClient;
  csrf: string;
}) {
  const [page, setPage] = useState(0);
  const [status, setStatus] = useState<
    (typeof fraudStatuses)[number] | undefined
  >();
  const [severity, setSeverity] = useState<
    (typeof fraudSeverities)[number] | undefined
  >();
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [updated, setUpdated] = useState<FraudFlag>();
  const [review, setReview] = useState(false);
  const mayReview =
    user.userType === "STAFF" &&
    user.roles.includes("OPERATIONS") &&
    !user.roles.includes("CUSTOMER");
  const list = useQuery({
    queryKey: staffKey(user, "fraud", page, status, severity),
    queryFn: ({ signal }) =>
      fraudApi.list(client, { page, status, severity }, signal),
    ...queryOptions,
  });
  const selected = list.isError
    ? undefined
    : updated?.flagId === selectedId
      ? updated
      : list.data?.items.find((item) => item.flagId === selectedId);
  function select(id: string | null) {
    setSelectedId(id);
    setUpdated(undefined);
    setReview(false);
  }
  return (
    <>
      <Heading
        title="Cờ rủi ro"
        sub="Cờ rủi ro là dấu hiệu cần rà soát. Kết quả thẩm định cờ không thay đổi trạng thái giao dịch."
      />
      <Panel icon={<ControlOutlined aria-hidden="true" />} title="Bộ lọc">
        <div className="staff-filters">
          <div>
            <label htmlFor="flag-state">Trạng thái cờ</label>
            <Select
              id="flag-state"
              value={status ?? "ALL"}
              onChange={(value) => {
                setStatus(fraudStatuses.find((item) => item === value));
                setPage(0);
                select(null);
              }}
              options={[
                { value: "ALL", label: "Tất cả trạng thái" },
                ...fraudStatuses.map((value) => ({
                  value,
                  label: flagStates[value],
                })),
              ]}
            />
          </div>
          <div>
            <label htmlFor="flag-severity">Mức độ rủi ro</label>
            <Select
              id="flag-severity"
              value={severity ?? "ALL"}
              onChange={(value) => {
                setSeverity(fraudSeverities.find((item) => item === value));
                setPage(0);
                select(null);
              }}
              options={[
                { value: "ALL", label: "Tất cả mức độ" },
                ...fraudSeverities.map((value) => ({
                  value,
                  label: flagSeverities[value],
                })),
              ]}
            />
          </div>
        </div>
      </Panel>
      <Panel
        icon={<CheckSquareOutlined aria-hidden="true" />}
        title="Danh sách cờ rủi ro"
      >
        {list.isPending && <Spin />}
        {list.isError && (
          <Problem error={list.error} retry={() => void list.refetch()} />
        )}
        {list.data &&
          (list.data.items.length ? (
            <ul className="staff-records">
              {list.data.items.map((item) => (
                <li key={item.flagId}>
                  <button
                    type="button"
                    className="staff-record"
                    aria-expanded={selectedId === item.flagId}
                    onClick={() => select(item.flagId)}
                  >
                    <span className="staff-record-main">
                      <strong>
                        #{item.flagId} · {ruleTypes[item.rule.type]}
                      </strong>
                      <small>
                        {item.transferReference} · {date(item.createdAt)}
                      </small>
                    </span>
                    <span className="staff-level">
                      Mức độ <strong>{flagSeverities[item.severity]}</strong>
                    </span>
                    <StatusLabel code={item.status}>
                      {flagStates[item.status]}
                    </StatusLabel>
                  </button>
                </li>
              ))}
            </ul>
          ) : (
            <p>Không có cờ rủi ro trong phạm vi được phép.</p>
          ))}
        <StaffPager
          page={page}
          last={!list.data || list.data.page.last}
          onChange={(next) => {
            select(null);
            setPage(next);
          }}
        />
      </Panel>
      {selected && (
        <Panel title="Chi tiết cờ rủi ro">
          <Descriptions
            column={1}
            items={[
              {
                key: "reference",
                label: "Mã giao dịch",
                children: selected.transferReference,
              },
              {
                key: "rule",
                label: "Quy tắc",
                children: (
                  <>
                    {ruleTypes[selected.rule.type]}
                    <small className="staff-code">
                      {selected.rule.code} · Phiên bản {selected.rule.version}
                    </small>
                  </>
                ),
              },
              {
                key: "severity",
                label: "Mức độ",
                children: flagSeverities[selected.severity],
              },
              {
                key: "status",
                label: "Trạng thái",
                children: flagStates[selected.status],
              },
              {
                key: "created",
                label: "Tạo lúc",
                children: date(selected.createdAt),
              },
              {
                key: "correlation",
                label: "Mã truy vết",
                children: selected.correlationId,
              },
              ...(selected.reviewedBy
                ? [
                    {
                      key: "reviewer",
                      label: "Người thẩm định",
                      children: selected.reviewedBy.displayName,
                    },
                  ]
                : []),
              ...(selected.reviewedAt
                ? [
                    {
                      key: "reviewed",
                      label: "Thẩm định lúc",
                      children: date(selected.reviewedAt),
                    },
                  ]
                : []),
              ...(selected.decision
                ? [
                    {
                      key: "decision",
                      label: "Quyết định",
                      children: flagDecisions[selected.decision],
                    },
                  ]
                : []),
            ]}
          />
          {mayReview && isReviewable(selected) && (
            <Button type="primary" onClick={() => setReview(true)}>
              Thẩm định cờ
            </Button>
          )}
          {mayReview && review && (
            <FraudReviewDialog
              flag={selected}
              client={client}
              csrf={csrf}
              onClose={() => setReview(false)}
              onStatus={(current) => {
                setUpdated(current);
                void list.refetch();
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
  securityTools,
  securitySettings = false,
}: Props) {
  const user = auth.user;
  const location = useLocation();
  const mayProfile = canReadStaffCustomerProfile(user);
  const mayAccounts = canReadStaffCustomerAccounts(user);
  const mayApprovals =
    user.userType === "STAFF" &&
    !user.roles.includes("CUSTOMER") &&
    user.roles.some((role) => role === "OPERATIONS" || role === "ADMIN");
  const mayFraud =
    user.userType === "STAFF" &&
    user.roles.some((role) =>
      ["OPERATIONS", "ADMIN", "AUDITOR"].includes(role),
    );
  const mayAudit = mayFraud;
  const isAuditor = user.roles.includes("AUDITOR");
  const auditLink = mayAudit && (
    <NavLink to="/staff/audit">
      <AuditOutlined aria-hidden="true" />
      Nhật ký kiểm toán
    </NavLink>
  );
  const mayProposeRole = canManageRoles(user);
  const mayAdvisory = canReadAdvisoryAssessments(user);
  const section =
    location.pathname === "/staff/maker-checker"
      ? "maker-checker"
      : location.pathname.startsWith("/staff/customers")
        ? "customers"
        : /^\/staff\/accounts(?:\/|$)/.test(location.pathname)
          ? "accounts"
          : /^\/staff\/transactions(?:\/|$)/.test(location.pathname)
            ? "transactions"
            : location.pathname === "/staff/roles"
              ? "roles"
              : location.pathname.startsWith("/staff/approvals")
                ? "approvals"
                : location.pathname === "/staff/risk"
                  ? "risk"
                  : /^\/staff\/advisory(?:\/|$)/.test(location.pathname)
                    ? "advisory"
                    : location.pathname.startsWith("/staff/audit")
                      ? "audit"
                      : "unknown";
  return (
    <div
      className={`banking-shell staff-workspace ${styles.shell} ${styles.staffV1}`}
    >
      <a className="skip-link" href="#staff-main">
        Bỏ qua điều hướng
      </a>
      <aside className={styles.sidebar}>
        <Brand compact />
        <nav className={styles.nav} aria-label="Điều hướng nhân viên">
          {isAuditor && auditLink}
          {(mayProfile || mayAccounts) && (
            <NavLink to="/staff/customers">
              <TeamOutlined aria-hidden="true" />
              Khách hàng / tài khoản
            </NavLink>
          )}
          {mayApprovals && (
            <NavLink to="/staff/approvals">
              <CheckSquareOutlined aria-hidden="true" />
              Yêu cầu phê duyệt
            </NavLink>
          )}
          {mayAccounts && (
            <NavLink to="/staff/transactions">
              <SearchOutlined aria-hidden="true" />
              Tra cứu giao dịch
            </NavLink>
          )}
          {mayProposeRole && (
            <NavLink to="/staff/roles">
              <SafetyOutlined aria-hidden="true" />
              Quản trị vai trò
            </NavLink>
          )}
          {mayApprovals && (
            <NavLink to="/staff/maker-checker">
              <ControlOutlined aria-hidden="true" />
              Tạo đề xuất
            </NavLink>
          )}
          {mayFraud && (
            <NavLink to="/staff/risk">
              <SafetyOutlined aria-hidden="true" />
              Cờ rủi ro
            </NavLink>
          )}
          {mayAdvisory && (
            <NavLink to="/staff/advisory">
              <FileSearchOutlined aria-hidden="true" />
              Lịch sử đánh giá rủi ro
            </NavLink>
          )}
          {!isAuditor && auditLink}
        </nav>
      </aside>
      <div className={styles.workspace}>
        <header className={styles.topbar}>
          <Brand compact />
          <div className="staff-operator">
            <UserOutlined aria-hidden="true" />
            <span>
              <strong>{user.displayName}</strong>
              <small className="staff-identity">
                {user.roles.map((role) => (
                  <span key={role}>{roleNames[role]}</span>
                ))}
                {user.privileges.includes("CHECKER") && (
                  <span className="staff-checker">
                    {mayApprovals
                      ? "Có quyền duyệt theo phạm vi"
                      : "Đặc quyền phê duyệt"}
                  </span>
                )}
              </small>
            </span>
          </div>
          {securityTools}
          {securitySettings && <Link to="/security/devices">Bảo mật</Link>}
          <Button
            className="banking-logout"
            icon={<LogoutOutlined aria-hidden="true" />}
            onClick={() => void logout()}
            loading={ending}
          >
            Đăng xuất
          </Button>
        </header>
        <main id="staff-main" tabIndex={-1} className={styles.main}>
          {section === "customers" && (mayProfile || mayAccounts) && (
            <CustomerRead
              user={user}
              client={client}
              csrf={auth.session.csrfToken}
            />
          )}
          {section === "maker-checker" && mayApprovals && (
            <MakerCheckerWorkspace
              key={user.userId + auth.session.csrfToken}
              actor={user}
              client={client}
              csrfToken={auth.session.csrfToken}
            />
          )}
          {section === "approvals" && mayApprovals && (
            <ApprovalRead
              key={[user.userId, ...user.roles, ...user.privileges].join("|")}
              user={user}
              client={client}
              csrf={auth.session.csrfToken}
            />
          )}
          {section === "accounts" && mayAccounts && (
            <StaffAccountRead
              user={user}
              client={client}
              csrf={auth.session.csrfToken}
              ending={ending}
            />
          )}
          {section === "transactions" && mayAccounts && (
            <StaffTransactionRead
              key={user.userId + location.pathname}
              user={user}
              client={client}
              ending={ending}
            />
          )}
          {section === "roles" && mayProposeRole && (
            <RoleProposal
              user={user}
              client={client}
              csrf={auth.session.csrfToken}
            />
          )}
          {section === "risk" && mayFraud && (
            <FraudRead
              key={staffKey(user).join("|")}
              user={user}
              client={client}
              csrf={auth.session.csrfToken}
            />
          )}
          {section === "advisory" && mayAdvisory && (
            <AdvisoryAssessmentTracePanel user={user} client={client} />
          )}
          {section === "audit" && mayAudit && (
            <AuditRead user={user} client={client} ending={ending} />
          )}
          {((section === "customers" && !mayProfile && !mayAccounts) ||
            ((section === "accounts" || section === "transactions") &&
              !mayAccounts) ||
            (section === "roles" && !mayProposeRole) ||
            (section === "maker-checker" && !mayApprovals) ||
            (section === "approvals" && !mayApprovals) ||
            (section === "risk" && !mayFraud) ||
            (section === "advisory" && !mayAdvisory) ||
            (section === "audit" && !mayAudit) ||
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
