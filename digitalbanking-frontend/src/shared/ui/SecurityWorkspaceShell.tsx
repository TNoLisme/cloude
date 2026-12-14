import { BackLink } from "./BackAction";
import type { ReactNode } from "react";
import { Link } from "react-router-dom";
import { Brand } from "../../components/shared";
import { Icon } from "../../components/icons";
import type { AuthResponse } from "../auth/contracts";
import {
  canOpenCustomerDashboard,
  canReadStaffCustomerAccounts,
  canReadStaffCustomerProfile,
  canReadStaffTransactions,
} from "../auth/feature-policy";
import styles from "../../layouts/AppLayout.module.css";

export function SecurityWorkspaceShell({
  auth,
  back,
  children,
}: {
  auth: AuthResponse;
  back: string;
  children: ReactNode;
}) {
  const user = auth.user;
  const customer = canOpenCustomerDashboard(user);
  const links: [string, string][] = customer
    ? [
        ["/customer", "Trang chủ"],
        ["/customer/transfers/new", "Chuyển tiền"],
        ["/customer/history", "Lịch sử giao dịch"],
        ["/customer/limits", "Hạn mức"],
        ["/customer/profile", "Hồ sơ của tôi"],
      ]
    : [];
  if (!customer && user.userType === "STAFF") {
    if (canReadStaffCustomerProfile(user) || canReadStaffCustomerAccounts(user))
      links.push(["/staff/customers", "Khách hàng / tài khoản"]);
    if (canReadStaffCustomerAccounts(user))
      links.push(["/staff/accounts", "Tra cứu tài khoản"]);
    if (canReadStaffTransactions(user))
      links.push(["/staff/transactions", "Tra soát giao dịch"]);
    if (user.roles.some((role) => ["OPERATIONS", "ADMIN"].includes(role)))
      links.push(
        ["/staff/approvals", "Yêu cầu phê duyệt"],
        ["/staff/maker-checker", "Tạo và duyệt thay đổi"],
      );
    if (
      user.roles.some((role) =>
        ["OPERATIONS", "ADMIN", "AUDITOR"].includes(role),
      )
    )
      links.push(
        ["/staff/risk", "Cờ rủi ro"],
        ["/staff/audit", "Nhật ký kiểm toán"],
      );
  }
  return (
    <div className={`banking-shell ${styles.shell}`}>
      <a href="#security-main" className="skip-link">
        Bỏ qua điều hướng
      </a>
      <aside className={styles.sidebar}>
        <Brand compact />
        <nav aria-label="Điều hướng bảo mật">
          {links.map(([url, label]) => (
            <Link key={url} to={url}>
              {label}
            </Link>
          ))}
          <Link to="/security/devices" aria-current="page">
            <Icon name="shield" />
            Bảo mật
          </Link>
        </nav>
        <div className="workspace-footer">
          <strong>{user.displayName}</strong>
          {customer ? "Khách hàng cá nhân" : "Khu vực nhân viên"}
        </div>
      </aside>
      <div className={styles.workspace}>
        <header className={styles.topbar}>
          <span>{user.displayName}</span>
          {!customer && (
            <BackLink className="ant-btn ant-btn-default" to={back}>
              Về khu vực làm việc
            </BackLink>
          )}
        </header>
        {children}
      </div>
    </div>
  );
}
