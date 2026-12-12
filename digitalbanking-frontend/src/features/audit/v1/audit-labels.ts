import { displayCode, entities } from "../../../shared/lib/staff-labels";
export const auditOutcomes = {
  SUCCESS: "Thành công",
  FAILURE: "Thất bại",
  REJECTED: "Bị từ chối",
};
export const auditActions = {
  AUTH_LOGIN_SUCCESS: "Đăng nhập thành công",
  AUTH_LOGIN_FAILED: "Đăng nhập thất bại",
  AUTH_DEVICE_REGISTERED: "Đăng ký thiết bị",
  AUTH_DEVICE_REVOKED: "Thu hồi thiết bị",
  AUTH_ACCOUNT_LOCKED: "Khóa tài khoản đăng nhập",
  AUTH_SESSION_LOGOUT: "Đăng xuất",
  AUTH_CHALLENGE_CREATED: "Tạo yêu cầu xác thực",
  AUTH_CHALLENGE_RESENT: "Gửi lại yêu cầu xác thực",
  AUTH_CHALLENGE_LOCKED: "Khóa yêu cầu xác thực",
  AUTH_STEP_UP_VERIFIED: "Xác thực bổ sung thành công",
  AUTH_STEP_UP_FAILED: "Xác thực bổ sung thất bại",
  TRANSFER_CREATED: "Khởi tạo lệnh chuyển tiền",
  TRANSFER_COMPLETED: "Chuyển tiền thành công",
  TRANSFER_FAILED: "Chuyển tiền thất bại",
  TRANSFER_RECONCILED: "Đối soát giao dịch chuyển tiền",
  SECURITY_IDEMPOTENCY_CONFLICT: "Xung đột mã chống gửi trùng",
  LIMIT_CHANGE_REQUESTED: "Đề xuất thay đổi hạn mức",
  LIMIT_CHANGE_APPROVED: "Duyệt thay đổi hạn mức",
  LIMIT_CHANGE_REJECTED: "Từ chối thay đổi hạn mức",
  LIMIT_DEFAULT_PROVISIONED: "Thiết lập hạn mức mặc định",
  ROLE_CHANGE_REQUESTED: "Đề xuất thay đổi quyền",
  ROLE_CHANGE_APPROVED: "Duyệt thay đổi quyền",
  ROLE_CHANGE_REJECTED: "Từ chối thay đổi quyền",
  ACCOUNT_STATUS_CHANGED: "Thay đổi trạng thái tài khoản",
  ACCOUNT_STATUS_REQUESTED: "Đề xuất thay đổi trạng thái tài khoản",
  ACCOUNT_STATUS_APPROVED: "Duyệt thay đổi trạng thái tài khoản",
  ACCOUNT_STATUS_REJECTED: "Từ chối thay đổi trạng thái tài khoản",
  CUSTOMER_STATUS_CHANGED: "Thay đổi trạng thái khách hàng",
  CUSTOMER_NATIONAL_ID_CHANGED: "Cập nhật số định danh khách hàng",
  FRAUD_FLAG_CREATED: "Gắn cờ rủi ro",
  FRAUD_FLAG_REVIEWED: "Thẩm định cờ rủi ro",
  FRAUD_ENGINE_ERROR: "Lỗi kiểm tra rủi ro",
  RETENTION_HOLD_REQUESTED: "Đề xuất giữ hoặc gỡ giữ dữ liệu",
  RETENTION_HOLD_APPROVED: "Duyệt đề xuất về giữ dữ liệu",
  RETENTION_HOLD_REJECTED: "Từ chối đề xuất về giữ dữ liệu",
  LEGAL_HOLD_PLACED: "Đặt lệnh giữ dữ liệu",
  LEGAL_HOLD_RELEASED: "Gỡ lệnh giữ dữ liệu",
  RETENTION_POLICY_CHANGED: "Thay đổi chính sách lưu trữ",
  RETENTION_ARCHIVED: "Lưu trữ dữ liệu",
  RETENTION_PURGED: "Xóa dữ liệu hết hạn",
  AUDIT_EXPORTED: "Xuất nhật ký kiểm toán",
  SECURITY_ACCESS_DENIED: "Từ chối truy cập",
};
export const auditFields: Record<string, string> = {
  reference: "Mã giao dịch",
  correlationId: "Mã truy vết",
  actorUserId: "Mã người thực hiện",
  actorType: "Loại chủ thể",
  action: "Hành động",
  entityType: "Loại đối tượng",
  entityId: "Mã đối tượng",
  outcome: "Kết quả",
  from: "Từ thời điểm (UTC)",
  to: "Trước thời điểm (UTC)",
};
export function auditValue(field: string, value: string) {
  switch (field) {
    case "action":
      return displayCode(auditActions, value);
    case "actorType":
    case "entityType":
      return displayCode(entities, value);
    case "outcome":
      return displayCode(auditOutcomes, value);
    default:
      return value;
  }
}
