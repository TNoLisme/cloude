import { readFileSync } from "node:fs";
import yaml from "js-yaml";
import { describe, expect, it } from "vitest";
import { z } from "zod";

const read = (version) =>
  readFileSync(
    new URL(
      `../../../../digitalbanking-docs/openapi/digital-banking-${version}.yaml`,
      import.meta.url,
    ),
    "utf8",
  );
const v1 = yaml.load(read("v1"));
const v2 = yaml.load(read("v2"));

describe("advisory capability payload contract", () => {
  const legacy = z.fromJSONSchema(
    v1.components.schemas.TransferRiskAssessmentResponse,
  );
  const scenario = z.fromJSONSchema(
    v1.components.schemas.TransferScenarioAssessmentResponse,
  );
  const combined = z.fromJSONSchema(
    v1.components.schemas.TransferCombinedScenarioAssessmentResponse,
  );
  const v3 = z.fromJSONSchema(
    v1.components.schemas.TransferScenarioV3AssessmentResponse,
  );
  const v4 = z.fromJSONSchema(
    v1.components.schemas.TransferScenarioV4AssessmentResponse,
  );
  const base = {
    status: "WARNING",
    reasons: [],
    correlationId: "synthetic-contract",
  };

  it("keeps the combined recommendation strict and confined to rule cases", () => {
    const warning = {
      ...base,
      caseCode: "C1",
      questionCode: null,
      reviewRecommended: true,
    };
    expect(combined.safeParse(warning).success).toBe(true);
    expect(v3.safeParse(warning).success).toBe(true);
    expect(scenario.safeParse(warning).success).toBe(false);
    expect(combined.safeParse({ ...warning, score: 0.9 }).success).toBe(false);
    expect(
      combined.safeParse({ ...warning, status: "NO_WARNING", caseCode: null })
        .success,
    ).toBe(false);
    expect(
      combined.safeParse({
        ...warning,
        questionCode: "RECENT_INCOMING_FORWARD",
      }).success,
    ).toBe(false);
  });

  it("supports UNUSUAL_TRANSFER_BURST in scenarios-v3 without breaking scenarios-v2 validator", () => {
    const burst = {
      ...base,
      reasons: ["UNUSUAL_TRANSFER_BURST"],
      caseCode: null,
      questionCode: null,
      reviewRecommended: false,
    };
    expect(v3.safeParse(burst).success).toBe(true);
    expect(v3.safeParse({ ...burst, reviewRecommended: true }).success).toBe(
      true,
    );
    expect(combined.safeParse(burst).success).toBe(false);
    expect(
      v3.safeParse({ ...burst, questionCode: "SECOND_TRANSFER_ESCALATION" })
        .success,
    ).toBe(false);
    expect(v3.safeParse({ ...burst, reasons: ["NEW_RECIPIENT"] }).success).toBe(
      false,
    );
  });

  it("supports Provider-led warningLevel in scenarios-v4 without reviewRecommended", () => {
    const v4Red = {
      ...base,
      warningLevel: "RED",
      caseCode: null,
      questionCode: null,
    };
    const v4None = {
      ...base,
      status: "NO_WARNING",
      warningLevel: "NONE",
      caseCode: null,
      questionCode: null,
    };
    expect(v4.safeParse(v4Red).success).toBe(true);
    expect(v4.safeParse(v4None).success).toBe(true);
    expect(
      v4.safeParse({
        ...base,
        warningLevel: "YELLOW",
        caseCode: "C2",
        questionCode: "SECOND_TRANSFER_ESCALATION",
      }).success,
    ).toBe(true);
    expect(v4.safeParse({ ...v4Red, reviewRecommended: true }).success).toBe(
      false,
    );
    expect(v4.safeParse({ ...v4Red, score: 0.92 }).success).toBe(false);
  });

  it.each([
    ["C1", null],
    ["C2", "SECOND_TRANSFER_ESCALATION"],
    ["C3", null],
    ["C4", null],
    ["C5", "RECENT_INCOMING_FORWARD"],
  ])(
    "accepts the rule-owned case/question pair for %s only in the opted-in schema",
    (caseCode, questionCode) => {
      const payload = { ...base, caseCode, questionCode };
      expect(scenario.safeParse(payload).success).toBe(true);
      expect(legacy.safeParse(payload).success).toBe(false);
      expect(legacy.safeParse(base).success).toBe(true);
      expect(scenario.safeParse(base).success).toBe(false);
    },
  );

  it.each([
    { caseCode: "C1", questionCode: "RECENT_INCOMING_FORWARD" },
    { caseCode: "C2", questionCode: null },
    { caseCode: "C5", questionCode: "SECOND_TRANSFER_ESCALATION" },
    { caseCode: "C6", questionCode: null },
    { caseCode: null, questionCode: null },
    { caseCode: "C5", questionCode: "RECENT_INCOMING_FORWARD", score: 0.99 },
    { caseCode: "C5", questionCode: "RECENT_INCOMING_FORWARD", answer: "yes" },
    {
      status: "NO_WARNING",
      caseCode: "C5",
      questionCode: "RECENT_INCOMING_FORWARD",
    },
  ])("rejects inconsistent or extra scenario data %#", (values) => {
    expect(scenario.safeParse({ ...base, ...values }).success).toBe(false);
  });

  it.each(["NO_WARNING", "INSUFFICIENT_HISTORY", "UNAVAILABLE"])(
    "accepts null UI decisions for %s",
    (status) => {
      expect(
        scenario.safeParse({
          ...base,
          status,
          caseCode: null,
          questionCode: null,
        }).success,
      ).toBe(true);
    },
  );
});
describe("separate v1/v2 contracts", () => {
  it("preserves v1 session and masked account owner with self-only numbers in v1.10.0", () => {
    expect(v1.info.version).toBe("1.10.0");
    expect(
      v1.components.schemas.OwnerAccountSummary.allOf[1].required,
    ).toContain("accountNumber");
    expect(
      v1.components.schemas.OwnerCustomerProfile.allOf[1].required,
    ).toContain("phone");
    expect(v1.components.schemas.CustomerProfile.properties).not.toHaveProperty(
      "phone",
    );
    expect(v1.components.schemas.AccountSummary.properties).not.toHaveProperty(
      "accountNumber",
    );
    expect(v1.components.securitySchemes.sessionCookie.name).toBe("DB_SESSION");
    expect(v1.components.schemas.ChallengePurpose.enum).toContain(
      "LOGIN_NEW_DEVICE",
    );
    expect(v1.components.schemas.AccountOwner.properties).toHaveProperty(
      "customerId",
    );
    expect(v1.components.schemas.AccountOwner.properties).not.toHaveProperty(
      "fullName",
    );
  });
  it("keeps the historical v2 draft separate from the newer v1 contract", () => {
    expect(v2.info.version).toBe("2.0.0");
    expect(v2.components.securitySchemes.sessionCookie.name).toBe(
      "SESSION_TOKEN",
    );
    expect(v2.components.schemas.ChallengePurpose.enum).toEqual([
      "LOGIN_MFA",
      "TRANSFER_STEP_UP",
      "SENSITIVE_ACTION",
    ]);
    expect(v2.components.headers.SetCookie.description).toContain("Path=/api");
    expect(v2.servers.every((server) => server.url.endsWith("/api/v2"))).toBe(
      true,
    );
    const operationIds = Object.values(v2.paths).flatMap((item) =>
      Object.values(item)
        .filter(
          (value) =>
            value && typeof value === "object" && "operationId" in value,
        )
        .map((value) => value.operationId),
    );
    expect(operationIds).toHaveLength(30);
    expect(new Set(operationIds).size).toBe(30);
  });
});
