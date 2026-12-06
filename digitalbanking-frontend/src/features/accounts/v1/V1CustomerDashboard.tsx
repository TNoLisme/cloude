import { useState, type ReactNode } from "react";
import { Alert, Button, Descriptions, Spin, Tag } from "antd";
import { useQuery } from "@tanstack/react-query";
import { Link, useLocation, useMatch, useNavigate } from "react-router-dom";
import { Brand, Heading, Panel, date } from "../../../components/shared";
import { Icon, Illustration } from "../../../components/icons";
import { formatMoney } from "../../../shared/lib/money";
import { ApiError } from "../../../shared/api/client";
import type { AuthResponse } from "../../../shared/auth/contracts";
import { CustomerProfilePanel } from "../v2/CustomerPanels";
import { V1HomeOverview } from "./V1HomeOverview";
import type {
  createV1CustomerReadApi,
  V1AccountDetail,
} from "./customer-read-api";
import type { createV1HistoryReadApi } from "../../history/v1/history-read-api";
import type { createV1LimitsReadApi } from "../../limits/v1/limits-read-api";
import { HistoryView } from "../../history/v2/HistoryView";
import { LimitsView } from "../../limits/v2/LimitsView";
import { M5TransferPage } from "../../transfers/v1/M5TransferPage";
import {
  TransferRecoveryNotice,
  TransferRecoveryView,
} from "../../transfers/v1/TransferRecoveryView";
import styles from "../../../layouts/AppLayout.module.css";
import homeStyles from "../../../mocks/CustomerHome.module.css";

type Reader = ReturnType<typeof createV1CustomerReadApi>;

function ReadProblem({ error, retry }: { error: unknown; retry: () => void }) {
  const status = error instanceof ApiError ? error.meta.status : 0;
  const message =
    status === 403
      ? "Bạn không có quyền xem dữ liệu này."
      : status === 404
        ? "Không tìm thấy dữ liệu được yêu cầu."
        : status === 401
          ? "Phiên đã hết hiệu lực. Vui lòng đăng nhập lại."
          : "Không thể tải dữ liệu. Vui lòng thử lại.";
  return (
    <Alert
      type="error"
      showIcon
      role="alert"
      message={message}
      action={<Button onClick={retry}>Thử lại</Button>}
    />
  );
}

function AccountDetail({ account }: { account: V1AccountDetail }) {
  const status =
    account.status === "ACTIVE"
      ? "Đang hoạt động"
      : account.status === "LOCKED"
        ? "Đã khóa"
        : account.status === "CLOSED"
          ? "Đã đóng"
          : "Trạng thái chưa hỗ trợ";
  return (
    <Panel narrow title="Tài khoản VND">
      <p className="balance-value">{formatMoney(account.availableBalance)}</p>
      <Descriptions
        column={1}
        colon={false}
        items={[
          {
            key: "owner",
            label: "Mã khách hàng",
            children: account.owner.customerId,
          },
          {
            key: "number",
            label: "Số tài khoản",
            children: account.accountNumberMasked,
          },
          { key: "currency", label: "Loại tiền", children: account.currency },
          { key: "status", label: "Trạng thái", children: <Tag>{status}</Tag> },
          {
            key: "created",
            label: "Ngày mở",
            children: date(account.createdAt),
          },
          { key: "asof", label: "Cập nhật", children: date(account.asOf) },
        ]}
      />
    </Panel>
  );
}

export function V1CustomerDashboard({
  auth,
  reader,
  history,
  limits,
  logout,
  ending,
  securitySettings = false,
  profileActions,
}: {
  auth: AuthResponse;
  reader: Reader;
  history: ReturnType<typeof createV1HistoryReadApi>;
  limits: ReturnType<typeof createV1LimitsReadApi>;
  logout: () => Promise<void>;
  ending: boolean;
  securitySettings?: boolean;
  profileActions?: ReactNode;
}) {
  const location = useLocation();
  const [openMenuPath, setOpenMenuPath] = useState<string | null>(null);
  const menuOpen = openMenuPath === location.pathname;
  const navigate = useNavigate();
  const detailMatch = useMatch("/customer/accounts/:accountId");
  const transactionMatch = useMatch("/customer/history/:reference");
  const accountId = detailMatch?.params.accountId ?? "";
  const view =
    location.pathname === "/customer/transfers/recovery"
      ? "recovery"
      : location.pathname === "/customer/transfers/new"
        ? "recipient"
        : transactionMatch
          ? "transaction"
          : location.pathname === "/customer/history"
            ? "history"
            : location.pathname === "/customer/limits"
              ? "limits"
              : detailMatch
                ? "detail"
                : location.pathname === "/customer/profile"
                  ? "profile"
                  : "accounts";
  const scope = ["v1", auth.user.userId, auth.user.customerId, "customer"];
  const profile = useQuery({
    queryKey: [...scope, "profile"],
    queryFn: ({ signal }) => reader.profile(signal),
    enabled: view === "profile",
    retry: false,
    staleTime: 0,
  });
  const accounts = useQuery({
    queryKey: [...scope, "accounts"],
    queryFn: ({ signal }) => reader.accounts(signal),
    enabled: view === "accounts",
    retry: false,
    staleTime: 0,
  });
  const detail = useQuery({
    queryKey: [...scope, "detail", accountId],
    queryFn: ({ signal }) => reader.detail(accountId, signal),
    enabled: view === "detail",
    retry: false,
    staleTime: 0,
  });
  const current =
    view === "profile" ? profile : view === "detail" ? detail : accounts;
  const go = (path: string) => void navigate(path);

  return (
    <div
      className={`banking-shell customer-shell ${styles.shell} ${styles.customer} ${homeStyles.shell} ${homeStyles.v1}`}
    >
      <a className="skip-link" href="#customer-main">
        Bỏ qua điều hướng
      </a>
      <aside
        className={`${styles.sidebar} ${homeStyles.sidebar}`}
        data-menu-open={menuOpen}
      >
        <div className="workspace-brand">
          <Brand compact />
          <Button
            className="workspace-menu-toggle"
            aria-expanded={menuOpen}
            aria-controls="customer-navigation"
            onClick={() => setOpenMenuPath(menuOpen ? null : location.pathname)}
          >
            Menu
          </Button>
        </div>
        <nav
          id="customer-navigation"
          className={homeStyles.nav}
          aria-label="Điều hướng khách hàng"
        >
          <Link
            className={`${homeStyles.navItem} ${view === "accounts" ? homeStyles.active : ""}`}
            to="/customer"
            aria-current={view === "accounts" ? "page" : undefined}
          >
            <Icon name="home" /> <span>Trang chủ</span>
          </Link>
          <Link
            className={`${homeStyles.navItem} ${view === "recipient" || view === "recovery" ? homeStyles.active : ""}`}
            to="/customer/transfers/new"
            aria-current={
              view === "recipient" || view === "recovery" ? "page" : undefined
            }
          >
            <Icon name="transfer" /> <span>Chuyển tiền</span>
          </Link>
          <Link
            className={`${homeStyles.navItem} ${view === "detail" ? homeStyles.active : ""}`}
            to={
              accountId || accounts.data?.items[0]?.accountId
                ? `/customer/accounts/${accountId || accounts.data?.items[0]?.accountId}`
                : "/customer"
            }
            aria-current={view === "detail" ? "page" : undefined}
          >
            <Icon name="account" /> <span>Thông tin tài khoản</span>{" "}
            <Icon
              name="chevronRight"
              size="sm"
              className={homeStyles.chevron}
            />
          </Link>
          <Link
            className={`${homeStyles.navItem} ${view === "profile" ? homeStyles.active : ""}`}
            to="/customer/profile"
            aria-current={view === "profile" ? "page" : undefined}
          >
            <Icon name="profile" /> <span>Hồ sơ của tôi</span>{" "}
            <Icon
              name="chevronRight"
              size="sm"
              className={homeStyles.chevron}
            />
          </Link>
          <Link
            className={`${homeStyles.navItem} ${view === "history" || view === "transaction" ? homeStyles.active : ""}`}
            to="/customer/history"
            aria-current={
              view === "history" || view === "transaction" ? "page" : undefined
            }
          >
            <Icon name="history" /> <span>Lịch sử giao dịch</span>
          </Link>
          <Link
            className={`${homeStyles.navItem} ${view === "limits" ? homeStyles.active : ""}`}
            to="/customer/limits"
            aria-current={view === "limits" ? "page" : undefined}
          >
            <Icon name="limits" /> <span>Hạn mức</span>
          </Link>
          {securitySettings && (
            <Link to="/security/devices" className={homeStyles.navItem}>
              <Icon name="shield" />
              <span>Bảo mật</span>
            </Link>
          )}
        </nav>
        <div className="workspace-footer">
          <strong>{auth.user.displayName}</strong>Khách hàng cá nhân
        </div>
      </aside>
      <div className={styles.workspace}>
        <header className={`${styles.topbar} ${homeStyles.topbar}`}>
          <Brand compact />
          <div className={homeStyles.welcome}>
            <span>Chào mừng trở lại</span>
            <strong>{auth.user.displayName}</strong>
          </div>
          <div className={styles.topActions}>
            {securitySettings && (
              <Button disabled={ending} onClick={() => go("/security/devices")}>
                Bảo mật
              </Button>
            )}
            <Button
              disabled={ending}
              loading={ending}
              onClick={() => void logout()}
            >
              Đăng xuất
            </Button>
          </div>
        </header>
        <main
          id="customer-main"
          tabIndex={-1}
          className={`${styles.main} ${homeStyles.main}`}
        >
          <TransferRecoveryNotice />
          {view === "recovery" && (
            <TransferRecoveryView
              key={auth.user.userId}
              client={reader.client}
            />
          )}
          {view === "recipient" && (
            <M5TransferPage
              key={auth.user.userId}
              reader={reader}
              limits={limits}
              userId={auth.user.userId}
              csrfToken={auth.session.csrfToken}
            />
          )}
          {(view === "history" || view === "transaction") && (
            <HistoryView
              client={reader.client}
              userId={auth.user.userId}
              mode="v1"
              reference={transactionMatch?.params.reference}
              v1History={history}
              v1Customer={reader}
            />
          )}
          {view === "limits" && (
            <LimitsView
              client={reader.client}
              userId={auth.user.userId}
              scenario="api"
              v1Limits={limits}
              v1Customer={reader}
            />
          )}
          {view !== "history" &&
            view !== "recovery" &&
            view !== "recipient" &&
            view !== "transaction" &&
            view !== "limits" && (
              <Heading
                title={
                  view === "profile"
                    ? "Hồ sơ"
                    : view === "detail"
                      ? "Chi tiết tài khoản"
                      : `Xin chào, ${auth.user.displayName}`
                }
                action={
                  view === "accounts" ? (
                    <Button
                      type="primary"
                      onClick={() => go("/customer/transfers/new")}
                    >
                      <Icon name="transfer" />
                      Chuyển tiền
                    </Button>
                  ) : undefined
                }
                sub={
                  view === "profile"
                    ? "Thông tin cá nhân của bạn."
                    : "Tài khoản và những giao dịch gần đây của bạn."
                }
              />
            )}
          {view === "detail" && (
            <Button onClick={() => go("/customer")}>Quay lại danh sách</Button>
          )}
          {view !== "history" &&
            view !== "recovery" &&
            view !== "recipient" &&
            view !== "transaction" &&
            view !== "limits" &&
            current.isPending && (
              <div role="status">
                <Spin /> Đang tải dữ liệu
              </div>
            )}
          {view !== "history" &&
            view !== "recovery" &&
            view !== "recipient" &&
            view !== "transaction" &&
            view !== "limits" &&
            current.isError && (
              <ReadProblem
                error={current.error}
                retry={() => void current.refetch()}
              />
            )}
          {view === "profile" &&
            profile.data &&
            !profile.isError &&
            profileActions}
          {view === "profile" && !profile.isError && profile.data && (
            <CustomerProfilePanel profile={profile.data} />
          )}
          {view === "accounts" &&
            !accounts.isError &&
            accounts.data &&
            (accounts.data.items.length === 0 ? (
              <div className={homeStyles.emptyAccounts}>
                <Illustration name="emptyAccounts" />
                <p>Chưa có tài khoản.</p>
              </div>
            ) : (
              <V1HomeOverview
                key={auth.user.userId}
                userId={auth.user.userId}
                accounts={accounts.data.items}
                history={history}
                limits={limits}
              />
            ))}
          {view === "detail" && !detail.isError && detail.data && (
            <AccountDetail account={detail.data} />
          )}
        </main>
      </div>
      <nav className="workspace-mobile-nav" aria-label="Điều hướng nhanh">
        <Link
          aria-label="Trang chủ — điều hướng nhanh"
          to="/customer"
          aria-current={view === "accounts" ? "page" : undefined}
        >
          <Icon name="home" />
          Trang chủ
        </Link>
        <Link
          aria-label="Chuyển tiền — điều hướng nhanh"
          to="/customer/transfers/new"
          aria-current={
            view === "recipient" || view === "recovery" ? "page" : undefined
          }
        >
          <Icon name="transfer" />
          Chuyển tiền
        </Link>
        <Link
          aria-label="Lịch sử — điều hướng nhanh"
          to="/customer/history"
          aria-current={
            view === "history" || view === "transaction" ? "page" : undefined
          }
        >
          <Icon name="history" />
          Lịch sử
        </Link>
        <Link
          aria-label="Hồ sơ — điều hướng nhanh"
          to="/customer/profile"
          aria-current={view === "profile" ? "page" : undefined}
        >
          <Icon name="profile" />
          Hồ sơ
        </Link>
      </nav>
    </div>
  );
}
