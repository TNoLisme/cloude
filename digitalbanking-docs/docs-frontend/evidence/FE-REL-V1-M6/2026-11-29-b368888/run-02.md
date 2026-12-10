# Phiếu chạy FE-REL-V1-M6 / run-02 — Audit Export v1

## 1. Định danh và đầu vào

Ngày 29/11/2026, Asia/Bangkok. Nhánh `codex/fe-be-v1-integration` nền `b368888`, working tree có các thay đổi M4/M5 và M6 run-01. OpenAPI 1.2.0 SHA-256 `F747E45873C3C48DD4DEC933E92E2CC3F2981B50DA25E4D4E86E66BA8EE686D9`. Runtime QA trên loopback và Vite 5176.

Đã đối chiếu README, tracker M6/GAP-12, roadmap, vòng đời và template FE, Audit Export run-01, FE-07/STAFF-AUDIT, standards API/security/testing, common 07 §8.6.3 và OI-API-11, Security §5.1 và OpenAPI v1 `exportAudit`.

## 2. Kiểm tra sẵn sàng

Người phụ trách FE chốt qua chat 29/11/2026 “Chốt GAP-12 theo đề xuất, triển khai Audit Export cho M6”. Theo đó nối tải trực tiếp v1 CSV/JSONL cho Auditor, mặc định CSV, theo filter hiện hành, giới hạn mặc định/tối đa 10.000 dòng, xử lý 413 và giữ thẩm quyền BE. Run-01 đã xác minh cả hai file, C2/SHA-256, giới hạn và quyền trên backend QA. Thay đổi quyết định liên phòng ban ngoài phạm vi cần Audit/BE xác nhận theo nguồn common.

## 3. Thay đổi và kịch bản

`V1StaffWorkspace` mở `AuditExportAction` trong danh sách audit cho `canExportAudit`. Hộp xác nhận hiển thị reference đã áp dụng, mặc định CSV và 10.000 dòng. Người dùng có thể chọn JSONL và số nguyên 1–10.000. Nhánh nhị phân của shared API client tái sử dụng cookie, timeout, cancellation, tương quan và lỗi Problem. FE xác thực MIME và tên attachment ASCII đúng phần mở rộng, giữ Blob ngoài query/storage và thu hồi object URL sau khi giao cho trình duyệt. Lỗi 403 khóa xuất trên màn hiện hành. Lỗi 413 giữ bộ lọc. Lỗi 429 có `Retry-After` khóa xác nhận tới mốc được phép. Dừng chờ, rời màn hoặc mất phiên hủy tải phía FE.

## 4. Đối chiếu hoàn thành

| Ca | Kết quả |
|---|---|
| QA HTTP từ run-01 | Đã xác nhận CSV/JSONL 200 và hash khớp, 400 với maxRows sai, 413 vượt giới hạn, Admin 403. |
| Rerun QA `node scripts/qa-m6-audit-export.mjs TXN538482496MK35UJPYC5V` | CSV/JSONL 200, hash C2 và 413 tiếp tục đạt. Script exit 1 vì yêu cầu 400 cuối nhận 429 do đã dùng hạn mức QA trong cửa sổ hiện hành. Lượt này chưa kiểm lại Admin 403. |
| Vitest chọn lọc Audit Export / Staff / shared client | 41/41 pass trên 3 file. Kiểm bytes, filter và không phân trang, metadata không hợp lệ, abort do đổi phiên, 403/413/429, bấm lặp và giao đúng tên file cho browser rồi thu hồi object URL. Lần đầu đã phát hiện cách test cleanup reset mock `matchMedia` dùng chung. Giới hạn cleanup theo từng spy trước khi chạy lại. |
| Browser Chrome QA | Đọc đúng cửa sổ `127.0.0.1:5176/login`. Browser connector không khả dụng. Click trả `coordinate input geometry is unavailable`, setValue thất bại, screenshot trả vùng cửa sổ khác. Dừng thao tác. Chưa có bằng chứng file tải qua trình duyệt. Hướng dẫn QA thủ công tại local guide. |
| GET trang QA | `/staff/audit` trả HTTP 200 và app shell qua Vite 5176. Đây là kiểm tra khả dụng, chưa chứng minh đăng nhập hoặc tải file qua UI. |
| Kiểm tra tĩnh và build | Node 22.14.0: `tsc -b`, ESLint `--max-warnings=0`, OpenAPI generation check v1/v2, Prettier và Vite build đều đạt. Build có cảnh báo annotation Zod và kích thước chunk. |
| Hồi quy FE đầy đủ | `vitest run --no-file-parallelism` đạt 252/252 test, 43 file, 467,07 giây, exit 0. Hai thông báo MSW là ca kiểm request thiếu handler bị chặn. |

## 5. Tài liệu và review

Phương án UI và tích hợp đã được người phụ trách FE chốt. Review PR và xác nhận mốc merge còn mở.

## 6. Kết quả lần chạy

Đã nối Audit Export lên UI v1 trên working tree tích hợp. Kiểm thử FE và QA HTTP được ghi theo mức chứng minh ở mục 4. FE-07-01 còn chờ bằng chứng tải file trên browser thật, review và xác nhận mốc merge. Các lát hạn mức/vai trò và fraud tiếp tục theo tracker M6.
