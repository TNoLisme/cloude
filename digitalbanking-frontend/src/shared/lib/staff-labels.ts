export const roleNames = {
  ADMIN: "Quản trị viên",
  OPERATIONS: "Vận hành",
  AUDITOR: "Kiểm toán viên",
  CUSTOMER: "Khách hàng",
  CHECKER: "Người duyệt",
  PRE_AUTH: "Trước khi xác thực",
  STAFF: "Nhân viên",
  SYSTEM: "Hệ thống",
};
export const requestNames = {
  LIMIT_CHANGE: "Thay đổi hạn mức",
  ROLE_CHANGE: "Thay đổi vai trò và đặc quyền",
  RETENTION_HOLD: "Giữ dữ liệu theo yêu cầu pháp lý",
  ACCOUNT_STATUS_CHANGE: "Thay đổi trạng thái tài khoản",
};
export const approvalStatuses = {
  PENDING: "Chờ duyệt",
  APPROVED: "Đã duyệt",
  APPLIED: "Đã áp dụng",
  REJECTED: "Đã từ chối",
  CANCELLED: "Đã hủy",
};
export const roleActions = {
  ASSIGN_ROLE: "Gán vai trò",
  REVOKE_ROLE: "Thu hồi vai trò",
  GRANT_PRIVILEGE: "Cấp quyền phê duyệt",
  REVOKE_PRIVILEGE: "Thu hồi quyền phê duyệt",
};
export const entities = {
  APP_USER: "Người dùng",
  CUSTOMER: "Khách hàng",
  ACCOUNT: "Tài khoản",
  DATA_SCOPE: "Phạm vi dữ liệu",
  TRANSFER: "Giao dịch chuyển tiền",
  AUTH_CHALLENGE: "Yêu cầu xác thực",
  SESSION: "Phiên đăng nhập",
  AUTH_SESSION: "Phiên đăng nhập",
  TRUSTED_DEVICE: "Thiết bị tin cậy",
  APPROVAL_REQUEST: "Yêu cầu phê duyệt",
  FRAUD_FLAG: "Cờ rủi ro",
  AUDIT_LOG: "Nhật ký kiểm toán",
  AUDIT_EXPORT: "Tệp nhật ký",
  LEGAL_HOLD: "Lệnh giữ dữ liệu",
  LIMIT: "Hạn mức",
  TRANSACTION: "Giao dịch",
  USER: "Người dùng",
  SYSTEM: "Hệ thống",
};
export const accountStates = {
  ACTIVE: "Đang hoạt động",
  LOCKED: "Đã khóa",
  CLOSED: "Đã đóng",
};
export const reasons = {
  CUSTOMER_REQUEST: "Theo yêu cầu khách hàng",
  SECURITY_REVIEW: "Rà soát bảo mật",
  OPERATIONS: "Yêu cầu vận hành",
  INVESTIGATION: "Điều tra",
  DISPUTE: "Tranh chấp",
  LEGAL_REQUEST: "Yêu cầu pháp lý",
};
export const flagSeverities = {
  LOW: "Thấp",
  MEDIUM: "Trung bình",
  HIGH: "Cao",
  CRITICAL: "Nghiêm trọng",
};
export const flagStates = {
  OPEN: "Chờ thẩm định",
  UNDER_REVIEW: "Đang thẩm định",
  ALLOWED: "Đã cho phép",
  BLOCKED: "Đã đánh dấu chặn",
  CLOSED: "Đã đóng",
};
export const flagDecisions = {
  ALLOW: "Cho phép",
  BLOCK: "Chặn cờ",
  ESCALATE: "Chuyển thẩm định",
  CLOSE: "Đóng cờ",
};
export const ruleTypes = {
  LARGE_VALUE: "Chuyển tiền giá trị lớn",
  HIGH_FREQUENCY: "Chuyển tiền với tần suất cao",
  UNUSUAL_PATTERN: "Giao dịch có dấu hiệu bất thường",
};
export function displayCode(names: Record<string, string>, code: string) {
  return Object.hasOwn(names, code) ? names[code] : code;
}
