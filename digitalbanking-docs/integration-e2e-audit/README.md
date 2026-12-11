# Audit tích hợp FE–BE và kiểm thử E2E

> **Kho bằng chứng theo ngày/commit, không phải trạng thái runtime main.** Nội dung bên dưới và các runner/evidence giữ ngữ cảnh gốc. Từ12/12/2026 xem [current-state](../reconciliation/current-state.md), [test plan](../docs-common/09.%20Test%20plan.md) và [register](../reconciliation/document-register.md); không sửa evidence/output/hash để làm khớp code mới. Lượt docs không chạy lại toàn audit/browser/cloud.

| Thuộc tính | Giá trị |
|---|---|
| Phạm vi | Digital Banking MVP, Single-Bank, Core Simulated |
| Ngày lập kế hoạch | 29/11/2026 |
| Baseline tham chiếu | `codex/fe-be-v1-integration@c1092cc`, API `/api/v1`, OpenAPI `info.version: 1.2.0` |
| Trạng thái | Nhóm 00–08 đã chạy và có báo cáo |

Đợt audit trả lời hai câu hỏi cho từng luồng: **hệ thống có đủ nghiệp vụ và chức năng theo BRD/SRS không** và **người dùng có hoàn tất luồng qua FE → API thật → BE và thấy đúng kết quả không**. Với nghiệp vụ tiền, phân quyền, audit và các job nội bộ, kết luận còn dựa trên bằng chứng tại tầng có thẩm quyền.

## Bắt đầu

[Kế hoạch kiểm tra và xử lý trong một tuần, lập ngày 03/12/2026](<vu phuong/WEEK-PLAN.md>) dùng lại các nhóm và bằng chứng dưới đây. Hai quyết định chính sách mới được ghi tại `DECISIONS.md` (DEC-AUDIT-001/002); kết quả runtime cũ được giữ nguyên theo revision.

1. Giao một nhóm nghiệp vụ trong bảng bên dưới. [Danh sách task](TASKS.md) là checklist cho agent trong nhóm.
2. Agent đọc [hướng dẫn chạy](RUNBOOK.md), đối chiếu [ma trận yêu cầu](TRACEABILITY.md) và chạy các ca đủ điều kiện của cả nhóm.
3. Agent nộp một báo cáo chung kèm ảnh, bằng chứng API/BE và trạng thái từng task tại [thư mục bằng chứng](evidence/README.md).

Có thể giao nhóm theo mẫu sau.

> Chạy nhóm 01 Đăng nhập và phiên theo thư mục `digitalbanking-docs/integration-e2e-audit`. Ghim bản FE/BE, dùng browser với BE QA thật và lưu một báo cáo chung kèm ảnh và các ca Fail/Blocked.

[Kết quả nhóm 00](evidence/group-00/2026-11-29-2202-c1092cc/run.md) · [Kết quả nhóm 01](evidence/group-01/2026-11-29-2227-c1092cc/run.md) · [Kết quả nhóm 02](evidence/group-02/2026-11-29-2249-c1092cc/run.md) · [Kết quả nhóm 03](evidence/group-03/2026-11-29-2310-c1092cc/run.md) · [Kết quả nhóm 04](evidence/group-04/2026-11-29-2326-c1092cc/run.md) · [Kết quả nhóm 05](evidence/group-05/2026-11-29-2338-c1092cc/run.md) · [Kết quả nhóm 06](evidence/group-06/2026-11-30-1022-c1092cc/run.md)

[Bộ task triển khai VP-01–VP-25](<vu phuong/README.md>) nằm trong folder người điều hành đã chuyển; các ca E2E và evidence dưới đây tiếp tục giữ ID hiện có.

## Nhóm nghiệp vụ

[Kết quả nhóm 07 · Audit dữ liệu](evidence/group-07/2026-11-30-1036-c1092cc/run.md) · [Kết quả nhóm 08 · OTP và thông báo](evidence/group-08/2026-11-30-1055-c1092cc/run.md)

| Nhóm | Luồng chính |
|---|---|
| [Đăng nhập và phiên](groups/01-auth-session.md) | Password, OTP, khóa tạm, hết hạn phiên, logout, thiết bị tin cậy |
| [Khách hàng, tài khoản và lịch sử](groups/02-customer-accounts-history.md) | Hồ sơ, tài khoản/số dư, lịch sử/tra chi tiết, hạn mức còn lại |
| [Chuyển tiền và khôi phục](groups/03-transfers-recovery.md) | Xác minh người nhận, chuyển nội bộ, step-up, chống trùng, lỗi và đối soát |
| [Tra cứu vận hành](groups/04-staff-reads.md) | Tra cứu khách hàng/tài khoản theo định danh, giao dịch và yêu cầu phê duyệt theo quyền |
| [Hạn mức, vai trò và phê duyệt](groups/05-maker-checker.md) | Maker tạo đề xuất, checker duyệt/từ chối, áp dụng và kiểm tra hậu điều kiện |
| [Cờ gian lận](groups/06-fraud.md) | Phát sinh cờ, theo dõi và quyết định xử lý |
| [Nhật ký kiểm toán và dữ liệu](groups/07-audit-data.md) | Tra cứu theo correlation, tải CSV/JSONL, kiểm toàn vẹn và lưu giữ |
| [Thông báo](groups/08-notifications.md) | OTP qua mailbox QA, thông báo kết quả và xử lý lỗi giao kênh |

[Nhóm môi trường, phạm vi và hồi quy](groups/00-readiness-release.md) chuẩn bị QA, rà chức năng chờ quyết định, chạy các kiểm tra xuyên suốt và tổng hợp kết quả.

## Căn cứ và phạm vi

- **BRD và SRS xác định danh mục phải audit.** Lấy đầy đủ `BR/BP/FR/UC/AC/NFR` liên quan trước khi nhìn vào danh sách màn hoặc endpoint hiện có. Dùng thiết kế đã chốt để xác định luồng, quyền, trạng thái và bất biến cần kiểm tra. Chức năng đã có trong yêu cầu nhưng thiếu ở FE/BE phải xuất hiện trong kết quả audit.
- [BRD](<../docs-common/02. BRD.md>) §5–6 mô tả quy trình và quy tắc nghiệp vụ. [SRS](<../docs-common/03. SRS.md>) §2, §4–5, §10 là nguồn FR, vai trò, use case và tiêu chí nghiệm thu. Dùng [Test plan chung](<../docs-common/09. Test plan.md>) cho bất biến, dữ liệu và D1–D5.
- [API contracts](<../docs-common/07. API contracts.md>) giải thích ngữ nghĩa, [OpenAPI v1](../openapi/digital-banking-v1.yaml) khai báo operation/schema, [Security](<../docs-common/design/04. security.md>) và [Modules contract](<../docs-common/design/05. Modules contract.md>) quy định quyền, dữ liệu và ranh giới giao tiếp nội bộ.
- [README FE](../docs-frontend/README.md), [tracker](../docs-frontend/management/03-work-tracker.md), [kiểm chứng còn mở](../docs-frontend/management/20-integration-pending-verification.md), [chỉ mục BE](../docs-backend/README.md) và [DECISIONS](../../DECISIONS.md) giúp đối chiếu hiện trạng, quyết định và bằng chứng cũ. Khi nguồn mâu thuẫn, ghi cả hai và người cần chốt. Chỉ điều chỉnh kỳ vọng BRD/SRS khi có quyết định có thẩm quyền cho đúng phạm vi.
- Kiểm các yêu cầu MVP theo mức ưu tiên hiện hành. Đưa phần mở theo `GAP-*` vào báo cáo với nguồn và người cần chốt. Các tính năng ngoài MVP hoặc đã hoãn có căn cứ cũng được ghi riêng, ví dụ chuyển liên ngân hàng và reversal theo BRD §4.14. Trạng thái của audit và quyết định phát hành theo các mốc riêng.

## Kết quả triển khai VP-02 ngày03/12/2026

Gate BE đã phục hồi **2.439/2.439 Pass**,0 Fail/Error/Skip; FE check252/252 Pass.
[Kết quả trong folder được giao](<vu phuong/VP-02-RESULT.md>) giữ cả các lượt Fail trước đó và giới hạn điều tra Admin.
Đây là kết quả task VP-02, không thay trạng thái nghiệm thu các nhóm E2E/VP còn lại.


## GO-LIVE final — frozen application f06c50a

Gate kỹ thuật ngoài cloud/AI đạt trên frozen application f06c50a: backend2520/2520,line coverage90.35%/branch72.88%;frontend6gate286/286;16/16original journeys;FIDO/default/hold15checks,CCCD/Account9checks;axe15states0violations,native200%/keyboard/focus với bounds và stable CDP surfaces;slow Notification50SENT/0FAILED;recovery full+precommit,HTTPS/DR và20RPS600s+mixed/reconciliation đạt. All/prod FE audit0,127JAR libs0OSV advisory. Các Should hoãn chỉ theo DEC-GOLIVE-006; không giảm Must.

Kết quả hiện hành: [digitalbanking-docs/integration-e2e-audit/evidence/GO-LIVE/2026-12-05-163222/run.md](evidence/GO-LIVE/2026-12-05-163222/run.md). Đây là kết luận kỹ thuật Single-bank/Core Simulated/synthetic, không human sign-off, cloud/AI acceptance hoặc actual deployment. Các báo cáo NO-GO/Blocked cũ giữ nguyên theo revision và được thay bằng matrix/evidence mới trong phạm vi đã xử lý.
