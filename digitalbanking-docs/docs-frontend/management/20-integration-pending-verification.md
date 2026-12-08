# Kiểm chứng còn mở khi bàn giao nhánh tích hợp

Ngày 29/11/2026, người phụ trách FE yêu cầu ghi lại các phần chưa được kiểm chứng và push nhánh `codex/fe-be-v1-integration`, mỗi task một commit. Mốc này bàn giao code để review và chạy QA. Trạng thái nghiệm thu vẫn theo từng phiếu.

| Task | Bằng chứng hiện có | Kiểm chứng còn mở |
|---|---|---|
| M4 · Staff read v1 | QA HTTP role/scope đạt subset. Chrome M7 xác nhận thêm Auditor OTP, direct URL approvals bị chặn và đổi phiên sau logout sang role khác. | Approval detail có dữ liệu, account exact-ID của Auditor trên Chrome và ca cache đa tab/thu hồi quyền. [M4 run-03](../evidence/FE-REL-V1-M4/2026-11-27-b368888/run-03.md) |
| GAP-02 · Xác minh người nhận | Backend/FE có adapter và QA HTTP. QA transfer trước đây có resolve 200. | Bổ sung bằng chứng browser cho lỗi 422/429, thay số tài khoản sau xác minh và tra cứu qua nhiều instance theo scope QA. BE/Security review ngoại lệ tên đầy đủ. [GAP-02 run-02](../evidence/FE-REL-V1-M5/2026-11-28-b368888/run-02.md) |
| GAP-09 · Khôi phục kết quả | Kiểm thử cờ cảnh báo, link tra cứu, đối chiếu và kết nối với POST trong M5. | FET-07 trên browser khi reload/logout/đa tab và khi kết quả chưa xác định. [GAP-09 run-03](../evidence/FE-REL-V1-M5/2026-11-28-b368888/run-03.md) |
| M5 · Chuyển tiền v1 | API/FE đạt các ca ghi trong phiếu. QA đối chiếu ledger của hai giao dịch. Worker recovery trước claim đã được kiểm chứng. | Hai ca INT06-03 vẫn fail timeout ở T2 sau claim. Thiếu bằng chứng browser OTP, bấm lặp và khôi phục sau tải lại. Nghiệm thu M5 đang tạm hoãn theo chỉ đạo FE. [M5 run-06](../evidence/FE-REL-V1-M5/2026-11-29-b368888/run-06.md) |
| M6 · Audit Export v1 | QA HTTP CSV/JSONL, audit hash, 403/413. Chrome đạt CSV, JSONL, hướng dẫn 413 và Admin chỉ đọc. | Review merge. [M6 run-04](../evidence/FE-REL-V1-M6/2026-11-29-c1092cc/run-04.md) |
| M6 · Fraud Review và maker–checker | HTTP/PostgreSQL ghi nhận cả bốn quyết định, tranh chấp khóa và audit/ledger. Chrome đạt bốn quyết định và đọc lại cờ terminal sau 409 từ cạnh tranh UI/API. | Review và ca hai phiên trình duyệt độc lập nếu đưa vào scope. Quyền/scope và luồng limit/role maker–checker theo tracker riêng. [M6 run-04](../evidence/FE-REL-V1-M6/2026-11-29-c1092cc/run-04.md) |
| M7 · Release | Full regression FE, QA HTTP/Chrome subset và responsive đã có kết quả. | FET còn thiếu theo phiếu, accessibility đầy đủ, Cloud/HTTPS, CI/review và xác nhận phạm vi merge. [M7 run-01](../evidence/FE-REL-V1-M7/2026-11-29-c1092cc/run-01.md) |

Review revision và xác nhận merge `main` là mốc riêng. Các lỗi, phần chưa chạy và mức chứng minh tiếp tục giữ trong evidence gốc.

### Passcode / full regression30/11/2026

Chạy `gradlew.bat check` trong lượt triển khai passcode:2446 tests,78 failures, lưu snapshot thật. Đã sửa và kiểm lại nhóm Identity/migration/MVC isolation bị ảnh hưởng:745 tests đạt, không coi là full repo đạt. 49 failures thuộc8 suites từ snapshot cũ chưa sửa/retest (Admin/Transfer/Notification/readiness/TransferBoundary), phân loại và đầu việc tại [regression open items](../evidence/FE-01-02-PASSCODE/2026-11-30-c1092cc/regression-open-items.md). Không thay nghiệm thu M7 hoặc quyền nghiệp vụ để làm xanh test. Passcode browser credential lifecycle cũng còn mở; nguồn thực hiện và handoff BE/Security theo [result](../evidence/FE-01-02-PASSCODE/2026-11-30-c1092cc/result.md).

## Lịch sử kiểm chứng trên nhánh audit-E2E

Các mục dưới đây ghi kết quả lịch sử của từng revision trên audit-E2E. Phạm vi FE của bản tích hợp lấy theo bản đã công bố trên nhánh frontend.

### GO-LIVE final — frozen application f06c50a

Gate kỹ thuật ngoài cloud/AI đạt trên frozen application f06c50a: backend2520/2520,line coverage90.35%/branch72.88%;frontend6gate286/286;16/16original journeys;FIDO/default/hold15checks,CCCD/Account9checks;axe15states0violations,native200%/keyboard/focus với bounds và stable CDP surfaces;slow Notification50SENT/0FAILED;recovery full+precommit,HTTPS/DR và20RPS600s+mixed/reconciliation đạt. All/prod FE audit0,127JAR libs0OSV advisory. Các Should hoãn chỉ theo DEC-GOLIVE-006; không giảm Must.

Kết quả hiện hành: [digitalbanking-docs/integration-e2e-audit/evidence/GO-LIVE/2026-12-05-163222/run.md](../../integration-e2e-audit/evidence/GO-LIVE/2026-12-05-163222/run.md). Đây là kết luận kỹ thuật Single-bank/Core Simulated/synthetic, không human sign-off, cloud/AI acceptance hoặc actual deployment. Các báo cáo NO-GO/Blocked cũ giữ nguyên theo revision và được thay bằng matrix/evidence mới trong phạm vi đã xử lý.
