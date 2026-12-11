import { styleCsp } from "./app/csp";
import { createRoot } from "react-dom/client";
import { ConfigProvider } from "antd";
import viVN from "antd/locale/vi_VN";
import { QueryClientProvider } from "@tanstack/react-query";
import { queryClient } from "./app/query";
import "./styles.css";
import "./shared/ui/staff-appearance.css";
import { applyDesignTokens, bankingTheme } from "./shared/ui/theme";

async function mount() {
  applyDesignTokens(document.documentElement);
  const mock =
    import.meta.env.DEV && import.meta.env.VITE_ENABLE_MOCKS === "true";
  // Switching from dev:mock to dev:api on the same origin must not leave an
  // already controlling MSW worker between this entry and the real backend.
  if (!mock && import.meta.env.DEV && "serviceWorker" in navigator) {
    const registrations = await navigator.serviceWorker.getRegistrations();
    const stale = registrations.filter((registration) =>
      registration.active?.scriptURL.endsWith("/mockServiceWorker.js"),
    );
    await Promise.all(stale.map((registration) => registration.unregister()));
    if (
      navigator.serviceWorker.controller?.scriptURL.endsWith(
        "/mockServiceWorker.js",
      )
    ) {
      location.reload();
      return;
    }
  }
  const uiuxPreview =
    mock && new URLSearchParams(location.search).get("uiuxPreview") === "v1"
      ? await import("./mocks/UIUXPreview")
      : null;
  const customerPreview =
    mock && new URLSearchParams(location.search).get("customerPreview") === "v2"
      ? await import("./mocks/CustomerPreview")
      : null;
  const makerCheckerPreview =
    mock &&
    new URLSearchParams(location.search).get("makerCheckerPreview") === "v1"
      ? await import("./mocks/MakerCheckerPreview")
      : null;
  const approvalPreview =
    mock && new URLSearchParams(location.search).get("approvalPreview") === "v2"
      ? await import("./mocks/ApprovalPreview")
      : null;
  const rolePreview =
    mock && new URLSearchParams(location.search).get("rolePreview") === "v2"
      ? await import("./mocks/RolePreview")
      : null;
  const staffCustomerPreview =
    mock && new URLSearchParams(location.search).get("staffPreview") === "v2"
      ? await import("./mocks/StaffCustomerPreview")
      : null;
  const fraudPreview =
    mock && new URLSearchParams(location.search).get("fraudPreview") === "v2"
      ? await import("./mocks/FraudPreview")
      : null;
  const auditPreview =
    mock && new URLSearchParams(location.search).get("auditPreview") === "v2"
      ? await import("./mocks/AuditPreview")
      : null;
  const transferPreview =
    mock && new URLSearchParams(location.search).get("transferPreview") === "v2"
      ? await import("./mocks/TransferPreview")
      : null;
  const advisoryPreview =
    mock && new URLSearchParams(location.search).get("advisoryPreview") === "v1"
      ? await import("./mocks/AdvisoryPreview")
      : null;
  const authPreview =
    mock && new URLSearchParams(location.search).get("authPreview") === "v2"
      ? await import("./mocks/AuthPreview")
      : null;
  const Preview =
    mock &&
    !uiuxPreview &&
    !authPreview &&
    !makerCheckerPreview &&
    !customerPreview &&
    !approvalPreview &&
    !rolePreview &&
    !staffCustomerPreview &&
    !fraudPreview &&
    !auditPreview &&
    !advisoryPreview &&
    !transferPreview
      ? (await import("./mocks/PreviewShell")).PreviewShell
      : null;
  if (mock) {
    const { startMocks, worker } = await import("./mocks/browser");
    await startMocks();
    if (advisoryPreview) worker.use(advisoryPreview.advisoryPreviewHandler);
    else if (uiuxPreview) uiuxPreview.prepareUIUXPreview();
    else if (makerCheckerPreview)
      makerCheckerPreview.prepareMakerCheckerPreview();
    else if (rolePreview) rolePreview.prepareRolePreview();
    else if (fraudPreview) fraudPreview.prepareFraudPreview();
    else if (auditPreview) auditPreview.prepareAuditPreview();
    else if (transferPreview) transferPreview.prepareTransferPreview();
    else if (staffCustomerPreview)
      staffCustomerPreview.prepareStaffCustomerPreview();
    else if (approvalPreview) approvalPreview.prepareApprovalPreview();
    else if (customerPreview) customerPreview.prepareCustomerPreview();
    else if (authPreview) authPreview.prepareV2AuthPreview();
    else (await import("./mocks/handlers")).selectPreviewSession();
  }
  const LegacyApp = Preview ? (await import("./app/App")).App : null;
  const AuthApiApp = !mock
    ? (await import("./features/auth/v1/AuthApiApp")).AuthApiApp
    : null;
  const app = advisoryPreview ? (
    <advisoryPreview.AdvisoryPreview />
  ) : uiuxPreview ? (
    <uiuxPreview.UIUXPreview />
  ) : makerCheckerPreview ? (
    <makerCheckerPreview.MakerCheckerPreview />
  ) : rolePreview ? (
    <rolePreview.RolePreview />
  ) : fraudPreview ? (
    <fraudPreview.FraudPreview />
  ) : auditPreview ? (
    <auditPreview.AuditPreview />
  ) : transferPreview ? (
    <transferPreview.TransferPreview />
  ) : staffCustomerPreview ? (
    <staffCustomerPreview.StaffCustomerPreview />
  ) : approvalPreview ? (
    <approvalPreview.ApprovalPreview />
  ) : customerPreview ? (
    <customerPreview.CustomerPreview />
  ) : authPreview ? (
    <authPreview.AuthPreview />
  ) : Preview && LegacyApp ? (
    <Preview>
      <LegacyApp />
    </Preview>
  ) : AuthApiApp ? (
    <AuthApiApp />
  ) : null;
  createRoot(document.getElementById("root")!).render(
    <ConfigProvider csp={styleCsp} locale={viVN} theme={bankingTheme}>
      <QueryClientProvider client={queryClient}>{app}</QueryClientProvider>
    </ConfigProvider>,
  );
}
void mount().catch(() => {
  document.getElementById("root")!.textContent =
    "Không khởi động được giao diện. Vui lòng tải lại trang để thử lại.";
});
