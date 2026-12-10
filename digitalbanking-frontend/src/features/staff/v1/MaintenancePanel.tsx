import {
  CheckCircleOutlined,
  DatabaseOutlined,
  EyeOutlined,
  LockOutlined,
  ReloadOutlined,
  SafetyOutlined,
  UnlockOutlined,
  FolderOpenOutlined,
} from "@ant-design/icons";
import { useEffect, useRef, useState } from "react";
import {
  Alert,
  Button,
  Form,
  Input,
  List,
  Modal,
  Select,
  Space,
  Tabs,
  Typography,
} from "antd";
import { useNavigate } from "react-router-dom";
import { z } from "zod";
import type { AuthResponse } from "../../../shared/auth/contracts";
import { ApiError, type ApiClient } from "../../../shared/api/client";
import type { components } from "../../../shared/api/generated/openapi";
import { isApiId } from "../../../shared/lib/id";
import {
  ApprovalActionDialog,
  type ApprovalAction,
} from "../../approvals/v1/ApprovalActionDialog";
const holdsSchema = z
  .array(
    z.object({
      holdId: z.string().uuid(),
      scopeType: z.enum([
        "CUSTOMER",
        "ACCOUNT",
        "TRANSFER",
        "AUDIT_LOG",
        "DATA_SCOPE",
      ]),
      scopeId: z.string().max(64),
      reasonCode: z.enum(["INVESTIGATION", "DISPUTE", "LEGAL_REQUEST"]),
      status: z.enum(["ACTIVE", "RELEASED"]),
      version: z.number().int().positive(),
    }),
  )
  .max(100);
const backfillSchema = z.object({
  customerIds: z.array(z.string().refine(isApiId)).max(100),
  applied: z.number().int().min(0).max(100),
  nextCustomerId: z.string().regex(/^(0|[1-9][0-9]{0,18})$/),
  dryRun: z.boolean(),
});
export function MaintenancePanel({
  client,
  auth,
}: {
  client: ApiClient;
  auth: AuthResponse;
}) {
  const [open, setOpen] = useState(false),
    [busy, setBusy] = useState(false),
    [message, setMessage] = useState("");
  const [customer, setCustomer] = useState(""),
    [after, setAfter] = useState("0"),
    [batch, setBatch] = useState<z.infer<typeof backfillSchema>>();
  const [holds, setHolds] = useState<z.infer<typeof holdsSchema>>([]),
    [scopeType, setScopeType] =
      useState<components["schemas"]["RetentionHoldRequest"]["scopeType"]>(
        "DATA_SCOPE",
      ),
    [scopeId, setScopeId] = useState("ALL"),
    [reasonCode, setReason] =
      useState<components["schemas"]["RetentionHoldRequest"]["reasonCode"]>(
        "INVESTIGATION",
      ),
    [action, setAction] = useState<ApprovalAction>();
  const active = useRef<AbortController | null>(null);
  const content = useRef<HTMLDivElement>(null);
  const navigate = useNavigate();
  useEffect(
    () => () => active.current?.abort(),
    [auth.user.userId, auth.session.absoluteExpiresAt],
  );
  const close = () => {
    active.current?.abort();
    active.current = null;
    setOpen(false);
    setBusy(false);
    setHolds([]);
    setBatch(undefined);
    setAction(undefined);
    setMessage("");
  };
  async function run(work: (signal: AbortSignal) => Promise<void>) {
    if (active.current) return;
    const request = new AbortController();
    active.current = request;
    setBusy(true);
    setMessage("");
    try {
      await work(request.signal);
    } catch (error) {
      if (!request.signal.aborted)
        setMessage(
          error instanceof ApiError
            ? error.message
            : "Không thể kiểm tra kết quả. Vui lòng tải lại.",
        );
    } finally {
      if (active.current === request) {
        active.current = null;
        setBusy(false);
        requestAnimationFrame(() => {
          if (!request.signal.aborted && !active.current)
            content.current?.focus();
        });
      }
    }
  }
  async function refresh(signal: AbortSignal) {
    const response = await client.request("/admin/retention/holds", { signal });
    if (!signal.aborted) setHolds(holdsSchema.parse(response.data));
  }
  const allowed =
    auth.user.userType === "STAFF" &&
    auth.user.roles.includes("ADMIN") &&
    !auth.user.roles.includes("CUSTOMER");
  if (!allowed) return null;
  const validScope =
    scopeType === "DATA_SCOPE"
      ? scopeId === "ALL"
      : scopeType === "TRANSFER"
        ? /^[A-Za-z0-9._:-]{1,64}$/.test(scopeId)
        : isApiId(scopeId);
  return (
    <>
      <Button
        icon={<DatabaseOutlined aria-hidden="true" />}
        onClick={() => {
          setOpen(true);
          void run(refresh);
        }}
      >
        Vận hành dữ liệu
      </Button>
      <Modal
        className="staff-maintenance"
        title={
          <span>
            <DatabaseOutlined aria-hidden="true" /> Vận hành dữ liệu
          </span>
        }
        open={open}
        onCancel={close}
        footer={null}
        width={720}
        destroyOnHidden
      >
        <div
          ref={content}
          tabIndex={-1}
          role="group"
          aria-label="Nội dung vận hành dữ liệu"
        >
          {message && (
            <Alert role="status" showIcon type="info" message={message} />
          )}
          <Tabs
            items={[
              {
                key: "limits",
                label: "Hạn mức mặc định",
                icon: <SafetyOutlined aria-hidden="true" />,
                children: (
                  <Space direction="vertical" style={{ width: "100%" }}>
                    <p>
                      Policy CUSTOMER: 5 triệu/giao dịch, 20 triệu/ngày. Chỉ cấp
                      cho khách hàng chưa có lịch sử cấu hình; không thay đổi
                      hạn mức đã duyệt hoặc usage.
                    </p>
                    <Form.Item
                      label="Sau customer ID (0 để bắt đầu)"
                      htmlFor="maintenance-after"
                    >
                      <Input
                        id="maintenance-after"
                        value={after}
                        disabled={busy}
                        onChange={(e) => {
                          setAfter(e.target.value);
                          setBatch(undefined);
                        }}
                      />
                    </Form.Item>
                    <Button
                      icon={<EyeOutlined aria-hidden="true" />}
                      disabled={busy || !/^(0|[1-9][0-9]{0,18})$/.test(after)}
                      onClick={() =>
                        void run(async (signal) => {
                          const response = await client.request(
                            "/admin/limits/default-backfill",
                            {
                              method: "POST",
                              csrfToken: auth.session.csrfToken,
                              signal,
                              body: {
                                afterCustomerId: after,
                                maxRows: 100,
                                dryRun: true,
                              },
                            },
                          );
                          if (!signal.aborted)
                            setBatch(backfillSchema.parse(response.data));
                        })
                      }
                    >
                      Xem trước tối đa 100 khách hàng
                    </Button>
                    {batch && (
                      <>
                        <p>
                          {batch.customerIds.length} khách hàng trong batch; đã
                          cấp: {batch.applied}. Cursor tiếp:{" "}
                          {batch.nextCustomerId}.
                        </p>
                        <Typography.Text>
                          {batch.customerIds.join(", ") ||
                            "Không có khách hàng cần cấp."}
                        </Typography.Text>
                        <Button
                          icon={<CheckCircleOutlined aria-hidden="true" />}
                          type="primary"
                          disabled={
                            busy || !batch.dryRun || !batch.customerIds.length
                          }
                          onClick={() =>
                            void run(async (signal) => {
                              const response = await client.request(
                                "/admin/limits/default-backfill",
                                {
                                  method: "POST",
                                  csrfToken: auth.session.csrfToken,
                                  signal,
                                  body: {
                                    afterCustomerId: after,
                                    maxRows: 100,
                                    dryRun: false,
                                  },
                                },
                              );
                              if (!signal.aborted)
                                setBatch(backfillSchema.parse(response.data));
                            })
                          }
                        >
                          Áp dụng batch đã xem
                        </Button>
                      </>
                    )}
                    <Form.Item
                      label="Customer ID cần kích hoạt"
                      htmlFor="maintenance-customer"
                    >
                      <Input
                        id="maintenance-customer"
                        value={customer}
                        disabled={busy}
                        onChange={(e) => setCustomer(e.target.value)}
                      />
                    </Form.Item>
                    <Button
                      icon={<CheckCircleOutlined aria-hidden="true" />}
                      type="primary"
                      disabled={busy || !isApiId(customer)}
                      onClick={() =>
                        void run(async (signal) => {
                          const response = await client.request(
                            `/admin/customers/${customer}/activate`,
                            {
                              method: "POST",
                              csrfToken: auth.session.csrfToken,
                              signal,
                            },
                          );
                          if (response.status !== 204)
                            throw new ApiError("INVALID_RESPONSE", response);
                          if (!signal.aborted)
                            setMessage(
                              "Khách hàng đã ACTIVE và có cấu hình hạn mức hiệu lực.",
                            );
                        })
                      }
                    >
                      Kích hoạt và cấp hạn mức
                    </Button>
                    <p>
                      Các thao tác này yêu cầu phiên MFA còn mới trong 5 phút.
                    </p>
                  </Space>
                ),
              },
              {
                key: "holds",
                label: "Legal hold / archive",
                icon: <LockOutlined aria-hidden="true" />,
                children: (
                  <Space direction="vertical" style={{ width: "100%" }}>
                    <Alert
                      type="info"
                      message="Giữ dữ liệu gốc ít nhất 5 năm theo lịch. Archive audit là bản sao mã hóa sau 4 năm; purge luôn tắt. Mọi hold ACTIVE chặn toàn bộ archive."
                    />
                    <Form.Item
                      label="Loại phạm vi"
                      htmlFor="maintenance-scopeType"
                    >
                      <Select
                        id="maintenance-scopeType"
                        value={scopeType}
                        disabled={busy}
                        style={{ width: "100%" }}
                        options={[
                          "DATA_SCOPE",
                          "CUSTOMER",
                          "ACCOUNT",
                          "TRANSFER",
                          "AUDIT_LOG",
                        ].map((value) => ({ value, label: value }))}
                        onChange={(value) => {
                          setScopeType(value);
                          setScopeId(value === "DATA_SCOPE" ? "ALL" : "");
                        }}
                      />
                    </Form.Item>
                    <Form.Item
                      label="ID phạm vi (DATA_SCOPE dùng ALL)"
                      htmlFor="maintenance-scopeId"
                    >
                      <Input
                        id="maintenance-scopeId"
                        value={scopeId}
                        maxLength={64}
                        disabled={busy}
                        onChange={(e) => setScopeId(e.target.value)}
                      />
                    </Form.Item>
                    <Form.Item label="Lý do" htmlFor="maintenance-reasonCode">
                      <Select
                        id="maintenance-reasonCode"
                        value={reasonCode}
                        disabled={busy}
                        style={{ width: "100%" }}
                        options={[
                          "INVESTIGATION",
                          "DISPUTE",
                          "LEGAL_REQUEST",
                        ].map((value) => ({ value, label: value }))}
                        onChange={setReason}
                      />
                    </Form.Item>
                    <Button
                      icon={<LockOutlined aria-hidden="true" />}
                      type="primary"
                      disabled={busy || !validScope}
                      onClick={() =>
                        setAction({
                          kind: "create",
                          resource: "retention/holds",
                          body: {
                            operation: "PLACE",
                            scopeType,
                            scopeId,
                            reasonCode,
                          },
                        })
                      }
                    >
                      Đề nghị đặt hold
                    </Button>
                    <List
                      loading={busy}
                      dataSource={holds}
                      renderItem={(hold) => (
                        <List.Item
                          actions={
                            hold.status === "ACTIVE"
                              ? [
                                  <Button
                                    icon={<UnlockOutlined aria-hidden="true" />}
                                    key="release"
                                    disabled={busy}
                                    onClick={() =>
                                      setAction({
                                        kind: "create",
                                        resource: "retention/holds",
                                        body: {
                                          operation: "RELEASE",
                                          holdId: hold.holdId,
                                          scopeType: hold.scopeType,
                                          scopeId: hold.scopeId,
                                          reasonCode: hold.reasonCode,
                                        },
                                      })
                                    }
                                  >
                                    Đề nghị gỡ
                                  </Button>,
                                ]
                              : []
                          }
                        >
                          <List.Item.Meta
                            title={`${hold.scopeType}: ${hold.scopeId} · ${hold.status}`}
                            description={`${hold.holdId} · ${hold.reasonCode}`}
                          />
                        </List.Item>
                      )}
                    />
                    <Button
                      icon={<ReloadOutlined aria-hidden="true" />}
                      disabled={busy}
                      onClick={() => void run(refresh)}
                    >
                      Tải lại hold
                    </Button>
                    <Button
                      icon={<FolderOpenOutlined aria-hidden="true" />}
                      disabled={
                        busy || holds.some((h) => h.status === "ACTIVE")
                      }
                      onClick={() =>
                        void run(async (signal) => {
                          const response = await client.request(
                            "/admin/retention/archive",
                            {
                              method: "POST",
                              csrfToken: auth.session.csrfToken,
                              signal,
                            },
                          );
                          const result = z
                            .object({
                              status: z.enum(["ARCHIVED", "NO_ELIGIBLE_DATA"]),
                              archiveId: z.string().uuid().nullable(),
                              rowCount: z.number().int().nonnegative(),
                            })
                            .parse(response.data);
                          if (!signal.aborted)
                            setMessage(
                              result.status === "ARCHIVED"
                                ? `Đã archive ${result.rowCount} bản ghi, ID ${result.archiveId}. Dữ liệu gốc được giữ nguyên.`
                                : "Không có dữ liệu audit đủ 4 năm để archive.",
                            );
                        })
                      }
                    >
                      Chạy archive
                    </Button>
                  </Space>
                ),
              },
            ]}
          />
          {action && (
            <ApprovalActionDialog
              client={client}
              csrf={auth.session.csrfToken ?? ""}
              action={action}
              review={
                <p>
                  Đề nghị{" "}
                  {action.kind === "create" &&
                  action.resource === "retention/holds"
                    ? `${action.body.operation}: ${action.body.scopeType} ${action.body.scopeId}`
                    : "legal hold"}
                  . Cần một checker độc lập phê duyệt.
                </p>
              }
              onClose={() => setAction(undefined)}
              onDone={(id) => {
                close();
                void navigate(`/staff/approvals/${id}`);
              }}
            />
          )}
        </div>
      </Modal>
    </>
  );
}
