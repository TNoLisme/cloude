# GAP-09 — FE dùng recovery/GET hiện có của BE

> **Hồ sơ lịch sử — không dùng làm trạng thái main hiện hành.** Giữ quyết định, kế hoạch, blocker và kết quả theo ngày/commit của lần gốc; các phần đã được code mới thay thế không còn là yêu cầu/chờ triển khai hiện tại. Từ12/12/2026 đọc [bản hiện hành](README.md) và [danh mục đối chiếu](../../../reconciliation/document-register.md).

Ngày 28/11/2026; người dùng ủy quyền chốt FE theo BE, DEC-INT-023. Không ghi owner BE trực tiếp ký.

## BE không phải sửa trong lát này

Giữ GET /transfers/{reference}, GET /transactions và GET /transactions/{reference}, ownership/permission server, terminal replay 201/422, 409 in-progress, TTL/purge và recovery BE-INT-10. Không thêm API theo key, không gửi lại sau reload bằng key mới, không thay 202 support hoặc worker schedule.

## FE đã chọn và triển khai

- Guard trước callback gửi future GAP-08: localStorage chỉ cờ 1 không dữ liệu, không TTL, không clear khi logout. Web Locks + storage fail closed, không thay server idempotency.
- Reference live attempt giữ trong memory; GET terminal đúng binding mới tự gỡ flag. Sau reload chỉ còn cảnh báo, không biết lại key/reference/payload.
- UI /customer/transfers/recovery tra reference thủ công hoặc mở lịch sử. PENDING/404/network và lịch sử rỗng không là bằng chứng failed/nonexistent.
- Không tự ghép history theo amount/time. Kết thúc manual chỉ sau user khai báo đã xác định đúng outcome bằng lịch sử/tra soát; không phát minh endpoint Ops hoặc claim BE xác nhận checkbox.
- Đổi phiên xóa reference/result memory, giữ flag chung không PII. Không thêm scope staff/customer hoặc trạng thái nghiệp vụ.

## Điểm tích hợp còn bắt buộc ở GAP-08

POST/step-up/replay chưa mở: callback mutation phải đi qua runSubmission, observeReference chỉ nhận response đúng attempt; confirmKnownOutcome chỉ nhận schema đã validate. Timeout không tự xóa guard. E2E phải chứng minh guard trước network, same key/body, reload, logout/tab, PENDING→terminal và không ghi tiền hai lần; test guard/GET không thay invariant BE.

Quyết định chi tiết [[digitalbanking-docs/docs-frontend/management/17-gap09-fe-recovery-decision.md]], evidence [[digitalbanking-docs/docs-frontend/evidence/FE-REL-V1-M5/2026-11-28-b368888/run-03.md]].
