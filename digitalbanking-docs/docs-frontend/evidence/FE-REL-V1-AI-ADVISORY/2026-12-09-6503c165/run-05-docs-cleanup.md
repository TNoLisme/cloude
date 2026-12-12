# FE-REL-V1-AI-ADVISORY / run-05 — Làm gọn tài liệu và bàn giao acceptance

## 1. Định danh và đầu vào

| Trường | Giá trị |
|---|---|
| Ngày / người thực hiện | 09/12/2026 Asia/Bangkok / Codex |
| Task | Transfer Advisory v4 — docs-only cleanup |
| Revision | HEAD 6503c165 + working tree dirty; nhiều thay đổi source/index có sẵn trước lượt này |
| Contract | OpenAPI 1.9.0, scenarios-v4; không sửa YAML trong lượt này |
| Mức chứng minh | Đọc source/docs và kiểm tra liên kết; không chạy API/browser/hosted/test nghiệp vụ |
| Nguồn | AGENTS; FE README/tracker/roadmap/lifecycle/template; FE-03/FE-06/CUST-TRANSFER; docs-common API/design/modules/database; BE-AI-05 và run-01…04 v4 |
| Phạm vi | User yêu cầu sinh prompt thực hiện phần còn lại và clean báo cáo Markdown để chuẩn bị commit |

## 2. Kiểm tra sẵn sàng và quyết định

User trong chat 09/12/2026: “sinh promt để thực hiện … clean lại các cái báo cáo docs md để commit … bạn làm”. Thực hiện tài liệu và prompt; không suy thành duyệt merge, production hay owner sign-off. Các gate runtime/browser vẫn mở. Không xóa report, screenshot hoặc lịch sử test.

## 3. Thay đổi

- Viết lại BE-AI-05 thành mô tả hiện hành: decision matrix v4, sáu field customer, dữ liệu/recipient formulas, timeout, V39/V40, RBAC và bảng gate còn mở.
- Tạo verification index và BE-AI-06 làm prompt/kế hoạch cho agent tiếp theo. Tách trạng thái hiện hành khỏi các kết quả revision cũ.
- Đồng bộ notice trong fraud README, API/modules/database/design chung, FE feature/screens; đánh dấu semantics v2/v3 và worker binding là lịch sử, không thay thế báo cáo gốc.
- Tracker giữ các mốc cũ trong details lịch sử; đầu trang dẫn tới trạng thái chính và chỉ mục.
- Đính chính run-01: OptionalDouble rỗng không đủ chứng minh timeout/runtime fallback. Giữ nguyên FAILED 5.719s; dẫn tới diagnosis bổ sung.
- Chuyển link file:/// máy cá nhân sang link tương đối trong tracker và report v4 liên quan. Không đổi kết quả test lịch sử.

## 4. Đối chiếu

| Kiểm tra | Kết quả |
|---|---|
| git diff --check | PASS; Git chỉ cảnh báo LF/CRLF ở một số file có sẵn |
| Kiểm liên kết Markdown local trong docs thay đổi và file mới | PASS: 221 target, không có link hỏng. Parser hỗ trợ đường dẫn bao bằng dấu < >; hai cảnh báo lượt đầu là do parser, không phải link hỏng |
| Index | SHA-256 trước/sau cùng 5E5C5C3F2D1522D63FD8DE5914E4023DDCFE17B75991E853A4603AABEE524DB6; không git add/unstage/commit |
| Code/runtime checks | NOT RUN — lượt này chỉ sửa Markdown; không nhận kết quả từ report cũ thành kết quả mới |
| Runtime/DB/secret | Không deploy, không gọi provider, không đọc secret, không đổi DB/fixture |

Kiểm link cuối chạy bằng Python đọc Markdown, resolve target tương đối sau URL decode; git diff --check chạy lại đạt. Không xem việc docs sạch là AI acceptance đã đóng.

## 5. Review và bàn giao

Không có review PO/BA/Security mới hoặc xác nhận merge. [Prompt nghiệm thu](../../../../docs-backend/modules/fraud/archive/BE-AI-06-acceptance-handover.md) nêu rõ provider colors/failure wiring, combined rerun, browser, transfer/replay/ledger/audit và latency. Cần review rồi stage lại các bản docs mới trước commit; index cũ chưa chứa cleanup này.
