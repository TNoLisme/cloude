import { z } from "zod";
import { ApiError, type ApiClient } from "../../../shared/api/client";
import { isApiId } from "../../../shared/lib/id";
import { purposeSchema } from "../../transfers/v1/transfer-purpose";

const id = z.string().refine(isApiId);
const instant = z.iso.datetime({ offset: true });

export const advisoryStatuses = [
  "WARNING",
  "NO_WARNING",
  "INSUFFICIENT_HISTORY",
  "UNAVAILABLE",
] as const;

export const classifierStatuses = [
  "DISABLED",
  "SKIPPED",
  "SUCCESS",
  "TIMEOUT",
  "HTTP_ERROR",
  "INVALID_RESPONSE",
] as const;

export const evaluationPhases = ["RULE_ONLY", "COMBINED"] as const;

export const warningLevels = ["NONE", "YELLOW", "RED"] as const;
export const decisionSources = ["PROVIDER", "RULE", "NONE"] as const;

const summarySchema = z.object({
  assessmentId: id,
  draftId: z.string(),
  evaluationPhase: z.enum(evaluationPhases),
  customerId: id,
  sourceAccountId: id,
  sourceAccountMasked: z.string(),
  destinationAccountId: id.nullable().optional(),
  destinationAccountMasked: z.string().nullable().optional(),
  amount: z.string(),
  currency: z.literal("VND"),
  purposeCategory: purposeSchema,
  purposeSelfDeclared: z.boolean(),
  finalStatus: z.enum(advisoryStatuses),
  ruleStatus: z.enum(advisoryStatuses),
  ruleReasons: z.array(z.string()),
  classifierStatus: z.enum(classifierStatuses),
  classifierScore: z.number().nullable().optional(),
  contributingSources: z.array(z.string()),
  totalDurationMs: z.number().int().nonnegative(),
  assessedAt: instant,
  correlationId: z.string(),
  transferReference: z.string().nullable().optional(),
  warningLevel: z.enum(warningLevels).nullable().optional(),
  decisionSource: z.enum(decisionSources).nullable().optional(),
});

const explanationSchema = z.object({
  summaryCode: z.string(),
  ruleEvaluated: z.boolean(),
  ruleMatchedReasons: z.array(z.string()),
  classifierParticipated: z.boolean(),
  classifierTriggered: z.boolean(),
  finalDecisionBasis: z.string(),
});

const detailSchema = summarySchema.extend({
  actorUserId: id,
  requestId: z.string().nullable().optional(),
  destinationSameCustomer: z.boolean().nullable().optional(),
  featureVersion: z.string(),
  featureSnapshot: z.record(z.string(), z.unknown()),
  rulePolicyVersion: z.number().int().nullable().optional(),
  rulePolicySnapshot: z.record(z.string(), z.unknown()).nullable().optional(),
  classifierModel: z.string().nullable().optional(),
  promptVersion: z.string().nullable().optional(),
  classifierConfigVersion: z.number().int().nullable().optional(),
  classifierThreshold: z.number().nullable().optional(),
  classifierRedThreshold: z.number().nullable().optional(),
  classifierHttpStatus: z.number().int().nullable().optional(),
  ruleDurationMs: z.number().int().nonnegative(),
  classifierDurationMs: z.number().int().nonnegative().nullable().optional(),
  explanation: explanationSchema,
  relatedPasses: z.array(summarySchema),
});

const pageSchema = z.object({
  items: z.array(summarySchema),
  page: z.object({
    number: z.number().int().nonnegative(),
    size: z.number().int().min(1).max(100),
    totalElements: z.number().int().nonnegative(),
    totalPages: z.number().int().nonnegative(),
    first: z.boolean(),
    last: z.boolean(),
  }),
  asOf: instant,
});

export type AdvisoryAssessmentSummary = z.infer<typeof summarySchema>;
export type AdvisoryAssessmentDetail = z.infer<typeof detailSchema>;

export type AdvisoryAssessmentFilters = {
  page: number;
  size?: number;
  sort?: "assessedAt,desc" | "assessedAt,asc";
  status?: (typeof advisoryStatuses)[number];
  classifierStatus?: (typeof classifierStatuses)[number];
  evaluationPhase?: (typeof evaluationPhases)[number];
  customerId?: string;
  assessmentId?: string;
  draftId?: string;
  correlationId?: string;
  transferReference?: string;
  from?: string;
  to?: string;
};

export const advisoryAssessmentApi = {
  list: async (
    client: ApiClient,
    filters: AdvisoryAssessmentFilters,
    signal: AbortSignal,
  ) => {
    if (!Number.isInteger(filters.page) || filters.page < 0)
      throw new TypeError("Invalid page");
    const size = filters.size ?? 20;
    if (!Number.isInteger(size) || size < 1 || size > 100)
      throw new TypeError("Invalid size");
    const query = new URLSearchParams({
      page: String(filters.page),
      size: String(size),
      sort: filters.sort ?? "assessedAt,desc",
    });
    for (const key of [
      "status",
      "classifierStatus",
      "evaluationPhase",
      "customerId",
      "assessmentId",
      "draftId",
      "correlationId",
      "transferReference",
      "from",
      "to",
    ] as const) {
      if (filters[key]) query.set(key, filters[key]);
    }
    const response = await client.request("/admin/advisory-assessments", {
      signal,
      query,
    });
    const parsed = pageSchema.safeParse(response.data);
    if (response.status !== 200 || !parsed.success)
      throw new ApiError("INVALID_RESPONSE", response);
    return parsed.data;
  },

  detail: async (client: ApiClient, idValue: string, signal: AbortSignal) => {
    if (!isApiId(idValue)) throw new TypeError("Invalid assessment ID");
    const response = await client.request(
      `/admin/advisory-assessments/${idValue}`,
      { signal },
    );
    const parsed = detailSchema.safeParse(response.data);
    if (response.status !== 200 || !parsed.success)
      throw new ApiError("INVALID_RESPONSE", response);
    return parsed.data;
  },
};
