import { ApiError, type ApiClient } from "../../../shared/api/client";
import type { operations } from "../../../shared/api/generated/openapi";
import { fraudApi, fraudFlagSchema, type FraudFilters } from "../v2/fraud-api";
import type { z } from "zod";

type ReviewRequest =
  operations["reviewFraudFlag"]["requestBody"]["content"]["application/json"];
export type FraudDecision = ReviewRequest["decision"];
const reviewFlagSchema = fraudFlagSchema.omit({
  matchedValue: true,
  notes: true,
});
export type ReviewFlag = z.infer<typeof reviewFlagSchema>;

export const decisionStatus = {
  ALLOW: "ALLOWED",
  BLOCK: "BLOCKED",
  ESCALATE: "UNDER_REVIEW",
  CLOSE: "CLOSED",
} satisfies Record<FraudDecision, ReviewFlag["status"]>;

export function isReviewable(flag: ReviewFlag) {
  return flag.status === "OPEN" || flag.status === "UNDER_REVIEW";
}

export const fraudReviewApi = {
  async list(client: ApiClient, filters: FraudFilters, signal: AbortSignal) {
    const response = await fraudApi.list(client, filters, signal);
    return {
      ...response,
      items: response.items.map((item) => reviewFlagSchema.parse(item)),
    };
  },
  async review(
    client: ApiClient,
    flag: ReviewFlag,
    decision: FraudDecision,
    notes: string,
    csrfToken: string,
    signal: AbortSignal,
  ): Promise<ReviewFlag> {
    const body: ReviewRequest = { decision, ...(notes.trim() && { notes }) };
    const response = await client.request(
      `/fraud-flags/${flag.flagId}/review`,
      {
        method: "POST",
        body,
        csrfToken,
        signal,
      },
    );
    const parsed = reviewFlagSchema.safeParse(response.data);
    if (
      response.status !== 200 ||
      !parsed.success ||
      parsed.data.flagId !== flag.flagId ||
      parsed.data.transferReference !== flag.transferReference ||
      parsed.data.decision !== decision ||
      parsed.data.status !== decisionStatus[decision] ||
      !parsed.data.reviewedBy ||
      !parsed.data.reviewedAt
    ) {
      throw new ApiError("INVALID_RESPONSE", response);
    }
    return parsed.data;
  },
  async readBack(client: ApiClient, flag: ReviewFlag, signal: AbortSignal) {
    for (let page = 0; ; page++) {
      const result = await fraudReviewApi.list(
        client,
        { reference: flag.transferReference, page, size: 100 },
        signal,
      );
      if (result.page.number !== page) return null;
      const exact = result.items.find((item) => item.flagId === flag.flagId);
      if (exact?.transferReference === flag.transferReference) {
        return exact;
      }
      if (result.page.last || page + 1 >= result.page.totalPages) return null;
    }
  },
};
