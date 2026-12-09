import { useEffect, useRef, useState, type MutableRefObject } from "react";
import { Alert } from "antd";
import { z } from "zod";
import { ApiError, type ApiClient } from "../../../shared/api/client";
import type { TransferInput } from "./transfer-api";
import { moneyToMinorUnits } from "../../../shared/lib/money";

export const advisoryTimeoutMs = 5000;
export const responseSchemaV4 = z
  .strictObject({
    status: z.enum([
      "WARNING",
      "NO_WARNING",
      "INSUFFICIENT_HISTORY",
      "UNAVAILABLE",
    ]),
    warningLevel: z.enum(["NONE", "YELLOW", "RED"]),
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
      .max(1),
    correlationId: z.string().min(1).max(128),
    caseCode: z.enum(["C1", "C2", "C3", "C4", "C5"]).nullable(),
    questionCode: z
      .enum(["SECOND_TRANSFER_ESCALATION", "RECENT_INCOMING_FORWARD"])
      .nullable(),
  })
  .refine((response) => {
    if (response.status !== "WARNING") {
      return (
        response.warningLevel === "NONE" &&
        response.caseCode === null &&
        response.questionCode === null &&
        response.reasons.length === 0
      );
    }
    if (response.warningLevel === "NONE") return false;
    if (response.caseCode === null) {
      return response.questionCode === null;
    }
    if (response.reasons.length !== 0) return false;
    if (response.caseCode === "C2")
      return response.questionCode === "SECOND_TRANSFER_ESCALATION";
    if (response.caseCode === "C5")
      return response.questionCode === "RECENT_INCOMING_FORWARD";
    return response.questionCode === null;
  });
export const responseSchemaV3 = z
  .strictObject({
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
      .max(1),
    correlationId: z.string().min(1).max(128),
    caseCode: z.enum(["C1", "C2", "C3", "C4", "C5"]).nullable(),
    questionCode: z
      .enum(["SECOND_TRANSFER_ESCALATION", "RECENT_INCOMING_FORWARD"])
      .nullable(),
    reviewRecommended: z.boolean(),
  })
  .refine((response) => {
    if (response.caseCode === null) {
      if (
        response.status === "WARNING" &&
        response.reasons.length === 1 &&
        response.reasons[0] === "UNUSUAL_TRANSFER_BURST"
      ) {
        return response.questionCode === null;
      }
      return (
        response.status !== "WARNING" &&
        response.reasons.length === 0 &&
        response.questionCode === null &&
        !response.reviewRecommended
      );
    }
    if (response.status !== "WARNING" || response.reasons.length !== 0)
      return false;
    if (response.caseCode === "C2")
      return response.questionCode === "SECOND_TRANSFER_ESCALATION";
    if (response.caseCode === "C5")
      return response.questionCode === "RECENT_INCOMING_FORWARD";
    return response.questionCode === null;
  });
export const responseSchemaV2 = responseSchemaV3.refine(
  (response) => response.reasons.length === 0,
);
export type Assessment = z.infer<typeof responseSchemaV4>;
type Answer = "yes" | "no" | "unsure";
export type AdvisoryMemory = { key: string; shown: boolean };

export function PreTransferAdvisoryPanel({
  client,
  csrfToken,
  draft,
  memory,
}: {
  client: ApiClient;
  csrfToken: string;
  draft: TransferInput;
  memory?: MutableRefObject<AdvisoryMemory | undefined>;
}) {
  const localMemory = useRef<AdvisoryMemory | undefined>(undefined);
  const saved = memory ?? localMemory;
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
    moneyToMinorUnits(amount).toString(),
    currency,
    purposeCategory,
  ]);
  if (saved.current?.key !== key) saved.current = { key, shown: false };
  const [questionVisible, setQuestionVisible] = useState(!saved.current.shown);
  const [answer, setAnswer] = useState<Answer | undefined>(undefined);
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
    // One bounded combined assessment; confirming a transfer never waits for it.
    const assess = async () => {
      const response = await client.request("/transfer-risk-assessment", {
        method: "POST",
        body: { ...body, includeClassifier: true },
        csrf: "required",
        csrfToken,
        signal: controller.signal,
        advisoryCapability: "scenarios-v4",
      });
      const parsed = responseSchemaV4.safeParse(response.data);
      if (response.status !== 200 || !parsed.success)
        throw new ApiError("INVALID_RESPONSE", response);
      if (current) setResult({ key, value: parsed.data });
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

  // Reset local answer when a mounted panel is reused for a different draft.
  const answerKey = useRef(key);
  if (answerKey.current !== key) {
    answerKey.current = key;
    setQuestionVisible(true);
    setAnswer(undefined);
  }
  useEffect(() => {
    if (
      result?.key === key &&
      result.value?.questionCode &&
      questionVisible &&
      saved.current?.key === key
    )
      saved.current.shown = true;
  }, [result, key, questionVisible, saved]);
  if (!result || result.key !== key)
    return <p role="status">Đang kiểm tra thông tin giao dịch…</p>;
  if (!result.value || result.value.status === "UNAVAILABLE")
    return (
      <Alert
        role="status"
        type="info"
        message="Hiện chưa thể đánh giá giao dịch. Bạn hãy kiểm tra kỹ thông tin trước khi tiếp tục."
      />
    );
  if (result.value.status === "INSUFFICIENT_HISTORY")
    return (
      <Alert
        role="status"
        type="info"
        message="Chưa đủ dữ liệu để đánh giá giao dịch này."
      />
    );
  const scenario = result.value.caseCode;
  const burstWarning =
    result.value.status === "WARNING" &&
    !scenario &&
    result.value.reasons.includes("UNUSUAL_TRANSFER_BURST");
  if (result.value.status !== "WARNING" || result.value.warningLevel === "NONE")
    return (
      <Alert
        role="status"
        type="info"
        message="Chưa ghi nhận dấu hiệu cần cảnh báo trong phạm vi kiểm tra. Bạn vẫn nên kiểm tra thông tin giao dịch."
      />
    );
  const question = result.value.questionCode;
  const choose = (value: Answer) => {
    setAnswer(value);
  };
  const messages: Record<string, string> = {
    C1: "Hãy đối chiếu tên, tài khoản nhận và số tiền trước khi tiếp tục.",
    C2: "Hãy kiểm tra yêu cầu chuyển thêm tiền trước khi tiếp tục.",
    C3: "Hãy đối chiếu tổng tiền và các khoản đã chuyển tới tài khoản này.",
    C4: "Hãy đối chiếu số tiền trong đợt chuyển này.",
    C5: "Hãy kiểm tra yêu cầu chuyển tiếp tiền trước khi tiếp tục.",
    UNUSUAL_TRANSFER_BURST:
      "Bạn đã thực hiện nhiều giao dịch với tổng số tiền lớn trong thời gian ngắn. Hãy kiểm tra kỹ người nhận và mục đích chuyển tiền.",
  };
  const primaryDescription = scenario
    ? messages[scenario]
    : burstWarning
      ? messages.UNUSUAL_TRANSFER_BURST
      : "Hãy kiểm tra kỹ người nhận, số tiền và mục đích trước khi xác nhận chuyển tiền.";
  const isRed = result.value.warningLevel === "RED";
  return (
    <Alert
      role="alert"
      type={isRed ? "error" : "warning"}
      message={
        isRed
          ? "Giao dịch có dấu hiệu bất thường. Bạn nên dừng lại và xác minh yêu cầu qua kênh liên hệ độc lập."
          : "Bạn nên kiểm tra kỹ thông tin người nhận và yêu cầu chuyển tiền trước khi tiếp tục."
      }
      description={
        <div>
          <p>{primaryDescription}</p>
          {question && questionVisible && (
            <fieldset>
              <legend>
                {question === "SECOND_TRANSFER_ESCALATION"
                  ? "Có ai đang yêu cầu bạn chuyển thêm tiền để nhận lại tiền hoặc tiếp tục việc này không?"
                  : "Có ai yêu cầu bạn chuyển tiền vừa nhận sang một tài khoản khác không?"}
              </legend>
              {(
                [
                  ["yes", "Có"],
                  ["no", "Không"],
                  ["unsure", "Không chắc"],
                ] as const
              ).map(([value, label]) => (
                <label key={value} style={{ marginRight: 16 }}>
                  <input
                    type="radio"
                    name="advisory-answer"
                    value={value}
                    checked={answer === value}
                    onChange={() => choose(value)}
                  />{" "}
                  {label}
                </label>
              ))}
            </fieldset>
          )}
          {(answer === "yes" || answer === "unsure") && (
            <p>
              Hãy xác minh yêu cầu qua kênh liên hệ độc lập hoặc kênh chính thức
              của ngân hàng trước khi chuyển tiền.
            </p>
          )}
          {answer === "no" && (
            <p>
              Bạn vẫn nên kiểm tra lại thông tin người nhận và mục đích chuyển
              tiền.
            </p>
          )}
        </div>
      }
    />
  );
}
