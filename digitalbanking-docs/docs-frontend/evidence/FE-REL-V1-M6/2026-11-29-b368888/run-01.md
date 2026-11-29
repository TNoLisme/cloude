# Phiếu chạy FE-REL-V1-M6 / run-01 — readiness và Audit Export

## 1. Định danh và đầu vào

29/11/2026, Asia/Bangkok. `codex/fe-be-v1-integration` nền `b368888`, working tree chứa M4/M5 đang làm. Local ref `origin/dev2@740ab5f`, `origin/main@65bd72f`. QA Docker `banking-qa-m5` dùng BE v1 trên loopback, request qua Vite 5176 với origin thật của FE. OpenAPI 1.2.0 SHA-256 `F747E45873C3C48DD4DEC933E92E2CC3F2981B50DA25E4D4E86E66BA8EE686D9`.

Chỉ đạo chat “ghi lại các phần chưa làm được vào tài liệu và chuyển sang merge m6”. Nguồn gồm README FE, roadmap/lifecycle/template, tracker và kế hoạch 09, FE-05/06/07/08, STAFF-AUDIT, standards API/security/testing, common 07 §§8.5–8.8 và OI-API-11, Security §5.1, OpenAPI v1, SEC filter và audit/fraud/admin controllers.

## 2. Kiểm tra sẵn sàng

Audit export có giao thức tải trực tiếp tại common §8.6.3 và runtime. OI-API-11 vẫn mở. Đã hỏi user chốt lát Audit Export theo runtime, Auditor, CSV/JSONL, cùng filter, tối đa 10.000 và xử lý 413. Kiểm tra API bằng dữ liệu tổng hợp trong khi chờ quyết định UI. Các lát khác theo management/19.

## 3. Thay đổi và kịch bản

Ghi phần M5 còn mở và thứ tự M6 trong management/19. Script `digitalbanking-backend/scripts/qa-m6-audit-export.mjs` kiểm QA audit export 200 đối với Auditor, 403 đối với Admin, 413 khi vượt maxRows và C2/hash của file. Script chỉ dùng loopback, đọc thông tin QA từ env ignored và kiểm file trong memory.

## 4. Đối chiếu hoàn thành

| Mục | Expected | Actual | Kết quả |
|---|---|---|---|
| FET-11 CSV/JSONL | Một response 200 tải file theo reference | Cả hai format đạt 200 qua Vite, MIME/Content-Disposition đúng và mỗi file có hai bản ghi | Pass QA HTTP |
| FET-11 audit/hash | Audit C2 có SHA-256 đúng với bytes nhận về | Hai file có bản ghi `AUDIT_EXPORTED` riêng theo correlation ID. Hash, format và rowCount trong audit detail khớp bytes tải | Pass QA HTTP |
| FET-11 giới hạn | Vượt `maxRows` trả 413, không cắt file. Giá trị sai schema trả 400 | `maxRows=1` với filter rộng trả 413 `EXPORT_TOO_LARGE`, `maxRows=10001` trả 400 `VALIDATION_ERROR` | Pass QA HTTP |
| FET-13 phân quyền | Auditor được, Admin bị từ chối | `qa-auditor` đạt. `qa-admin` nhận 403 | Pass QA HTTP |
| FET-09/12 · baseline BE | Tạo limit PENDING có audit, duyệt áp dụng một lần, step-up gán role và maker bị chặn tự duyệt | 4 test PostgreSQL chọn theo hành vi và 22 test architecture đều đạt | Pass BE chọn lọc |
| FE/browser export | UI duyệt, tải file, báo lỗi 413 và direct-role | Đang chờ quyết định GAP-12 và UI từ người phụ trách FE | Chưa tích hợp |

Lệnh thực tế từ `digitalbanking-backend`: Node 22.14.0 `scripts/qa-m6-audit-export.mjs TXN538482496MK35UJPYC5V`, exit 0. File thử chỉ tồn tại trong bộ nhớ tiến trình.

Gradle `test --tests '*LimitApprovalHttpPostgreSqlIntegrationTest.proposalCreatesPendingConfigurationWithAudit' --tests '*LimitApprovalHttpPostgreSqlIntegrationTest.approvalActivatesOnceAndIsIdempotent' --tests '*ApprovalStepUpPostgreSqlIntegrationTest.validStepUpApprovesOnceAndAppliesTheRole' --tests '*ApprovalStepUpPostgreSqlIntegrationTest.makerCanNeitherIssueNorUseAStepUpForOwnRequest' --no-daemon --max-workers=1` thành công trong 3m04s. XML xác nhận 26/26. Kết quả này chỉ bao phủ các tình huống BE đã chọn.

## 5. Tài liệu và review

Chưa có phê duyệt UI mới hoặc xác nhận merge cụ thể.

## 6. Kết quả lần chạy

Đã bắt đầu M6. Audit Export sẵn sàng về các ca QA HTTP nêu trên và đề xuất UI đã ghi tại STAFF-AUDIT. Còn quyết định `OI-API-11`, duyệt UI, wiring FE/browser và xác nhận mốc merge. Hạn mức/vai trò có thêm bằng chứng test BE để dùng ở lát tiếp theo.
