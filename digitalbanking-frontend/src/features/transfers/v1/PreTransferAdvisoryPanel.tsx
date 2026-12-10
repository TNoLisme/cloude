import { useEffect, useState } from "react";
import { Alert } from "antd";
import { z } from "zod";
import { ApiError, type ApiClient } from "../../../shared/api/client";
import type { TransferInput } from "./transfer-api";

export const advisoryTimeoutMs = 2500;

const responseSchema = z.strictObject({
  status: z.enum([
    "WARNING",
    "NO_WARNING",
    "INSUFFICIENT_HISTORY",
    "UNAVAILABLE",
  ]),
  reasons: z
    .array(
      z.enum([
        "NEW_RECIPIENT",
        "AMOUNT_ABOVE_BASELINE",
        "RECIPIENT_CUMULATIVE_AMOUNT",
        "RECIPIENT_HIGH_FREQUENCY",
        "UNUSUAL_TRANSFER_BURST",
      ]),
    )
    .max(5),
  correlationId: z.string().min(1).max(128),
});
export type Assessment = z.infer<typeof responseSchema>;

/**
 * Advisory only: renders before the confirm button, never gates or triggers a
 * transfer, and sends no description, identity, feature or score.
 */
export function PreTransferAdvisoryPanel({
  client,
  csrfToken,
  draft,
}: {
  client: ApiClient;
  csrfToken: string;
  draft: TransferInput;
}) {
  const {
    sourceAccountId,
    destination,
    amount,
    currency,
    purposeCategory = "UNKNOWN",
    advisoryDraftId,
  } = draft;
  const destinationKey =
    "accountId" in destination
      ? `id:${destination.accountId}`
      : `number:${destination.accountNumber}`;
  const key = JSON.stringify([
    sourceAccountId,
    destinationKey,
    amount,
    currency,
    purposeCategory,
    advisoryDraftId ?? "",
  ]);
  const [result, setResult] = useState<{
    key: string;
    value: Assessment | null;
  }>();
  useEffect(() => {
    const controller = new AbortController();
    let current = true;
    const timer = window.setTimeout(() => {
      current = false;
      controller.abort();
      setResult((previous) =>
        previous?.key === key ? previous : { key, value: null },
      );
    }, advisoryTimeoutMs);
    const body = {
      sourceAccountId,
      destination: destinationKey.startsWith("id:")
        ? { accountId: destinationKey.slice(3) }
        : { accountNumber: destinationKey.slice(7) },
      amount,
      currency,
      purposeCategory,
      ...(advisoryDraftId ? { draftId: advisoryDraftId } : {}),
    };
    const assess = async () => {
      for (const includeClassifier of [false, true]) {
        if (!current) return;
        const response = await client.request("/transfer-risk-assessment", {
          method: "POST",
          body: { ...body, includeClassifier },
          csrf: "required",
          csrfToken,
          signal: controller.signal,
        });
        const parsed = responseSchema.safeParse(response.data);
        if (response.status !== 200 || !parsed.success)
          throw new ApiError("INVALID_RESPONSE", response);
        if (current)
          setResult((previous) =>
            previous?.key === key && previous.value?.status === "WARNING"
              ? previous
              : { key, value: parsed.data },
          );
      }
    };
    void assess()
      .catch(() => {
        if (current)
          setResult((previous) =>
            previous?.key === key ? previous : { key, value: null },
          );
      })
      .finally(() => window.clearTimeout(timer));
    return () => {
      current = false;
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [
    client,
    csrfToken,
    sourceAccountId,
    destinationKey,
    amount,
    currency,
    purposeCategory,
    advisoryDraftId,
    key,
  ]);

  if (!result || result.key !== key)
    return <p role="status">Đang kiểm tra thông tin giao dịch…</p>;
  if (!result.value || result.value.status === "UNAVAILABLE")
    return (
      <Alert
        role="status"
        type="info"
        message="Không thể đánh giá giao dịch lúc này. Hãy kiểm tra kỹ thông tin trước khi tiếp tục."
      />
    );
  if (result.value.status === "INSUFFICIENT_HISTORY")
    return (
      <Alert
        role="status"
        type="info"
        message="Không đủ lịch sử để đánh giá. Hãy kiểm tra kỹ thông tin trước khi tiếp tục."
      />
    );
  if (result.value.status === "NO_WARNING")
    return (
      <Alert
        role="status"
        type="info"
        message="Không có cảnh báo theo quy tắc hiện tại; điều này không đảm bảo giao dịch an toàn."
      />
    );
  const reasons = result.value.reasons;
  return (
    <Alert
      type="warning"
      role="alert"
      message="Hãy kiểm tra giao dịch trước khi tiếp tục."
      description={
        <span>
          {reasons.includes("NEW_RECIPIENT") &&
            "Đây là người nhận mới trong lịch sử gần đây. "}
          {reasons.includes("AMOUNT_ABOVE_BASELINE") &&
            "Số tiền cao so với lịch sử chuyển tiền gần đây. "}
          {reasons.includes("RECIPIENT_CUMULATIVE_AMOUNT") &&
            "Tổng số tiền chuyển tới người nhận này trong 24 giờ cao so với mức thường chuyển. "}
          {reasons.includes("RECIPIENT_HIGH_FREQUENCY") &&
            "Bạn đang chuyển nhiều lần tới người nhận này trong 24 giờ. "}
          {reasons.includes("UNUSUAL_TRANSFER_BURST") &&
            "Bạn đang chuyển nhiều khoản trong 10 phút với tổng tiền cao và nhịp chuyển khác lịch sử gần đây. "}
          Nếu có người tự xưng là ngân hàng yêu cầu bạn chuyển tiền, hãy xác
          minh qua kênh chính thức của ngân hàng.
        </span>
      }
    />
  );
}
