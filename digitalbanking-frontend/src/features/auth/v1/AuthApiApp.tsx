import { MaintenancePanel } from "../../staff/v1/MaintenancePanel";
import { TrustedDevicePanel } from "./TrustedDevicePanel";
import { NationalIdPanel } from "./NationalIdPanel";
import { Space } from "antd";
import { useEffect, useState } from "react";
import { BrowserRouter } from "react-router-dom";
import { queryClient } from "../../../app/query";
import { transferFlow } from "../../../stores/transfer";
import { operatorFlow } from "../../../stores/operator";
import { session as legacySession } from "../../../stores/session";
import { createV1Session } from "../../../shared/auth/session";
import { browserSessionSync } from "../../../shared/auth/session-sync";
import { AuthSplitLayout } from "../v2/AuthSplitLayout";
import { V2AuthFlow } from "../v2/AuthFlow";
import { V2SessionSummary } from "../v2/AuthScreens";
import { canOpenCustomerDashboard } from "../../../shared/auth/feature-policy";
import { createV1CustomerReadApi } from "../../accounts/v1/customer-read-api";
import { V1CustomerDashboard } from "../../accounts/v1/V1CustomerDashboard";
import { createV1HistoryReadApi } from "../../history/v1/history-read-api";
import { createV1LimitsReadApi } from "../../limits/v1/limits-read-api";
import { createApiClient } from "../../../shared/api/client";
import { canOpenStaffWorkspace } from "../../../shared/auth/feature-policy";
import { V1StaffWorkspace } from "../../staff/v1/V1StaffWorkspace";
import { transferRecovery } from "../../transfers/v1/transfer-recovery";

const v1Path = (path: string) => path;

/** Real v1 auth entry. No MSW, fixture state, bearer or refresh endpoint. */
export function AuthApiApp() {
  const [{ controller, reader, history, limits, staff }] = useState(() => {
    const baseUrl = import.meta.env.VITE_API_BASE_URL || "/api/v1";
    const reader = createV1CustomerReadApi({
      baseUrl,
      onSessionExpired: () => controller.restartLogin(),
    });
    const history = createV1HistoryReadApi({
      baseUrl,
      onSessionExpired: () => controller.restartLogin(),
    });
    const limits = createV1LimitsReadApi({
      baseUrl,
      onSessionExpired: () => controller.restartLogin(),
    });
    const staff = createApiClient({
      baseUrl,
      onSessionExpired: () => controller.restartLogin(),
      onForbidden: () => {
        void queryClient.cancelQueries({ queryKey: ["staff-v1"] });
        queryClient.removeQueries({ queryKey: ["staff-v1"] });
      },
    });
    const controller = createV1Session({
      baseUrl,
      sync: browserSessionSync(),
      onSessionCleared() {
        transferRecovery.detachSession();
        reader.invalidate();
        history.invalidate();
        limits.invalidate();
        staff.invalidate();
        void queryClient.cancelQueries();
        queryClient.clear();
        transferFlow.getState().clear();
        operatorFlow.getState().setSeed(null);
        legacySession.getState().clear();
      },
    });
    return { controller, reader, history, limits, staff };
  });
  useEffect(
    () => () => {
      controller.dispose();
      reader.dispose();
      history.dispose();
      limits.dispose();
      staff.dispose();
    },
    [controller, reader, history, limits, staff],
  );
  return (
    <BrowserRouter>
      <V2AuthFlow
        session={controller}
        nativeLogin
        customerDashboard
        staffDashboard
        pathFor={v1Path}
        renderFrame={(content) => <AuthSplitLayout>{content}</AuthSplitLayout>}
        renderAuthenticated={(auth, logout, ending) =>
          canOpenCustomerDashboard(auth.user) ? (
            <V1CustomerDashboard
              securityTools={
                <Space wrap>
                  <NationalIdPanel client={controller.client} auth={auth} />
                  <TrustedDevicePanel
                    key={`${auth.user.userId}:${auth.session.absoluteExpiresAt}`}
                    client={controller.client}
                    auth={auth}
                  />
                </Space>
              }
              auth={auth}
              reader={reader}
              history={history}
              limits={limits}
              logout={logout}
              ending={ending}
            />
          ) : canOpenStaffWorkspace(auth.user) ? (
            <V1StaffWorkspace
              securityTools={
                <>
                  <MaintenancePanel
                    key={`${auth.user.userId}:${auth.session.absoluteExpiresAt}`}
                    client={staff}
                    auth={auth}
                  />
                  <TrustedDevicePanel
                    key={`${auth.user.userId}:${auth.session.absoluteExpiresAt}`}
                    client={controller.client}
                    auth={auth}
                  />
                </>
              }
              auth={auth}
              client={staff}
              logout={logout}
              ending={ending}
            />
          ) : (
            <V2SessionSummary auth={auth} logout={logout} ending={ending} />
          )
        }
      />
    </BrowserRouter>
  );
}
