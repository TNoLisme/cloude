import { AccountNumberField } from "../../../shared/ui/AccountNumberField";
import { ownerNumber } from "../../../shared/lib/owner-number";
import { Alert, Button, Descriptions, Select, Spin } from "antd";
import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { SafetyCertificateOutlined, SettingOutlined } from "@ant-design/icons";
import styles from "./LimitsView.module.css";
import { z } from "zod";
import { Heading, Panel, date } from "../../../components/shared";
import { ApiError, type ApiClient } from "../../../shared/api/client";
import { customerApi } from "../../accounts/v2/customer-api";
import { formatMoney, isMoney } from "../../../shared/lib/money";
import { isApiId } from "../../../shared/lib/id";
import type { createV1LimitsReadApi } from "../v1/limits-read-api";
import type { createV1CustomerReadApi } from "../../accounts/v1/customer-read-api";

const money = z.string().refine(isMoney);
const id = z.string().refine(isApiId);
const instant = z.iso.datetime({ offset: true });
const item = z.object({
  limitId: id,
  scope: z.enum(["CUSTOMER", "ACCOUNT"]),
  accountId: id.nullable().optional(),
  perTransactionLimit: money,
  dailyLimit: money,
  currency: z.literal("VND"),
  usedToday: money,
  remainingDaily: money,
  effectiveFrom: instant,
  effectiveTo: instant.nullable().optional(),
  version: z.number().int().min(1),
});
const responseSchema = z.object({
  customerId: id,
  currency: z.literal("VND"),
  usageDate: z.iso.date(),
  effectivePerTransactionLimit: money.nullable().optional(),
  effectiveRemainingDaily: money.nullable().optional(),
  items: z.array(item),
  asOf: instant,
});

export function LimitsView({
  client,
  userId,
  scenario,
  v1Limits,
  v1Customer,
}: {
  client: ApiClient;
  userId: string;
  scenario: string;
  v1Limits?: ReturnType<typeof createV1LimitsReadApi>;
  v1Customer?: ReturnType<typeof createV1CustomerReadApi>;
}) {
  const [showNumbers, setShowNumbers] = useState(false);
  const [accountId, setAccountId] = useState("");
  const accounts = useQuery({
    queryKey: [v1Limits ? "v1" : "v2", userId, "limit-accounts"],
    queryFn: ({ signal }) =>
      v1Customer
        ? v1Customer.accounts(signal)
        : customerApi.accounts(client, signal),
    retry: false,
  });
  const limits = useQuery({
    queryKey: [v1Limits ? "v1" : "v2", userId, "limits", accountId, scenario],
    queryFn: async ({ signal }) => {
      if (v1Limits) return v1Limits.get(accountId || undefined, signal);
      const query = new URLSearchParams();
      if (accountId) query.set("accountId", accountId);
      const response = await client.request("/limits", { query, signal });
      const parsed = responseSchema.safeParse(response.data);
      if (response.status !== 200 || !parsed.success)
        throw new ApiError("INVALID_RESPONSE", response);
      return parsed.data;
    },
    retry: false,
  });
  const missingAccount =
    v1Limits &&
    accountId &&
    limits.error instanceof ApiError &&
    limits.error.meta.status === 404 &&
    limits.error.code === "ACCOUNT_NOT_FOUND";
  const format = (value: string | null | undefined) =>
    value == null ? "Không có dữ liệu" : formatMoney(value);
  return (
    <section aria-label="Hạn mức của tôi">
      <Heading title="Hạn mức của tôi" sub="Hạn mức chuyển tiền của bạn." />
      <div className={styles.toolbar}>
        <label htmlFor="limit-account">Tài khoản</label>
        <div className={styles.accountPicker}>
          <AccountNumberField
            visible={showNumbers}
            onChange={setShowNumbers}
            canReveal={!!v1Customer && !!accounts.data?.items.length}
          >
            <Select
              key={String(showNumbers)}
              id="limit-account"
              aria-label="Lọc hạn mức theo tài khoản"
              value={accountId}
              style={{
                width: "100%",
                maxWidth: 340,
                display: "block",
                marginBottom: 20,
              }}
              onChange={setAccountId}
              loading={accounts.isPending}
              options={[
                { value: "", label: "Tất cả hạn mức" },
                ...(accounts.data?.items.map((a, index, items) => ({
                  value: a.accountId,
                  label: v1Customer
                    ? ownerNumber(
                        a,
                        showNumbers,
                        items.length > 1 ? index + 1 : undefined,
                      )
                    : a.accountNumberMasked,
                })) ?? []),
              ]}
            />
          </AccountNumberField>
        </div>
      </div>
      {accounts.isError && (
        <Alert
          type="warning"
          showIcon
          message="Không tải được danh sách tài khoản để lọc."
        />
      )}
      {limits.isPending && (
        <div role="status">
          <Spin /> Đang tải hạn mức
        </div>
      )}
      {limits.isError && (
        <Alert
          type="error"
          showIcon
          role="alert"
          message={
            missingAccount
              ? "Tài khoản đã chọn không còn khả dụng. Xem hạn mức chung hoặc chọn tài khoản khác."
              : "Không thể tải hạn mức. Vui lòng thử lại."
          }
          action={
            missingAccount ? (
              <Button onClick={() => setAccountId("")}>
                Xem hạn mức chung
              </Button>
            ) : (
              <Button onClick={() => void limits.refetch()}>Thử lại</Button>
            )
          }
        />
      )}
      {limits.data && (
        <div className={styles.columns}>
          <div className={styles.effective}>
            <Panel title="Hạn mức hiệu lực">
              <div className={styles.cardIntro}>
                <SafetyCertificateOutlined aria-hidden="true" />
                <span>Hạn mức đang áp dụng cho giao dịch của bạn</span>
              </div>
              <Descriptions
                column={1}
                colon={false}
                items={[
                  {
                    key: "per",
                    label: "Mỗi giao dịch",
                    children: format(limits.data.effectivePerTransactionLimit),
                  },
                  {
                    key: "remaining",
                    label: "Còn lại trong ngày",
                    children: format(limits.data.effectiveRemainingDaily),
                  },
                ]}
              />
            </Panel>
          </div>
          <div className={styles.configuration}>
            <Panel title="Cấu hình hạn mức">
              <div className={styles.cardIntro}>
                <SettingOutlined aria-hidden="true" />
                <span>Chi tiết theo phạm vi khách hàng và tài khoản</span>
              </div>
              {limits.data.items.length === 0 ? (
                <p>Chưa có cấu hình hạn mức.</p>
              ) : (
                limits.data.items.map((limit) => (
                  <article className={styles.configItem} key={limit.limitId}>
                    <h3>
                      {limit.scope === "CUSTOMER"
                        ? "Hạn mức khách hàng"
                        : "Hạn mức tài khoản"}
                    </h3>
                    <Descriptions
                      column={1}
                      colon={false}
                      items={[
                        ...(limit.accountId
                          ? [
                              {
                                key: "account",
                                label: "Mã tài khoản",
                                children: limit.accountId,
                              },
                            ]
                          : []),
                        {
                          key: "per",
                          label: "Mỗi giao dịch",
                          children: formatMoney(limit.perTransactionLimit),
                        },
                        {
                          key: "daily",
                          label: "Trong ngày",
                          children: formatMoney(limit.dailyLimit),
                        },
                        {
                          key: "used",
                          label: "Đã dùng hôm nay",
                          children: formatMoney(limit.usedToday),
                        },
                        {
                          key: "remaining",
                          label: "Còn lại trong ngày",
                          children: formatMoney(limit.remainingDaily),
                        },
                        {
                          key: "from",
                          label: "Hiệu lực từ",
                          children: date(limit.effectiveFrom),
                        },
                        ...(limit.effectiveTo
                          ? [
                              {
                                key: "to",
                                label: "Hiệu lực đến",
                                children: date(limit.effectiveTo),
                              },
                            ]
                          : []),
                      ]}
                    />
                  </article>
                ))
              )}
            </Panel>
          </div>
        </div>
      )}
    </section>
  );
}
