import type { AuthResponse } from "./contracts";

type User = AuthResponse["user"];

// FE display policy for the read-only single-bank MVP slice in 07 §3.4–3.6.
// A 403 from the server remains authoritative when assignments change.
export function canOpenCustomerDashboard(user: User): boolean {
  return user.userType === "CUSTOMER" && user.roles.includes("CUSTOMER");
}

export function canOpenStaffWorkspace(user: User): boolean {
  return (
    user.userType === "STAFF" &&
    !user.roles.includes("CUSTOMER") &&
    user.roles.some((role) => ["OPERATIONS", "ADMIN", "AUDITOR"].includes(role))
  );
}

export function canReadStaffCustomerProfile(user: User): boolean {
  return (
    user.userType === "STAFF" &&
    !user.roles.includes("CUSTOMER") &&
    (user.roles.includes("OPERATIONS") ||
      user.roles.includes("ADMIN") ||
      user.roles.includes("AUDITOR"))
  );
}

export function canReadStaffCustomerAccounts(user: User): boolean {
  return (
    user.userType === "STAFF" &&
    !user.roles.includes("CUSTOMER") &&
    (user.roles.includes("OPERATIONS") ||
      user.roles.includes("ADMIN") ||
      user.roles.includes("AUDITOR"))
  );
}

// GAP-12 display gate. The API checks AUDITOR and AUDIT_EXPORT on every request.
export function canExportAudit(user: User): boolean {
  return (
    user.userType === "STAFF" &&
    !user.roles.includes("CUSTOMER") &&
    user.roles.includes("AUDITOR")
  );
}

// Read-only advisory trace gate matching backend FRAUD_READ / FRAUD_REVIEW.
export function canReadAdvisoryAssessments(user: User): boolean {
  return (
    user.userType === "STAFF" &&
    !user.roles.includes("CUSTOMER") &&
    user.roles.some((role) => ["ADMIN", "OPERATIONS", "AUDITOR"].includes(role))
  );
}

export function canReadStaffTransactions(user: User): boolean {
  return canOpenStaffWorkspace(user);
}

export function canReviewFraud(user: User): boolean {
  return (
    user.userType === "STAFF" &&
    !user.roles.includes("CUSTOMER") &&
    user.roles.includes("OPERATIONS")
  );
}
