import {
  FormOutlined,
  CheckSquareOutlined,
  FileSearchOutlined,
  SafetyOutlined,
} from "@ant-design/icons";
import { useEffect, useState } from "react";
import {
  formatMoney,
  isMoney,
  wholeVndToMoney,
} from "../../../shared/lib/money";
import {
  Alert,
  Button,
  Checkbox,
  Descriptions,
  Input,
  Select,
  Spin,
} from "antd";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Heading, Panel, date } from "../../../components/shared";
import { ApiError, type ApiClient } from "../../../shared/api/client";
import { v1ApprovalApi } from "../v2/approval-api";
import { browserApprovalGuard, type ApprovalGuard } from "./guard";
import {
  createApprovalController,
  type WriteState,
  type AdminIntent,
} from "./controller";
import {
  canMake,
  canDecide,
  isSupportedApproval,
  reviewApproval,
  roleProposalSchema,
  limitProposalSchema,
  roleOperations,
  roleCodes,
  type Actor,
  type RequestType,
} from "./model";
import { StaffTargetPicker, useStaffDirectory } from "./StaffTargetPicker";
import styles from "./MakerCheckerWorkspace.module.css";
const labels: Record<string, string> = {
  targetUserId: "User ID đích",
  operation: "Thao tác",
  roleCode: "Vai trò",
  privilegeCode: "Đặc quyền",
  customerId: "Customer ID",
  accountId: "Account ID",
  perTransactionLimit: "Hạn mức mỗi giao dịch (VND)",
  dailyLimit: "Hạn mức ngày (VND)",
  currency: "Tiền tệ",
  effectiveFrom: "Hiệu lực từ",
  reason: "Lý do",
  decision: "Quyết định",
  decisionNote: "Ghi chú quyết định",
};
function ReviewFields({ body }: { body: object }) {
  return (
    <Descriptions
      className={styles.review}
      column={1}
      items={Object.entries(body).map(([key, value]) => ({
        key,
        label: labels[key] ?? key,
        children:
          value == null
            ? "—"
            : ["perTransactionLimit", "dailyLimit"].includes(key) &&
                isMoney(value)
              ? formatMoney(value)
              : String(value),
      }))}
    />
  );
}
export function MakerCheckerWorkspace({
  actor,
  client,
  csrfToken,
  guardFactory = browserApprovalGuard,
}: {
  actor: Actor;
  client: ApiClient;
  csrfToken: string;
  guardFactory?: () => ApprovalGuard;
}) {
  const query = useQueryClient();
  const [denied, setDenied] = useState(false);
  const [state, setState] = useState<WriteState>({
    phase: "idle",
    message: "",
    retries: 0,
  });
  const [selected, setSelected] = useState<string>();
  const [review, setReview] = useState<AdminIntent>();
  const [controller] = useState(() =>
    createApprovalController({
      client,
      actor,
      csrfToken,
      guard: guardFactory(),
      onState: setState,
      onConflict: () => {
        void query.invalidateQueries({ queryKey: ["p2", actor.userId] });
      },
      onDenied: () => {
        setDenied(true);
        setSelected(undefined);
        setReview(undefined);
        query.removeQueries({ queryKey: ["p2"] });
      },
    }),
  );
  useEffect(() => () => controller.dispose(), [controller]);
  const [type, setType] = useState<RequestType>("LIMIT_CHANGE");
  const [target, setTarget] = useState("");
  const [cursors, setCursors] = useState(["0"]);
  const [customer, setCustomer] = useState("");
  const [account, setAccount] = useState("");
  const [per, setPer] = useState("");
  const [daily, setDaily] = useState("");
  const [effective, setEffective] = useState("");
  const [reason, setReason] = useState("");
  const [operation, setOperation] =
    useState<(typeof roleOperations)[number]>("ASSIGN_ROLE");
  const [role, setRole] = useState<(typeof roleCodes)[number]>("OPERATIONS");
  const [decision, setDecision] = useState<"APPROVE" | "REJECT">("APPROVE");
  const [note, setNote] = useState("");
  const [code, setCode] = useState("");
  const [error, setError] = useState("");
  const [page, setPage] = useState(0);
  const [filter, setFilter] = useState<RequestType | undefined>();
  const [statusFilter, setStatusFilter] = useState<
    "PENDING" | "APPLIED" | "REJECTED" | undefined
  >();
  const [readCompleted, setReadCompleted] = useState(false);
  const [ack, setAck] = useState(false);
  const allowed = canMake(actor, "LIMIT_CHANGE") && !denied;
  const targets = useStaffDirectory(
    client,
    actor.userId,
    cursors.at(-1)!,
    allowed && type === "ROLE_CHANGE" && canMake(actor, type),
  );
  const list = useQuery({
    queryKey: ["p2", actor.userId, "list", page, filter, statusFilter],
    queryFn: ({ signal }) =>
      v1ApprovalApi.list(
        client,
        { page, requestType: filter, status: statusFilter },
        signal,
      ),
    enabled: allowed,
    retry: false,
    gcTime: 0,
  });
  const detail = useQuery({
    queryKey: ["p2", actor.userId, "detail", selected],
    queryFn: ({ signal }) => v1ApprovalApi.detail(client, selected!, signal),
    enabled: allowed && !!selected,
    retry: false,
    gcTime: 0,
  });
  const item =
    !detail.isError && !list.isError && allowed ? detail.data : undefined;
  useEffect(() => {
    const error = list.error ?? detail.error;
    if (
      error instanceof ApiError &&
      (error.meta.status === 403 || error.code === "AUTH_SESSION_EXPIRED")
    ) {
      controller.dispose();
      setDenied(true);
      setSelected(undefined);
      setReview(undefined);
      query.removeQueries({ queryKey: ["p2"] });
    }
  }, [list.error, detail.error, controller, query]);
  const payload = item ? reviewApproval(item) : null;
  const decisionType =
    item && isSupportedApproval(item.requestType)
      ? item.requestType
      : undefined;
  const busy = state.phase === "sending";
  const locked = state.phase !== "idle" || !!review;
  useEffect(() => {
    if (state.phase === "sending") {
      setReadCompleted(false);
      setAck(false);
    }
  }, [state.phase]);
  useEffect(() => {
    if (state.phase === "done" && state.result) {
      setSelected(state.result.approvalId);
      void query.invalidateQueries({ queryKey: ["p2", actor.userId] });
    }
  }, [state.phase, state.result, actor.userId, query]);
  async function refresh() {
    setReadCompleted(false);
    setAck(false);
    const result = selected ? await detail.refetch() : await list.refetch();
    if (result.isSuccess) setReadCompleted(true);
    if (result.isError) {
      setReview(undefined);
      query.removeQueries({ queryKey: ["p2", actor.userId, "detail"] });
    }
  }
  if (!allowed)
    return (
      <Alert
        role="alert"
        type="error"
        message="Bạn không có quyền thực hiện P2 trong phiên này. Đã khóa thao tác và xóa dữ liệu bị từ chối."
      />
    );
  return (
    <>
      <Heading
        title="Maker–checker"
        sub="Tạo yêu cầu, đọc nội dung thay đổi và quyết định bằng hai người khác nhau."
      />
      <div className={styles.grid}>
        <Panel
          icon={<FormOutlined aria-hidden="true" />}
          title="Tạo yêu cầu thay đổi"
        >
          <form
            className={styles.form}
            onSubmit={(event) => {
              event.preventDefault();
              setError("");
              const raw =
                type === "ROLE_CHANGE"
                  ? {
                      targetUserId: target,
                      operation,
                      ...(operation === "ASSIGN_ROLE" ||
                      operation === "REVOKE_ROLE"
                        ? { roleCode: role }
                        : { privilegeCode: "CHECKER" }),
                      ...(reason && { reason }),
                    }
                  : {
                      customerId: customer,
                      ...(account && { accountId: account }),
                      perTransactionLimit: wholeVndToMoney(per),
                      dailyLimit: wholeVndToMoney(daily),
                      currency: "VND",
                      ...(effective && { effectiveFrom: effective }),
                      ...(reason && { reason }),
                    };
              const parsed = (
                type === "ROLE_CHANGE"
                  ? roleProposalSchema
                  : limitProposalSchema
              ).safeParse(raw);
              if (
                !parsed.success ||
                !canMake(actor, type) ||
                (type === "ROLE_CHANGE" &&
                  !targets.options.some((option) => option.value === target))
              ) {
                setError(
                  "Kiểm tra ID, hạn mức, thời điểm ISO và quan hệ giá trị. Không thể đề xuất thay quyền chính mình.",
                );
                return;
              }
              setReview({ type, body: parsed.data });
            }}
          >
            <label className={styles.field}>
              Loại thay đổi
              <Select
                aria-label="Loại thay đổi"
                disabled={locked}
                value={type}
                onChange={(next) => {
                  setTarget("");
                  setCursors(["0"]);
                  setType(next);
                }}
                options={[
                  { value: "LIMIT_CHANGE", label: "Hạn mức" },
                  ...(canMake(actor, "ROLE_CHANGE")
                    ? [{ value: "ROLE_CHANGE", label: "Role / privilege" }]
                    : []),
                ]}
              />
            </label>
            {type === "ROLE_CHANGE" ? (
              <>
                <StaffTargetPicker
                  {...targets}
                  cursors={cursors}
                  move={setCursors}
                  value={target}
                  onChange={setTarget}
                  disabled={locked}
                />
                <label className={styles.field}>
                  Thao tác
                  <Select
                    aria-label="Thao tác"
                    value={operation}
                    disabled={locked}
                    onChange={setOperation}
                    options={roleOperations.map((value) => ({
                      value,
                      label: value,
                    }))}
                  />
                </label>
                {operation === "ASSIGN_ROLE" || operation === "REVOKE_ROLE" ? (
                  <label className={styles.field}>
                    Vai trò
                    <Select
                      aria-label="Vai trò"
                      value={role}
                      disabled={locked}
                      onChange={setRole}
                      options={roleCodes.map((value) => ({
                        value,
                        label: value,
                      }))}
                    />
                  </label>
                ) : (
                  <p>Đặc quyền: CHECKER</p>
                )}
              </>
            ) : (
              <>
                <label className={styles.field}>
                  Customer ID
                  <Input
                    value={customer}
                    disabled={locked}
                    onChange={(e) => setCustomer(e.target.value)}
                  />
                </label>
                <label className={styles.field}>
                  Account ID (tùy chọn)
                  <Input
                    value={account}
                    disabled={locked}
                    onChange={(e) => setAccount(e.target.value)}
                  />
                </label>
                <label className={styles.field}>
                  Hạn mức mỗi giao dịch (VND)
                  <Input
                    inputMode="numeric"
                    placeholder="5000000"
                    value={per}
                    disabled={locked}
                    onChange={(e) => setPer(e.target.value)}
                  />
                </label>
                <label className={styles.field}>
                  Hạn mức ngày (VND)
                  <Input
                    inputMode="numeric"
                    placeholder="20000000"
                    value={daily}
                    disabled={locked}
                    onChange={(e) => setDaily(e.target.value)}
                  />
                </label>
                <label className={styles.field}>
                  Hiệu lực từ (ISO có múi giờ, tùy chọn)
                  <Input
                    value={effective}
                    disabled={locked}
                    onChange={(e) => setEffective(e.target.value)}
                  />
                </label>
                <p>
                  Nhập số nguyên VND; hạn mức mỗi giao dịch không vượt hạn mức
                  ngày. Trần chính sách do hệ thống kiểm tra.
                </p>
              </>
            )}
            <label className={styles.field}>
              Lý do (tùy chọn)
              <Input.TextArea
                maxLength={500}
                value={reason}
                disabled={locked}
                onChange={(e) => setReason(e.target.value)}
              />
            </label>
            {error && <Alert role="alert" type="error" message={error} />}
            <Button
              type="primary"
              icon={<FileSearchOutlined aria-hidden="true" />}
              htmlType="submit"
              disabled={locked}
            >
              Kiểm tra yêu cầu
            </Button>
          </form>
        </Panel>
        <Panel
          icon={<CheckSquareOutlined aria-hidden="true" />}
          title="Danh sách và đối chiếu"
        >
          <div className={styles.actions}>
            <Select
              aria-label="Lọc loại yêu cầu"
              value={filter ?? "ALL"}
              onChange={(v) => {
                setFilter(
                  v === "ROLE_CHANGE" || v === "LIMIT_CHANGE" ? v : undefined,
                );
                setPage(0);
                setReadCompleted(false);
              }}
              options={[
                { value: "ALL", label: "Tất cả loại" },
                { value: "LIMIT_CHANGE", label: "Hạn mức" },
                { value: "ROLE_CHANGE", label: "Role / privilege" },
              ]}
            />
            <Select
              aria-label="Lọc trạng thái"
              value={statusFilter ?? "ALL"}
              onChange={(v) => {
                setStatusFilter(
                  v === "PENDING" || v === "APPLIED" || v === "REJECTED"
                    ? v
                    : undefined,
                );
                setPage(0);
                setReadCompleted(false);
              }}
              options={[
                { value: "ALL", label: "Tất cả trạng thái" },
                ...["PENDING", "APPLIED", "REJECTED"].map((value) => ({
                  value,
                  label: value,
                })),
              ]}
            />
            <Button
              disabled={busy}
              onClick={() => {
                setSelected(undefined);
                setReadCompleted(false);
                setAck(false);
              }}
            >
              Về danh sách
            </Button>
            <Button
              disabled={busy || list.isFetching || detail.isFetching}
              onClick={() => void refresh()}
            >
              Đọc lại để đối chiếu
            </Button>
          </div>
          {list.isFetching && <Spin />}
          {list.isError && (
            <Alert
              role="alert"
              type="error"
              message="Không đọc được danh sách trong phạm vi phiên."
            />
          )}
          {!list.isError && list.data && (
            <>
              <ul>
                {list.data.items.map((row) => (
                  <li key={row.approvalId}>
                    <Button
                      type="link"
                      disabled={busy}
                      onClick={() => {
                        setSelected(row.approvalId);
                        setReadCompleted(false);
                        setAck(false);
                      }}
                    >{`#${row.approvalId} · ${row.requestType} · ${row.status}`}</Button>
                  </li>
                ))}
              </ul>
              {!list.data.items.length && <p>Không có yêu cầu phù hợp.</p>}
              <div className={styles.actions}>
                <Button disabled={page === 0} onClick={() => setPage(page - 1)}>
                  Trước
                </Button>
                <Button
                  disabled={list.data.page.last}
                  onClick={() => setPage(page + 1)}
                >
                  Sau
                </Button>
              </div>
            </>
          )}
          {selected && detail.isFetching && <Spin />}
          {detail.isError && (
            <Alert
              role="alert"
              type="error"
              message="Không đọc được chi tiết hoặc không còn quyền. Không thể duyệt."
            />
          )}
          {item && (
            <>
              <h3>{`Yêu cầu #${item.approvalId}`}</h3>
              <Descriptions
                column={1}
                items={[
                  { key: "status", label: "Trạng thái", children: item.status },
                  {
                    key: "target",
                    label: "Đối tượng",
                    children: `${item.targetType} · ${item.targetId}`,
                  },
                  {
                    key: "maker",
                    label: "Maker",
                    children: `${item.maker.displayName} · ${item.maker.userId}`,
                  },
                  {
                    key: "checker",
                    label: "Checker",
                    children: item.checker
                      ? `${item.checker.displayName} · ${item.checker.userId}`
                      : "—",
                  },
                  {
                    key: "created",
                    label: "Tạo lúc",
                    children: date(item.createdAt),
                  },
                  {
                    key: "decided",
                    label: "Quyết định lúc",
                    children: date(item.decidedAt),
                  },
                  {
                    key: "applied",
                    label: "Áp dụng lúc",
                    children: date(item.appliedAt),
                  },
                  {
                    key: "note",
                    label: "Ghi chú quyết định",
                    children: item.decisionNote ?? "—",
                  },
                ]}
              />
              {payload ? (
                <ReviewFields body={payload} />
              ) : (
                <Alert
                  type="warning"
                  message="Chưa đủ nội dung thay đổi theo schema. Không thể quyết định."
                />
              )}
              {decisionType && canDecide(actor, item) && payload ? (
                <div className={styles.form}>
                  <label>
                    Quyết định
                    <Select
                      aria-label="Quyết định"
                      value={decision}
                      disabled={locked}
                      onChange={setDecision}
                      options={[
                        { value: "APPROVE", label: "Duyệt" },
                        { value: "REJECT", label: "Từ chối" },
                      ]}
                    />
                  </label>
                  <label>
                    Ghi chú quyết định (tùy chọn)
                    <Input.TextArea
                      value={note}
                      maxLength={500}
                      disabled={locked}
                      onChange={(e) => setNote(e.target.value)}
                    />
                  </label>
                  <Button
                    disabled={locked}
                    onClick={() =>
                      setReview({
                        type: decisionType,
                        approval: structuredClone(item),
                        body: { decision, ...(note && { decisionNote: note }) },
                      })
                    }
                  >
                    Kiểm tra quyết định
                  </Button>
                </div>
              ) : (
                <p>
                  Yêu cầu chỉ đọc: cần CHECKER đúng loại, khác maker và user
                  đích, trạng thái PENDING và đủ nội dung.
                </p>
              )}
            </>
          )}
          <Checkbox
            checked={ack}
            disabled={busy || !readCompleted}
            onChange={(e) => setAck(e.target.checked)}
          >
            Tôi đã đối chiếu kết quả cũ và xác nhận có thể bắt đầu thao tác mới.
          </Checkbox>
          <Button
            disabled={busy || !readCompleted || !ack}
            onClick={() => {
              void controller.acknowledge().then(() => {
                setReview(undefined);
                setAck(false);
                setReadCompleted(false);
              });
            }}
          >
            Xác nhận đã đối chiếu
          </Button>
        </Panel>
      </div>
      {review && (
        <Panel
          icon={<FileSearchOutlined aria-hidden="true" />}
          title="Kiểm tra trước khi gửi"
        >
          <ReviewFields body={review.body as object} />
          {review.approval && (
            <p>
              Approval #{review.approval.approvalId} · Maker{" "}
              {review.approval.maker.userId} · Target {review.approval.targetId}
            </p>
          )}
          <p>
            Yêu cầu tạo mới ở trạng thái PENDING; chỉ hệ thống xác nhận APPLIED
            mới là đã áp dụng.
          </p>
          <div className={styles.actions}>
            <Button
              disabled={state.phase !== "idle"}
              onClick={() => setReview(undefined)}
            >
              Sửa lại
            </Button>
            <Button
              type="primary"
              disabled={state.phase !== "idle"}
              onClick={() => void controller.start(review)}
            >
              Xác nhận gửi
            </Button>
          </div>
        </Panel>
      )}
      {state.message && (
        <Alert
          role="status"
          type={state.phase === "done" ? "success" : "info"}
          message={state.message}
        />
      )}
      {state.phase === "challenge" && state.challenge && (
        <Panel
          icon={<SafetyOutlined aria-hidden="true" />}
          title="Xác thực thao tác"
        >
          <p>
            Hết hạn: {date(state.challenge.expiresAt)} ·{" "}
            {state.challenge.maskedDestination}
          </p>
          <label>
            Mã OTP
            <Input.Password
              aria-label="Mã OTP"
              className={styles.code}
              autoComplete="one-time-code"
              inputMode="numeric"
              maxLength={8}
              value={code}
              onChange={(e) => setCode(e.target.value)}
            />
          </label>
          <Button
            disabled={!/^[0-9]{6,8}$/.test(code)}
            onClick={() => {
              const credential = code;
              setCode("");
              void controller.verify(credential);
            }}
          >
            Xác thực và tiếp tục
          </Button>
        </Panel>
      )}
      {state.phase === "unknown" && (
        <Button onClick={() => void controller.retry()}>
          Thử lại cùng yêu cầu ({state.retries}/3)
        </Button>
      )}
    </>
  );
}
