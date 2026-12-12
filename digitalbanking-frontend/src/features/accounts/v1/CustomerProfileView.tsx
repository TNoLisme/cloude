import { Alert, Button, Spin } from "antd";
import {
  BankOutlined,
  MailOutlined,
  PhoneOutlined,
  UserOutlined,
} from "@ant-design/icons";
import { useQuery } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import type {
  createV1CustomerReadApi,
  V1CustomerProfile,
} from "./customer-read-api";
import styles from "./CustomerProfileView.module.css";

export function CustomerProfileView({
  profile,
  reader,
  userId,
}: {
  profile: V1CustomerProfile;
  reader: ReturnType<typeof createV1CustomerReadApi>;
  userId: string;
}) {
  const accounts = useQuery({
    queryKey: ["v1", userId, profile.customerId, "customer", "accounts"],
    queryFn: ({ signal }) => reader.accounts(signal),
    retry: false,
    staleTime: 0,
  });
  return (
    <div className={styles.grid}>
      <section className={styles.card} aria-labelledby="profile-personal-title">
        <header className={styles.identity}>
          <span className={styles.avatar} aria-hidden="true">
            <UserOutlined />
          </span>
          <div>
            <span className={styles.eyebrow}>Hồ sơ cá nhân</span>
            <h2 id="profile-personal-title">Thông tin của bạn</h2>
            <p>{profile.fullName}</p>
          </div>
        </header>
        <dl className={styles.details}>
          <div>
            <dt>
              <UserOutlined aria-hidden="true" /> Họ và tên
            </dt>
            <dd>{profile.fullName}</dd>
          </div>
          <div>
            <dt>
              <PhoneOutlined aria-hidden="true" /> Điện thoại
            </dt>
            <dd>
              {profile.phone === undefined
                ? (profile.phoneMasked ?? "Chưa cập nhật")
                : (profile.phone ?? "Chưa cập nhật")}
            </dd>
          </div>
          <div>
            <dt>
              <MailOutlined aria-hidden="true" /> Email
            </dt>
            <dd>{profile.emailMasked ?? "Chưa có thông tin"}</dd>
          </div>
        </dl>
      </section>
      <section
        className={styles.card}
        aria-labelledby="profile-accounts-title"
        aria-busy={accounts.isFetching}
      >
        <header className={styles.accountHeader}>
          <span className={styles.accountIcon} aria-hidden="true">
            <BankOutlined />
          </span>
          <div>
            <h2 id="profile-accounts-title">Tài khoản cá nhân</h2>
            <p>Các tài khoản thuộc sở hữu của bạn</p>
          </div>
        </header>
        {accounts.isPending && (
          <div role="status" className={styles.feedback}>
            <Spin /> Đang tải tài khoản
          </div>
        )}
        {accounts.isError && (
          <Alert
            type="error"
            showIcon
            role="alert"
            message="Không thể tải tài khoản cá nhân."
            action={
              <Button onClick={() => void accounts.refetch()}>Thử lại</Button>
            }
          />
        )}
        {!accounts.isError &&
          accounts.data &&
          (accounts.data.items.length ? (
            <ul className={styles.accounts}>
              {accounts.data.items.map((account) => (
                <li key={account.accountId}>
                  <Link to={`/customer/accounts/${account.accountId}`}>
                    <div>
                      <span>Số tài khoản</span>
                      <strong>
                        {account.accountNumber ?? account.accountNumberMasked}
                      </strong>
                    </div>
                    <span className={styles.currency}>{account.currency}</span>
                  </Link>
                </li>
              ))}
            </ul>
          ) : (
            <p className={styles.feedback}>Chưa có tài khoản.</p>
          ))}
      </section>
    </div>
  );
}
