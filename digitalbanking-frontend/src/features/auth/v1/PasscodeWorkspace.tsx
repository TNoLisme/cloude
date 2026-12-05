import { useEffect, type ReactNode } from "react";
import { useLocation } from "react-router-dom";
import type { AuthResponse } from "../../../shared/auth/contracts";
import type { V2Session } from "../v2/AuthScreens";
import { SecurityWorkspaceShell } from "../../../shared/ui/SecurityWorkspaceShell";
import { PasscodeSettings } from "./PasscodeSettings";
import { passcodeApi } from "./passcode-api";

export function PasscodeWorkspace({
  session,
  auth,
  logout,
  children,
  onAvailability,
}: {
  session: V2Session;
  auth: AuthResponse;
  logout: () => Promise<void>;
  children: ReactNode;
  onAvailability: (available: boolean) => void;
}) {
  const location = useLocation();
  useEffect(() => {
    const request = new AbortController();
    void passcodeApi(session.client)
      .context(request.signal)
      .then((value) => onAvailability(value.available))
      .catch(() => {});
    return () => request.abort();
  }, [session.client, onAvailability, auth.user.userId]);
  if (location.pathname !== "/security/passcode") return children;
  const back =
    auth.user.userType === "CUSTOMER"
      ? "/customer"
      : auth.user.roles.includes("AUDITOR")
        ? "/staff/audit"
        : "/staff/approvals";
  return (
    <SecurityWorkspaceShell auth={auth} back={back}>
      <PasscodeSettings
        key={auth.user.userId}
        session={session}
        back={back}
        reauth={logout}
      />
    </SecurityWorkspaceShell>
  );
}
