import { BackButton } from "../../../shared/ui/BackAction";
import {
  FilterOutlined,
  AuditOutlined,
  UnorderedListOutlined,
} from "@ant-design/icons";
import { isTransferReference } from "../../transfers/v1/transfer-status-api";
import { formatMoney } from "../../../shared/lib/money";
import { useEffect, useMemo, useState } from "react";
import { Alert, Button, Descriptions, Spin } from "antd";
import { useQuery } from "@tanstack/react-query";
import { Link, useLocation, useNavigate } from "react-router-dom";
import type { AuthResponse } from "../../../shared/auth/contracts";
import { ApiError, type ApiClient } from "../../../shared/api/client";
import { canExportAudit } from "../../../shared/auth/feature-policy";
import { isApiId } from "../../../shared/lib/id";
import { Heading, Panel, date } from "../../../components/shared";
import {
  auditApi,
  auditFilterSchema,
  auditFilterQuery,
  outcomes,
  type AuditSearchFilters,
} from "./audit-search-api";
import { AuditExportAction } from "./AuditExportAction";
import {
  displayCode,
  entities,
  roleNames,
  reasons,
} from "../../../shared/lib/staff-labels";
import { auditOutcomes, auditActions, auditFields } from "./audit-labels";
import { StatusLabel } from "../../../shared/ui/StaffRecords";
import styles from "./AuditSearch.module.css";

const fields = [
  ["reference", 31],
  ["correlationId", 64],
  ["actorUserId", 19],
  ["action", 64],
  ["entityType", 32],
  ["entityId", 64],
] as const;
type Draft = Record<
  (typeof fields)[number][0] | "actorType" | "outcome" | "from" | "to",
  string
>;
const empty: Draft = {
  reference: "",
  correlationId: "",
  actorUserId: "",
  action: "",
  entityType: "",
  entityId: "",
  actorType: "",
  outcome: "",
  from: "",
  to: "",
};
export function parseAuditDraft(draft: Draft) {
  const value: Record<string, string> = {};
  for (const [key, raw] of Object.entries(draft)) {
    if (!raw.trim()) continue;
    if (key === "from" || key === "to") {
      const wire = `${raw}:00Z`;
      const time = new Date(wire);
      if (
        !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(raw) ||
        !Number.isFinite(time.getTime()) ||
        time.toISOString().slice(0, 16) !== raw
      )
        throw new Error("Thời gian không hợp lệ.");
      value[key] = time.toISOString();
    } else value[key] = raw.trim();
  }
  return auditFilterSchema.parse(value);
}

export function AuditRead({
  user,
  client,
  ending,
}: {
  user: AuthResponse["user"];
  client: ApiClient;
  ending: boolean;
}) {
  const location = useLocation();
  const navigate = useNavigate();
  const auditId = location.pathname.match(/^\/staff\/audit\/([^/]+)$/)?.[1];
  const searchState = useMemo(() => {
    const query = new URLSearchParams(location.search);
    const parsed = auditFilterSchema.safeParse(Object.fromEntries(query));
    const page = Number(query.get("page") ?? "0");
    const size = Number(query.get("size") ?? "20");
    return {
      filters: parsed.success ? parsed.data : {},
      page,
      size,
      valid:
        parsed.success &&
        Number.isInteger(page) &&
        page >= 0 &&
        Number.isInteger(size) &&
        size >= 1 &&
        size <= 100,
    };
  }, [location.search]);
  const { filters, page, size } = searchState;
  const [draft, setDraft] = useState(empty);
  useEffect(() => {
    const next = { ...empty, ...searchState.filters };
    for (const key of ["from", "to"] as const) {
      if (next[key]) next[key] = new Date(next[key]).toISOString().slice(0, 16);
    }
    setDraft(next);
  }, [searchState]);
  function applyFilters(
    next: AuditSearchFilters,
    nextPage = 0,
    nextSize = size,
  ) {
    const query = auditFilterQuery(next);
    query.set("page", String(nextPage));
    query.set("size", String(nextSize));
    void navigate("/staff/audit?" + query.toString());
  }
  const [invalid, setInvalid] = useState(false);
  const scope = [
    "staff-v1",
    user.userId,
    [...user.roles].sort().join(","),
    "audit",
  ];
  const options = { retry: false as const, staleTime: 0, gcTime: 0 };
  const list = useQuery({
    queryKey: [...scope, filters, page, size],
    queryFn: ({ signal }) =>
      auditApi.search(client, { ...filters, page, size }, signal),
    enabled: !auditId && !ending && searchState.valid,
    ...options,
  });
  const detail = useQuery({
    queryKey: [...scope, "detail", auditId],
    queryFn: ({ signal }) => auditApi.detail(client, auditId ?? "", signal),
    enabled: !!auditId && isApiId(auditId) && !ending,
    ...options,
  });
  const result = list.isError || ending ? undefined : list.data;
  const record = detail.isError || ending ? undefined : detail.data;
  function problem(error: unknown, retry: () => void) {
    const status = error instanceof ApiError ? error.meta.status : 0;
    return (
      <Alert
        role="alert"
        type="error"
        message={
          status === 403
            ? "Bạn không còn quyền xem dữ liệu này."
            : status === 404
              ? "Không tìm thấy dữ liệu trong phạm vi được phép."
              : "Không thể tải dữ liệu. Vui lòng thử lại."
        }
        description={
          error instanceof ApiError && error.meta.correlationId
            ? `Mã hỗ trợ ${error.meta.correlationId}`
            : undefined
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
  return (
    <>
      <Heading
        title="Nhật ký kiểm toán"
        sub={
          canExportAudit(user)
            ? "Tra cứu, kiểm tra chi tiết và xuất nhật ký theo bộ lọc."
            : "Bạn có thể tra cứu và xem chi tiết nhật ký."
        }
      />
      {auditId ? (
        <div className={styles.detailGrid}>
          {record && result?.items.length ? (
            <aside className={styles.resultNavigation}>
              <h2>Kết quả tra cứu</h2>
              {result.items.map((item) => (
                <Link
                  key={item.auditId}
                  to={`/staff/audit/${item.auditId}${location.search}`}
                  aria-current={auditId === item.auditId ? "page" : undefined}
                >
                  #{item.auditId} · {displayCode(auditActions, item.action)}
                </Link>
              ))}
            </aside>
          ) : null}
          <Panel icon={<AuditOutlined aria-hidden="true" />} title="Chi tiết">
            <BackButton
              onClick={() => void navigate("/staff/audit" + location.search)}
            >
              Về danh sách
            </BackButton>
            {!isApiId(auditId) && (
              <Alert
                role="alert"
                type="warning"
                message="Mã bản ghi không hợp lệ."
              />
            )}
            {detail.isFetching && <Spin />}
            {detail.isError &&
              problem(detail.error, () => void detail.refetch())}
            {record && (
              <Descriptions
                column={1}
                items={[
                  { key: "id", label: "Mã bản ghi", children: record.auditId },
                  ...(record.amount
                    ? [
                        {
                          key: "amount",
                          label: "Số tiền",
                          children: formatMoney(record.amount),
                        },
                      ]
                    : []),
                  ...(record.afterState?.reasonCode
                    ? [
                        {
                          key: "reason",
                          label: "Mã lý do",
                          children: displayCode(
                            reasons,
                            record.afterState.reasonCode,
                          ),
                        },
                      ]
                    : []),
                  {
                    key: "occurred",
                    label: "Thời gian",
                    children: date(record.occurredAt),
                  },
                  {
                    key: "recorded",
                    label: "Thời điểm ghi nhận",
                    children: date(record.recordedAt),
                  },
                  {
                    key: "actor",
                    label: "Người thực hiện",
                    children: `${displayCode(entities, record.actor.type)} · ${record.actor.userId ?? "—"} · ${displayCode(roleNames, record.actor.role)}`,
                  },
                  {
                    key: "action",
                    label: "Hành động",
                    children: (
                      <span>
                        {displayCode(auditActions, record.action)}
                        <small className={styles.code}>{record.action}</small>
                      </span>
                    ),
                  },
                  {
                    key: "entity",
                    label: "Đối tượng",
                    children:
                      record.entity.type === "TRANSFER" &&
                      isTransferReference(record.entity.id) ? (
                        <Link to={`/staff/transactions/${record.entity.id}`}>
                          {record.entity.id}
                        </Link>
                      ) : (
                        `${displayCode(entities, record.entity.type)} · ${record.entity.id}`
                      ),
                  },
                  {
                    key: "outcome",
                    label: "Kết quả",
                    children: auditOutcomes[record.outcome],
                  },
                  {
                    key: "correlation",
                    label: "Mã truy vết",
                    children: record.correlationId,
                  },
                  {
                    key: "request",
                    label: "Mã yêu cầu",
                    children: record.requestId ?? "—",
                  },
                  {
                    key: "hash",
                    label: "Mã băm bản ghi",
                    children: record.recordHash,
                  },
                  {
                    key: "prev",
                    label: "Mã băm trước đó",
                    children: record.prevHash ?? "—",
                  },
                  {
                    key: "version",
                    label: "Phiên bản mã băm",
                    children: record.hashVersion,
                  },
                ]}
              />
            )}
          </Panel>
        </div>
      ) : (
        <>
          <Panel icon={<FilterOutlined aria-hidden="true" />} title="Bộ lọc">
            <form
              className={styles.filters}
              onSubmit={(event) => {
                event.preventDefault();
                if (ending) return;
                try {
                  applyFilters(parseAuditDraft(draft));
                  setInvalid(false);
                } catch {
                  setInvalid(true);
                }
              }}
            >
              {fields.map(([key, maxLength]) => (
                <label key={key}>
                  {auditFields[key]}
                  <input
                    list={key === "action" ? "audit-actions" : undefined}
                    value={draft[key]}
                    maxLength={maxLength}
                    onChange={(e) =>
                      setDraft({ ...draft, [key]: e.target.value })
                    }
                  />
                </label>
              ))}
              <datalist id="audit-actions">
                {Object.entries(auditActions).map(([code, name]) => (
                  <option key={code} value={code} label={name} />
                ))}
              </datalist>
              <label>
                Loại chủ thể
                <select
                  value={draft.actorType}
                  onChange={(e) =>
                    setDraft({ ...draft, actorType: e.target.value })
                  }
                >
                  <option value="">Tất cả</option>
                  <option value="USER">Người dùng</option>
                  <option value="SYSTEM">Hệ thống</option>
                </select>
              </label>
              <label>
                Kết quả
                <select
                  value={draft.outcome}
                  onChange={(e) =>
                    setDraft({ ...draft, outcome: e.target.value })
                  }
                >
                  <option value="">Tất cả</option>
                  {outcomes.map((v) => (
                    <option key={v} value={v}>
                      {auditOutcomes[v]}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                Từ (UTC, bao gồm)
                <input
                  type="datetime-local"
                  value={draft.from}
                  onChange={(e) => setDraft({ ...draft, from: e.target.value })}
                />
              </label>
              <label>
                Đến (UTC, không bao gồm)
                <input
                  type="datetime-local"
                  value={draft.to}
                  onChange={(e) => setDraft({ ...draft, to: e.target.value })}
                />
              </label>
              {(invalid || !searchState.valid) && (
                <Alert
                  role="alert"
                  type="warning"
                  message="Bộ lọc không hợp lệ. Kiểm tra các mã và độ dài trường. Thời điểm kết thúc phải sau thời điểm bắt đầu."
                />
              )}
              <Button type="primary" htmlType="submit" disabled={ending}>
                Tra cứu
              </Button>
              <Button
                disabled={ending}
                onClick={() => {
                  setDraft(empty);
                  applyFilters({});
                  setInvalid(false);
                }}
              >
                Xóa bộ lọc
              </Button>
            </form>
            {!ending && !list.isError && canExportAudit(user) && (
              <AuditExportAction
                key={user.userId}
                client={client}
                filters={filters}
              />
            )}
          </Panel>
          <Panel
            icon={<UnorderedListOutlined aria-hidden="true" />}
            title="Kết quả tra cứu"
          >
            {list.isFetching && <Spin />}
            {list.isError && problem(list.error, () => void list.refetch())}
            {result && (
              <>
                <p>Dữ liệu lúc {date(result.asOf)}</p>
                {result.items.length ? (
                  <div
                    className={styles.tableRegion}
                    role="region"
                    aria-label="Kết quả kiểm toán"
                    tabIndex={0}
                  >
                    <table className={styles.dataTable}>
                      <thead>
                        <tr>
                          <th scope="col">Thời gian</th>
                          <th scope="col">Hành động và đối tượng</th>
                          <th scope="col">Người thực hiện</th>
                          <th scope="col">Kết quả</th>
                        </tr>
                      </thead>
                      <tbody>
                        {result.items.map((item) => (
                          <tr key={item.auditId}>
                            <td>
                              <Link
                                to={`/staff/audit/${item.auditId}${location.search}`}
                              >
                                #{item.auditId}
                              </Link>
                              <small>{date(item.occurredAt)}</small>
                            </td>
                            <td>
                              <strong>
                                {displayCode(auditActions, item.action)}
                              </strong>
                              <small>
                                {displayCode(entities, item.entity.type)} ·{" "}
                                {item.entity.id}
                              </small>
                              <small>Mã truy vết: {item.correlationId}</small>
                            </td>
                            <td>
                              {displayCode(entities, item.actor.type)} ·{" "}
                              {item.actor.userId ?? "—"} ·{" "}
                              {displayCode(roleNames, item.actor.role)}
                            </td>
                            <td>
                              <StatusLabel code={item.outcome}>
                                {auditOutcomes[item.outcome]}
                              </StatusLabel>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                ) : (
                  <p>Không có bản ghi phù hợp.</p>
                )}
              </>
            )}
            <div className={styles.paging}>
              <label>
                Số dòng mỗi trang{" "}
                <select
                  value={size}
                  onChange={(e) => {
                    applyFilters(filters, 0, Number(e.target.value));
                  }}
                >
                  <option>20</option>
                  <option>50</option>
                  <option>100</option>
                </select>
              </label>
              <div className={styles.pageControls}>
                <span>Trang {page + 1}</span>
                <Button
                  disabled={ending || list.isFetching || !page}
                  onClick={() => applyFilters(filters, page - 1)}
                >
                  Trước
                </Button>
                <Button
                  disabled={
                    ending || list.isFetching || !result || result.page.last
                  }
                  onClick={() => applyFilters(filters, page + 1)}
                >
                  Sau
                </Button>
              </div>
            </div>
          </Panel>
        </>
      )}
    </>
  );
}
