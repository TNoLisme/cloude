import { MakerCheckerWorkspace } from "../../approvals/v1/MakerCheckerWorkspace";
import {
  AccountStatusProposal,
  AccountStatusDecision,
} from "../../approvals/v1/AccountStatusActions";
import { RetentionDecision } from "../../approvals/v1/RetentionDecision";
import type { ReactNode } from "react";
import { useState } from "react";
import { Alert, Button, Descriptions, Input, Select, Spin } from "antd";
import { useQuery } from "@tanstack/react-query";
import { Link, NavLink, useLocation, useNavigate } from "react-router-dom";
import type { AuthResponse } from "../../../shared/auth/contracts";
import { ApiError, type ApiClient } from "../../../shared/api/client";
import {
  canExportAudit,
  canReadAdvisoryAssessments,
  canReadStaffCustomerAccounts,
  canReadStaffCustomerProfile,
} from "../../../shared/auth/feature-policy";
import { AdvisoryAssessmentTracePanel } from "./AdvisoryAssessmentTracePanel";
import { isApiId } from "../../../shared/lib/id";
import { formatMoney } from "../../../shared/lib/money";
import { Brand, Heading, Panel, date } from "../../../components/shared";
import { staffCustomerApi } from "../v2/staff-customer-api";
import { AccountDetail } from "../../accounts/v1/AccountDetail";
import { readAccountDetail } from "../../accounts/v1/customer-read-api";
import {
  isTransferReference,
  readTransferStatus,
} from "../../transfers/v1/transfer-status-api";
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
import { auditApi } from "../../audit/v2/audit-api";
import { AuditExportAction } from "../../audit/v1/AuditExportAction";
import {
  auditFilterSearch,
  readAuditFilters,
  fromAuditInstant,
  toAuditInstant,
  validAuditFilters,
  type AppliedAuditFilters,
} from "../../audit/v1/audit-filters";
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
        <p role="note">Dùng mã khách hàng được cấp cho công việc tra soát.</p>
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
                    <Link
                      to={`/staff/accounts/${item.accountId}`}
                      state={{ customerId }}
                    >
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

function StaffAccountRead({
  user,
  client,
  csrf,
}: {
  user: User;
  client: ApiClient;
  csrf: string;
}) {
  const { pathname, state } = useLocation();
  const accountId = pathname.match(/^\/staff\/accounts\/([^/]+)$/)?.[1] ?? "";
  const customerId = state?.customerId;
  const valid = isApiId(accountId);
  const detail = useQuery({
    queryKey: staffKey(user, "account", accountId),
    queryFn: ({ signal }) => readAccountDetail(client, accountId, signal),
    enabled: valid,
    ...queryOptions,
  });
  return (
    <>
      <Heading title="Chi tiết tài khoản" />
      <Link
        to={
          typeof customerId === "string" && isApiId(customerId)
            ? `/staff/customers/${customerId}`
            : "/staff/customers"
        }
      >
        Quay lại tra cứu khách hàng
      </Link>
      {!valid && <Alert type="warning" message="Mã tài khoản không hợp lệ." />}
      {valid && detail.isPending && <Spin />}
      {detail.isError && (
        <Problem error={detail.error} retry={() => void detail.refetch()} />
      )}
      {detail.data && !detail.isError && (
        <>
          <AccountDetail account={detail.data} />
          {detail.isSuccess && !detail.isFetching && (
            <AccountStatusProposal
              key={`${user.userId}:${accountId}:${detail.data.status}`}
              user={user}
              client={client}
              csrf={csrf}
              account={detail.data}
            />
          )}
        </>
      )}
    </>
  );
}

function StaffTransferLookup({
  user,
  client,
}: {
  user: User;
  client: ApiClient;
}) {
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const reference =
    pathname.match(/^\/staff\/transactions\/([^/]+)$/)?.[1] ?? "";
  const [input, setInput] = useState(reference);
  const valid = isTransferReference(reference);
  const detail = useQuery({
    queryKey: staffKey(user, "transfer", reference),
    queryFn: ({ signal }) => readTransferStatus(client, reference, signal),
    enabled: valid,
    ...queryOptions,
  });
  const transfer = detail.isError ? undefined : detail.data;
  return (
    <>
      <Heading title="Tra cứu giao dịch" />
      <Panel title="Tra cứu theo mã tham chiếu">
        <form
          onSubmit={(event) => {
            event.preventDefault();
            const target = input.trim();
            if (!isTransferReference(target)) return;
            if (target === reference) void detail.refetch();
            else void navigate(`/staff/transactions/${target}`);
          }}
        >
          <label htmlFor="staff-transfer-reference">Mã tham chiếu</label>
          <div style={{ display: "flex", gap: 12, flexWrap: "wrap" }}>
            <Input
              id="staff-transfer-reference"
              value={input}
              maxLength={31}
              onChange={(event) => setInput(event.target.value)}
              style={{ maxWidth: 360 }}
            />
            <Button
              htmlType="submit"
              type="primary"
              disabled={!isTransferReference(input.trim())}
              loading={detail.isFetching}
            >
              Tra cứu
            </Button>
          </div>
        </form>
        {reference && !valid && (
          <Alert type="warning" message="Mã tham chiếu không hợp lệ." />
        )}
        {detail.isError && (
          <Problem error={detail.error} retry={() => void detail.refetch()} />
        )}
      </Panel>
      {transfer && (
        <Panel title="Kết quả giao dịch">
          <Descriptions
            column={1}
            items={[
              {
                key: "reference",
                label: "Mã tham chiếu",
                children: transfer.reference,
              },
              { key: "status", label: "Trạng thái", children: transfer.status },
              {
                key: "amount",
                label: "Số tiền",
                children: formatMoney(transfer.amount),
              },
              {
                key: "source",
                label: "Tài khoản nguồn",
                children: (
                  <Link
                    to={`/staff/accounts/${transfer.sourceAccount.accountId}`}
                  >
                    {transfer.sourceAccount.accountNumberMasked}
                  </Link>
                ),
              },
              {
                key: "destination",
                label: "Tài khoản đích",
                children: (
                  <Link
                    to={`/staff/accounts/${transfer.destinationAccount.accountId}`}
                  >
                    {transfer.destinationAccount.accountNumberMasked}
                  </Link>
                ),
              },
              {
                key: "created",
                label: "Tạo lúc",
                children: date(transfer.createdAt),
              },
              ...(transfer.completedAt
                ? [
                    {
                      key: "completed",
                      label: "Hoàn tất lúc",
                      children: date(transfer.completedAt),
                    },
                  ]
                : []),
              ...(transfer.failedAt
                ? [
                    {
                      key: "failed",
                      label: "Thất bại lúc",
                      children: date(transfer.failedAt),
                    },
                  ]
                : []),
            ]}
          />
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
  const [requestType, setRequestType] = useState<
    | "LIMIT_CHANGE"
    | "ROLE_CHANGE"
    | "RETENTION_HOLD"
    | "ACCOUNT_STATUS_CHANGE"
    | undefined
  >();
  const list = useQuery({
    queryKey: staffKey(user, "approvals", page, requestType),
    queryFn: ({ signal }) =>
      approvalApi.list(client, { page, requestType }, signal),
    enabled: !approvalId,
    ...queryOptions,
  });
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
        <Panel title="Chi tiết">
          <Button onClick={() => void navigate("/staff/approvals")}>
            Về danh sách
          </Button>
          {!isApiId(approvalId) && (
            <Alert type="warning" message="Approval ID không hợp lệ." />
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
                  label: "Correlation ID",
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
        <Panel title="Danh sách">
          <Select
            aria-label="Loại yêu cầu"
            value={requestType ?? "ALL"}
            style={{ width: 200 }}
            onChange={(value) => {
              setRequestType(
                value === "LIMIT_CHANGE" ||
                  value === "ROLE_CHANGE" ||
                  value === "ACCOUNT_STATUS_CHANGE" ||
                  value === "RETENTION_HOLD"
                  ? value
                  : undefined,
              );
              setPage(0);
            }}
            options={[
              { value: "ALL", label: "Tất cả" },
              { value: "LIMIT_CHANGE", label: "Hạn mức" },
              { value: "ROLE_CHANGE", label: "Vai trò" },
              { value: "RETENTION_HOLD", label: "Legal hold" },
              { value: "ACCOUNT_STATUS_CHANGE", label: "Trạng thái tài khoản" },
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
        sub="Tra cứu trạng thái cờ và kết quả thẩm định."
      />
      <Panel title="Bộ lọc">
        <Select
          aria-label="Trạng thái cờ"
          value={status ?? "ALL"}
          style={{ width: 200 }}
          onChange={(value) => {
            setStatus(fraudStatuses.find((item) => item === value));
            setPage(0);
            select(null);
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
            select(null);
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
                  <Button type="link" onClick={() => select(item.flagId)}>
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
            select(null);
            setPage(page - 1);
          }}
        >
          Trước
        </Button>
        <Button
          disabled={!list.data || list.data.page.last}
          onClick={() => {
            select(null);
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
                      children: selected.decision,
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

function AuditRead({
  user,
  client,
  ending,
}: {
  user: User;
  client: ApiClient;
  ending: boolean;
}) {
  const location = useLocation();
  const navigate = useNavigate();
  const auditId = location.pathname.match(/^\/staff\/audit\/([^/]+)$/)?.[1];
  const params = new URLSearchParams(location.search);
  const pageParam = params.get("page") ?? "";
  const page =
    /^\d+$/.test(pageParam) && Number(pageParam) <= 2147483647
      ? Number(pageParam)
      : 0;
  const filter = readAuditFilters(params);
  const valid = validAuditFilters(filter);
  const [draft, setDraft] = useState<AppliedAuditFilters>(() => ({
    ...filter,
    from: fromAuditInstant(filter.from),
    to: fromAuditInstant(filter.to),
  }));
  const [failedValidation, setFailedValidation] = useState(false);
  const list = useQuery({
    queryKey: staffKey(user, "audit", page, filter),
    queryFn: ({ signal }) =>
      auditApi.search(client, { page, ...filter }, signal),
    enabled: !auditId && valid,
    ...queryOptions,
  });
  const detail = useQuery({
    queryKey: staffKey(user, "audit-detail", auditId),
    queryFn: ({ signal }) => auditApi.detail(client, auditId ?? "", signal),
    enabled: !!auditId && isApiId(auditId),
    ...queryOptions,
  });
  return (
    <>
      <Heading
        title="Nhật ký kiểm toán"
        sub="Tra cứu và xem chi tiết chỉ đọc theo quyền AUDIT_READ."
      />
      {auditId ? (
        <Panel title="Chi tiết">
          <Button
            onClick={() =>
              void navigate("/staff/audit" + auditFilterSearch(filter, page))
            }
          >
            Về danh sách
          </Button>
          {!isApiId(auditId) && (
            <Alert type="warning" message="Audit ID không hợp lệ." />
          )}
          {detail.isPending && isApiId(auditId) && <Spin />}
          {detail.isError && (
            <Problem error={detail.error} retry={() => void detail.refetch()} />
          )}
          {detail.data && (
            <Descriptions
              column={1}
              items={[
                { key: "id", label: "Audit ID", children: detail.data.auditId },
                {
                  key: "time",
                  label: "Thời gian sự kiện",
                  children: date(detail.data.occurredAt),
                },
                {
                  key: "recorded",
                  label: "Ghi lúc",
                  children: date(detail.data.recordedAt),
                },
                ...(detail.data.amount
                  ? [
                      {
                        key: "amount",
                        label: "Số tiền",
                        children: formatMoney(detail.data.amount),
                      },
                    ]
                  : []),
                ...(detail.data.requestId
                  ? [
                      {
                        key: "request",
                        label: "Request ID",
                        children: detail.data.requestId,
                      },
                    ]
                  : []),
                ...(detail.data.afterState?.reasonCode
                  ? [
                      {
                        key: "reason",
                        label: "Mã lý do",
                        children: detail.data.afterState.reasonCode,
                      },
                    ]
                  : []),
                {
                  key: "hash",
                  label: "Hash bản ghi",
                  children: detail.data.recordHash,
                },
                {
                  key: "hash-version",
                  label: "Phiên bản hash",
                  children: detail.data.hashVersion,
                },
                {
                  key: "action",
                  label: "Hành động",
                  children: detail.data.action,
                },
                {
                  key: "outcome",
                  label: "Kết quả",
                  children: detail.data.outcome,
                },
                {
                  key: "actor",
                  label: "Actor",
                  children: [detail.data.actor.role, detail.data.actor.userId]
                    .filter(Boolean)
                    .join(" · "),
                },
                {
                  key: "entity",
                  label: "Đối tượng",
                  children:
                    detail.data.entity.type === "TRANSFER" &&
                    isTransferReference(detail.data.entity.id) ? (
                      <Link to={`/staff/transactions/${detail.data.entity.id}`}>
                        {detail.data.entity.id}
                      </Link>
                    ) : (
                      `${detail.data.entity.type} · ${detail.data.entity.id}`
                    ),
                },
                {
                  key: "correlation",
                  label: "Correlation ID",
                  children: validAuditFilters({
                    correlationId: detail.data.correlationId,
                  }) ? (
                    <Link
                      to={
                        "/staff/audit" +
                        auditFilterSearch(
                          { correlationId: detail.data.correlationId },
                          0,
                        )
                      }
                    >
                      {detail.data.correlationId}
                    </Link>
                  ) : (
                    detail.data.correlationId
                  ),
                },
              ]}
            />
          )}
        </Panel>
      ) : (
        <>
          <Panel title="Bộ lọc">
            <form
              onSubmit={(event) => {
                event.preventDefault();
                const input = {
                  reference: draft.reference?.trim(),
                  correlationId: draft.correlationId?.trim(),
                  actorUserId: draft.actorUserId?.trim(),
                  action: draft.action?.trim(),
                  from: toAuditInstant(draft.from ?? ""),
                  to: toAuditInstant(draft.to ?? ""),
                };
                setFailedValidation(!validAuditFilters(input));
                if (validAuditFilters(input)) {
                  const search = auditFilterSearch(input, 0);
                  if (search === location.search) void list.refetch();
                  else void navigate("/staff/audit" + search);
                }
              }}
            >
              {(
                [
                  ["reference", "Reference"],
                  ["correlationId", "Correlation ID"],
                  ["actorUserId", "Mã người thực hiện"],
                  ["action", "Hành động"],
                  ["from", "Từ thời điểm (giờ Việt Nam)"],
                  ["to", "Đến thời điểm (giờ Việt Nam, không bao gồm)"],
                ] as const
              ).map(([name, label]) => (
                <div key={name}>
                  <label htmlFor={`audit-filter-${name}`}>{label}</label>
                  <Input
                    id={`audit-filter-${name}`}
                    type={
                      name === "from" || name === "to"
                        ? "datetime-local"
                        : "text"
                    }
                    value={draft[name] ?? ""}
                    maxLength={name === "actorUserId" ? 19 : 64}
                    onChange={(event) =>
                      setDraft({ ...draft, [name]: event.target.value })
                    }
                    style={{ display: "block", maxWidth: 400, marginBottom: 8 }}
                  />
                </div>
              ))}
              <Button htmlType="submit" type="primary">
                Tra cứu
              </Button>
            </form>
            {(failedValidation || !valid) && (
              <Alert
                type="warning"
                message="Bộ lọc chưa hợp lệ. Kiểm tra mã và khoảng thời gian tối đa 366 ngày."
              />
            )}
            {!ending && valid && canExportAudit(user) && (
              <AuditExportAction
                key={user.userId}
                client={client}
                filters={filter}
              />
            )}
          </Panel>
          <Panel title="Danh sách">
            {valid && list.isPending && <Spin />}
            {list.isError && (
              <Problem error={list.error} retry={() => void list.refetch()} />
            )}
            {list.data &&
              (list.data.items.length ? (
                <ul>
                  {list.data.items.map((item) => (
                    <li key={item.auditId}>
                      <Link
                        to={`/staff/audit/${item.auditId}${auditFilterSearch(filter, page)}`}
                      >
                        #{item.auditId}
                      </Link>{" "}
                      · {item.action} · {item.outcome} · {date(item.occurredAt)}
                    </li>
                  ))}
                </ul>
              ) : (
                <p>Không có bản ghi phù hợp.</p>
              ))}
            <Button
              disabled={!page}
              onClick={() =>
                void navigate(
                  "/staff/audit" + auditFilterSearch(filter, page - 1),
                )
              }
            >
              Trước
            </Button>
            <Button
              disabled={!list.data || list.data.page.last}
              onClick={() =>
                void navigate(
                  "/staff/audit" + auditFilterSearch(filter, page + 1),
                )
              }
            >
              Sau
            </Button>
          </Panel>
        </>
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
    user.roles.some((role) => role === "OPERATIONS" || role === "ADMIN");
  const mayFraud =
    user.userType === "STAFF" &&
    user.roles.some((role) =>
      ["OPERATIONS", "ADMIN", "AUDITOR"].includes(role),
    );
  const mayAudit = mayFraud;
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
    <div className={`banking-shell ${styles.shell} ${styles.staffV1}`}>
      <a className="skip-link" href="#staff-main">
        Bỏ qua điều hướng
      </a>
      <aside className={styles.sidebar}>
        <Brand compact />
        <nav className={styles.nav} aria-label="Điều hướng staff">
          {(mayProfile || mayAccounts) && (
            <NavLink to="/staff/customers">Khách hàng / tài khoản</NavLink>
          )}
          {mayApprovals && (
            <NavLink to="/staff/approvals">Yêu cầu phê duyệt</NavLink>
          )}
          {mayAccounts && (
            <NavLink to="/staff/transactions">Tra cứu giao dịch</NavLink>
          )}
          {mayProposeRole && (
            <NavLink to="/staff/roles">Quản trị vai trò</NavLink>
          )}
          {mayApprovals && (
            <NavLink to="/staff/maker-checker">Tạo và duyệt thay đổi</NavLink>
          )}
          {mayFraud && <NavLink to="/staff/risk">Cờ rủi ro</NavLink>}
          {mayAdvisory && (
            <NavLink to="/staff/advisory">Truy vết advisory</NavLink>
          )}
          {mayAudit && <NavLink to="/staff/audit">Nhật ký kiểm toán</NavLink>}
        </nav>
      </aside>
      <div className={styles.workspace}>
        <header className={styles.topbar}>
          <Brand compact />
          <span>{user.displayName}</span>
          {securityTools}
          {securitySettings && <Link to="/security/devices">Bảo mật</Link>}
          <Button onClick={() => void logout()} loading={ending}>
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
            />
          )}
          {section === "transactions" && mayAccounts && (
            <StaffTransferLookup
              key={location.pathname}
              user={user}
              client={client}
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
            <AuditRead
              key={location.search}
              user={user}
              client={client}
              ending={ending}
            />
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
