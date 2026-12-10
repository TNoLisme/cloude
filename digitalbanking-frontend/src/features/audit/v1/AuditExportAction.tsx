import { useEffect, useRef, useState } from "react";
import { Alert, Button, Form, InputNumber, Modal, Radio } from "antd";
import { ApiError, type ApiClient } from "../../../shared/api/client";
import {
  exportAudit,
  MAX_AUDIT_EXPORT_ROWS,
  type AuditExportFormat,
} from "./audit-export";
import type { AppliedAuditFilters } from "./audit-filters";
import { date } from "../../../components/shared";

function saveFile(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  try {
    anchor.href = url;
    anchor.download = filename;
    document.body.append(anchor);
    anchor.click();
  } finally {
    anchor.remove();
    // Let the browser claim the URL before releasing the file from memory.
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
}

function retryDeadline(value: string | null) {
  if (!value) return null;
  const now = Date.now();
  const deadline = /^\d+$/.test(value)
    ? now + Number(value) * 1000
    : Date.parse(value);
  return Number.isFinite(deadline) && deadline > now ? deadline : null;
}

function exportError(error: unknown) {
  if (!(error instanceof ApiError))
    return "Không thể tải tệp. Vui lòng thử lại.";
  if (error.meta.status === 403) return "Bạn không có quyền xuất nhật ký.";
  if (error.meta.status === 413)
    return "Kết quả vượt giới hạn dòng. Hãy thu hẹp bộ lọc rồi xuất lại.";
  if (error.meta.status === 429)
    return "Đã đạt giới hạn số lần xuất. Vui lòng chờ trước khi thử lại.";
  if (error.code === "TIMEOUT" || error.code === "NETWORK_ERROR")
    return "Chưa tải được tệp. Yêu cầu có thể đã được ghi vào nhật ký; hãy thử lại khi kết nối ổn định.";
  return error.message;
}

export function AuditExportAction({
  client,
  filters,
}: {
  client: ApiClient;
  filters: AppliedAuditFilters;
}) {
  const [snapshot, setSnapshot] = useState<AppliedAuditFilters | null>(null);
  const [format, setFormat] = useState<AuditExportFormat>("CSV");
  const [maxRows, setMaxRows] = useState<number | null>(MAX_AUDIT_EXPORT_ROWS);
  const [busy, setBusy] = useState(false);
  const [denied, setDenied] = useState(false);
  const [retryAt, setRetryAt] = useState<number | null>(null);
  const [failure, setFailure] = useState<{
    message: string;
    correlationId?: string | null;
  }>();
  const [startedDownload, setStartedDownload] = useState(false);
  const active = useRef<AbortController | null>(null);

  useEffect(() => () => active.current?.abort(), []);
  useEffect(() => {
    if (retryAt === null) return;
    const timer = window.setInterval(() => {
      if (Date.now() >= retryAt) setRetryAt(null);
    }, 1000);
    return () => window.clearInterval(timer);
  }, [retryAt]);

  const validLimit =
    maxRows !== null &&
    Number.isInteger(maxRows) &&
    maxRows >= 1 &&
    maxRows <= MAX_AUDIT_EXPORT_ROWS;

  function close() {
    active.current?.abort();
    active.current = null;
    setBusy(false);
    setSnapshot(null);
  }

  async function confirmExport() {
    if (
      active.current ||
      snapshot === null ||
      !validLimit ||
      denied ||
      retryAt !== null
    )
      return;
    const request = new AbortController();
    active.current = request;
    setBusy(true);
    setFailure(undefined);
    try {
      const file = await exportAudit(client, {
        reference: snapshot.reference ?? "",
        filters: snapshot,
        format,
        maxRows,
        signal: request.signal,
      });
      request.signal.throwIfAborted();
      saveFile(file.blob, file.filename);
      setStartedDownload(true);
      setSnapshot(null);
    } catch (error) {
      if (request.signal.aborted) return;
      if (error instanceof ApiError) {
        if (error.meta.status === 403) setDenied(true);
        if (error.meta.status === 429)
          setRetryAt(retryDeadline(error.meta.retryAfter));
      }
      setFailure({
        message: exportError(error),
        correlationId:
          error instanceof ApiError ? error.meta.correlationId : null,
      });
    } finally {
      if (active.current === request) {
        active.current = null;
        if (!request.signal.aborted) setBusy(false);
      }
    }
  }

  const feedback = failure && (
    <Alert
      type="error"
      showIcon
      message={failure.message}
      description={
        failure.correlationId && `Mã hỗ trợ ${failure.correlationId}`
      }
    />
  );

  return (
    <>
      <Button
        disabled={denied}
        onClick={() => {
          setSnapshot({ ...filters });
          setFormat("CSV");
          setMaxRows(MAX_AUDIT_EXPORT_ROWS);
          setFailure(undefined);
          setStartedDownload(false);
        }}
      >
        Xuất nhật ký
      </Button>
      {startedDownload && (
        <p role="status">Đã gửi tệp đến trình duyệt để tải xuống.</p>
      )}
      {denied && snapshot === null && feedback}
      <Modal
        title="Xuất nhật ký kiểm toán"
        open={snapshot !== null}
        okText="Tải tệp"
        cancelText={busy ? "Dừng chờ" : "Đóng"}
        confirmLoading={busy}
        okButtonProps={{
          disabled: busy || !validLimit || denied || retryAt !== null,
        }}
        onOk={() => void confirmExport()}
        onCancel={close}
      >
        <p>
          {snapshot?.reference
            ? `Reference đang áp dụng: ${snapshot.reference}`
            : "Không lọc theo reference."}
        </p>
        {snapshot?.correlationId && (
          <p>Correlation ID: {snapshot.correlationId}</p>
        )}
        {snapshot?.actorUserId && (
          <p>Mã người thực hiện: {snapshot.actorUserId}</p>
        )}
        {snapshot?.action && <p>Hành động: {snapshot.action}</p>}
        {snapshot?.from && <p>Từ: {date(snapshot.from)}</p>}
        {snapshot?.to && <p>Đến (không bao gồm): {date(snapshot.to)}</p>}
        <Form layout="vertical" component="div">
          <Form.Item label="Định dạng">
            <Radio.Group
              aria-label="Định dạng"
              options={["CSV", "JSONL"]}
              value={format}
              disabled={busy}
              onChange={(event) =>
                setFormat(event.target.value === "JSONL" ? "JSONL" : "CSV")
              }
            />
          </Form.Item>
          <Form.Item
            label="Số dòng tối đa"
            htmlFor="audit-export-max-rows"
            validateStatus={validLimit ? undefined : "error"}
            help={
              validLimit
                ? "Từ 1 đến 10.000 dòng."
                : "Nhập số nguyên từ 1 đến 10.000."
            }
          >
            <InputNumber
              id="audit-export-max-rows"
              value={maxRows}
              onChange={setMaxRows}
              disabled={busy}
            />
          </Form.Item>
        </Form>
        {feedback}
        {retryAt !== null && (
          <p role="status">
            Có thể thử lại sau {new Date(retryAt).toLocaleTimeString("vi-VN")}.
          </p>
        )}
      </Modal>
    </>
  );
}
