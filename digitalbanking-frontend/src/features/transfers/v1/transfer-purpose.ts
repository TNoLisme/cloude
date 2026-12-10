import { z } from "zod";

export const purposeSchema = z.enum([
  "UNKNOWN",
  "FAMILY_SUPPORT",
  "RENT",
  "INVOICE",
  "DEPOSIT",
  "SALARY",
  "GIFT",
  "TRANSFER_OWN",
  "OTHER",
]);
export type TransferPurpose = z.infer<typeof purposeSchema>;
export const purposeLabels: Record<TransferPurpose, string> = {
  UNKNOWN: "Chưa xác định",
  FAMILY_SUPPORT: "Hỗ trợ gia đình",
  RENT: "Tiền thuê",
  INVOICE: "Thanh toán hóa đơn",
  DEPOSIT: "Đặt cọc",
  SALARY: "Tiền lương",
  GIFT: "Quà tặng",
  TRANSFER_OWN: "Chuyển giữa tài khoản của tôi",
  OTHER: "Khác",
};
