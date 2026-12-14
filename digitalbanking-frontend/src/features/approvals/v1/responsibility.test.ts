import { it, expect } from "vitest";
import { decisionBlockReason, type Actor } from "./model";

const user: Actor = {
  userId: "31",
  userType: "STAFF",
  customerId: null,
  displayName: "QA",
  roles: ["ADMIN"],
  privileges: ["CHECKER"],
};
const row = {
  requestType: "ROLE_CHANGE",
  status: "PENDING",
  maker: { userId: "32" },
  targetId: "33",
};

it("distinguishes the maker, the affected employee, missing privilege and final status", () => {
  expect(decisionBlockReason(user, row)).toBeUndefined();
  expect(decisionBlockReason({ ...user, userId: "32" }, row)).toContain(
    "người tạo",
  );
  expect(decisionBlockReason({ ...user, userId: "33" }, row)).toContain(
    "được thay đổi quyền",
  );
  expect(decisionBlockReason({ ...user, privileges: [] }, row)).toContain(
    "quyền phê duyệt",
  );
  expect(decisionBlockReason(user, { ...row, status: "APPROVED" })).toContain(
    "không còn",
  );
});
it.each([
  "LIMIT_CHANGE",
  "ACCOUNT_STATUS_CHANGE",
  "RETENTION_HOLD",
  "ROLE_CHANGE",
])("checks role and privilege together for %s", (requestType) => {
  const item = { ...row, requestType };
  expect(
    decisionBlockReason({ ...user, roles: ["AUDITOR"] }, item),
  ).toBeTruthy();
  expect(decisionBlockReason(user, item)).toBeUndefined();
  expect(!decisionBlockReason({ ...user, roles: ["OPERATIONS"] }, item)).toBe(
    ["LIMIT_CHANGE", "ACCOUNT_STATUS_CHANGE"].includes(requestType),
  );
});
