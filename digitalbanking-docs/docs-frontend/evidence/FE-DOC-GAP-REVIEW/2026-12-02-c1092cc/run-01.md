# Phiếu đọc nhánh audit-E2E / run-01

## 1. Định danh và đầu vào

| Trường | Giá trị |
|---|---|
| Ngày / người thực hiện | 02/12/2026, Asia/Bangkok / Codex |
| Task | FE-DOC-GAP-REVIEW — đối chiếu bổ sung audit-E2E |
| FE SHA / working tree | codex/fe-be-v1-integration@c1092cc9a42cec2896980ddcb3c55aacc10a8280; dirty, 143 dòng porcelain trước khi thêm phiếu; có thay đổi tracked/untracked FE/BE/common từ trước |
| Nhánh đọc | origin/audit-E2E@bdee2c9d2a06868bf8ed817a38d4382f283d3a70, commit ngày 30/11/2026; đã fetch origin audit-E2E |
| BE / contract audit | Báo cáo ghim source c1092cc, OpenAPI 1.2.0, PostgreSQL V1–V26; không phải bản passcode local 1.3.0/V27–28 |
| Mức chứng minh lượt này | Đọc Git/source và evidence đã lưu; không chạy lại API/browser/tests |
| Nguồn đã đọc | AGENTS.md, README FE, lifecycle/template/roadmap đã đọc trong chat; tracker; README/TASKS và run.md của nhóm 00–08 trên audit-E2E; diff DECISIONS/tracker; source AuthScreens, session, M5TransferPage và V1StaffWorkspace local |
| Phạm vi người dùng yêu cầu | Chat 02/12/2026: “đọc trên nhánh audit-e2e xem có thay đổi gì” |

## 2. Kiểm tra sẵn sàng

Đọc bằng git show/diff, không checkout/merge để giữ working tree đang có. Lần fetch đầu bị từ chối ghi .git/FETCH_HEAD; chạy lại qua approval và fetch thành công. Không coi quyết định trong nhánh là chỉ đạo triển khai mới ở chat này. Các xung đột policy/default/permission tiếp tục chờ owner, không sửa contract phụ thuộc.

## 3. Thay đổi và kết quả đối chiếu

- audit-E2E thêm đúng một commit bdee2c9 trên HEAD c1092cc. Diff hai tree: 277 files changed, 74069 insertions; chỉ thêm bộ integration-e2e-audit, 5 dòng DECISIONS và 20 dòng tracker. Diff giới hạn frontend/backend/docs-common/openapi không có file. Không có bản sửa source hoặc public contract trong commit audit.
- Nhóm 03: checklist 13 Pass, 2 Fail; đã có Chrome OTP, double-submit, lost response/retry cùng intent, reload/tab mới/đổi phiên; hai vector INT06-03 funded 10/20 đạt trong lượt audit. Hai Fail cùng lỗi receipt thiếu timestamp và masked source/destination. Đây là evidence bổ sung cho M5, không tự đóng nghiệm thu, không chứng minh full regression hiện tại.
- Nhóm 00/01/08: stale-tab logout trả 403, session BE còn 200; resend 429 khóa cả verify OTP. Nhóm 00 còn gate regression đỏ, metadata runtime OpenAPI v0/operationId lệch YAML, D5 và HTTPS/DR chưa đủ bằng chứng.
- Nhóm 02: 7 Pass/1 Fail; khách chưa có cấu hình không thấy default theo chuẩn audit. DECISIONS trên nhánh ghi nguyên ý chốt ngày 29/11: “Dùng mức 5 triệu/giao dịch và 20 triệu/ngày theo BRD”. API hiện trả rỗng/null, OI-API-05 vẫn chờ BA/BE đồng bộ. Không đồng nhất default customer với trần chính sách maker.
- Nhóm 04: 2 Pass/3 Fail; thiếu staff transaction lookup, entry account detail, checker/decidedAt/appliedAt trong approval detail. Có thêm Chrome account-only Auditor, approval detail thật và đổi actor/direct URL. Quyền profile Auditor còn mâu thuẫn SRS/handoff.
- Nhóm 05: 2 Pass/4 Fail; thiếu luồng FE tạo/duyệt limit và role/privilege. API QA đạt các vector chính; policy ceiling production và target user source còn chờ chốt.
- Nhóm 06: 3 Pass/3 Fail trên baseline; thiếu Fraud Review FE, C3 cho fraud 403; ngưỡng large-value BRD/SRS 50 triệu khác runtime/design 10 triệu. Local dirty đã thêm FraudReviewAction và wiring, vì vậy không gán thiếu UI baseline cho bản local mới mà chưa tái kiểm.
- Nhóm 07: 4 Pass/5 Fail; thiếu filter audit correlation/time/actor/action và metadata detail; export CSV/JSONL/hash đạt trong v1. BE thiếu audit bền cho login/lockout và nhiều tuyến 403; retention/archive/legal hold chưa có runtime đầy đủ.
- Nhóm 08: 1 Pass/2 Fail; OTP resend FE và log mỗi lần SMS delivery lỗi. Retry outbox giữ nguyên tiền/ledger trong mẫu audit.
- Passcode/FIDO bị ghi thiếu trong baseline audit. Local sau audit đã triển khai passcode 1.3.0 theo task riêng; evidence audit không kiểm lifecycle mới này.

## 4. Lệnh và mức kiểm chứng

| Kiểm tra | Lệnh / kết quả |
|---|---|
| Cập nhật ref | git fetch origin audit-E2E — thành công ở lần được phép |
| Commit mới | git log --oneline HEAD..origin/audit-E2E — chỉ bdee2c9 Audit E2E |
| Quy mô diff | git diff --shortstat HEAD origin/audit-E2E — 277 files, 74069 insertions |
| Source/contract | git diff --name-only HEAD origin/audit-E2E -- digitalbanking-frontend digitalbanking-backend digitalbanking-docs/docs-common digitalbanking-docs/openapi — rỗng |
| Báo cáo | git show origin/audit-E2E:digitalbanking-docs/integration-e2e-audit/... — đọc README, TASKS và run.md nhóm 00–08 |
| Tests/API/browser lượt này | Chưa chạy — yêu cầu đọc nhánh; số Pass/Fail là nội dung báo cáo cũ |

## 5. Tài liệu và review

Chỉ bổ sung phiếu và ghi chú tracker của lượt đọc. Không thay source, feature/design/contract hoặc DECISIONS vì chưa có quyết định nghiệp vụ mới. Không copy toàn bộ evidence từ nhánh hoặc gán kết quả audit cho local dirty. Review, UI acceptance, owner policy và mốc merge giữ mở.

## 6. Kết quả lần chạy

Đã đọc nhánh mới nhất và cập nhật kết luận so với lượt đọc trước: M5 đã có thêm browser/stress evidence; còn thiếu chức năng và các lỗi cụ thể được audit ghi nhận. Cần đối chiếu lại từng defect với revision local sau passcode/Fraud Review trước khi sửa hoặc đóng. Không push/merge hoặc chạy QA trong lượt này.
