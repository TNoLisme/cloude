import { lazy, Suspense, type ReactNode } from "react";
import { Navigate, useLocation } from "react-router-dom";
import type { ApiClient } from "../../../shared/api/client";
import type { AuthResponse } from "../../../shared/auth/contracts";
import { TransactionPinPanel } from "./TransactionPinPanel";
import { SecurityWorkspaceShell } from "../../../shared/ui/SecurityWorkspaceShell";

const TrustedDevicePanel = lazy(() =>
  import("./TrustedDevicePanel").then((module) => ({
    default: module.TrustedDevicePanel,
  })),
);

export function DeviceWorkspace({
  auth,
  client,
  children,
}: {
  auth: AuthResponse;
  client: ApiClient;
  children: ReactNode;
}) {
  const { pathname } = useLocation();
  if (pathname === "/security/passcode")
    return <Navigate to="/security/devices" replace />;
  if (pathname !== "/security/devices") return children;
  const back =
    auth.user.userType === "CUSTOMER"
      ? "/customer"
      : auth.user.roles.includes("AUDITOR")
        ? "/staff/audit"
        : "/staff/approvals";
  return (
    <SecurityWorkspaceShell auth={auth} back={back}>
      <main id="security-main" tabIndex={-1}>
        <h1>Bảo mật</h1>
        {auth.user.userType === "CUSTOMER" && (
          <TransactionPinPanel
            key={auth.user.userId}
            client={client}
            csrfToken={auth.session.csrfToken}
          />
        )}
        <Suspense fallback={<p role="status">Đang tải thiết bị tin cậy.</p>}>
          <TrustedDevicePanel
            key={auth.user.userId}
            client={client}
            auth={auth}
          />
        </Suspense>
      </main>
    </SecurityWorkspaceShell>
  );
}
