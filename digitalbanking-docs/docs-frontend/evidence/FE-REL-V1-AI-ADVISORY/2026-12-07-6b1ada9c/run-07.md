# FE-REL-V1-AI-ADVISORY / run-07 — Bổ sung trace và xử lý finding

## 1. Định danh và đầu vào

Ngày 07/12/2026, Asia/Bangkok. HEAD `6b1ada9c5aa076f362df33dd015417579dd9f449`, working tree có nhiều thay đổi chưa commit từ nhiều phiên. Nguồn: AGENTS, DECISIONS mục DEC-AI-03/DEC-ADV-20261207-D, run-04/run-06, BE-AI-05, common design06/07, FE README/lifecycle/template. Đây là lượt đang thực hiện, không phải nghiệm thu.

## 2. GAP cần quyết định

DEC-AI-03 duyệt rule toàn khách 10 phút; common design07 nói R4 không tự suy ra C3, còn v2 hiện chỉ trả warning kèm case C1–C5. Đề xuất trong chat: thêm warning rule `UNUSUAL_TRANSFER_BURST`, `caseCode=null`, banner không câu hỏi; SystemOne chỉ bổ sung lời nhắc khi rule này đã WARNING và score đủ ngưỡng. Phải mở rộng ngữ nghĩa/contract/types/validators. Chờ user quyết định; không ngầm gán C3/C6.

## 3. Thay đổi đang thực hiện

Scenario trace ghi thêm aggregate pair/incoming và chuỗi policy version trong policy snapshot; không thay schema DB hoặc gửi thêm dữ liệu provider. Đã kiểm C2 bằng test mock port; chưa xác nhận đầy đủ C3–C5, thiếu dữ liệu, JSON persistence và staff UI. Admin explanation phân biệt trace COMBINED scenario theo feature version với baseline OR, và FE giải thích score cao không tạo case. Chưa kiểm PostgreSQL hoặc browser cho thay đổi này.

## 4. Kiểm chứng

| Hạng mục | Kết quả |
|---|---|
| Trace snapshot | `gradlew.bat test --tests '*TransferRiskAssessmentTest'`: BUILD SUCCESSFUL 31s, C2 mock port; chưa có PostgreSQL |
| Admin explanation | `gradlew.bat test --tests '*JdbcAdvisoryExplanationTest' --tests '*TransferRiskAssessmentTest' --tests '*SystemOneAdvisoryClientTest'`: BUILD SUCCESSFUL 37s; FE `pnpm exec vitest run src/features/staff/v1/AdvisoryAssessmentTracePanel.test.tsx`: 4/4 pass, jsdom. Lượt FE đầu lỗi 1/4 do assertion sai nội dung; sửa assertion và chạy lại. Không thay browser. |
| Backend regression cuối | `gradlew.bat test --tests '*JdbcAdvisoryExplanationTest' --tests '*TransferRiskAssessmentTest' --tests '*SystemOneAdvisoryClientTest' --tests '*TransferRiskAssessmentControllerTest' --console=plain` → BUILD SUCCESSFUL 1m24s. |
| FE staff trace cuối | `pnpm exec vitest run src/features/staff/v1/AdvisoryAssessmentTracePanel.test.tsx` → 1 file, 4/4 pass, 40.97s; component/jsdom, không browser. |
| Diff hygiene | `git diff --check` exit 0; cảnh báo LF→CRLF ở LocalQaSeed. Lưu ý Git không kiểm file untracked. |
| Browser scenarios-v2 | Chưa chạy trong lượt này |
| Hosted provider | Chưa chạy trong lượt này |
| Latency có đối chứng | Chưa chạy; không xem replay là phép đo tạo mới |
| QA build/deploy, DB/ledger/audit/OTP/RBAC | Chưa chạy trong lượt này |
| Mapping chuỗi đổi đích | Chờ user xác nhận phương án |


## 6. Tiếp tục scenarios-v3 — 07/12/2026

Người dùng duyệt cảnh báo riêng `UNUSUAL_TRANSFER_BURST`, không câu hỏi, giữ C1–C5; capability mới `scenarios-v3` tách khỏi `scenarios-v2`, không gán C3/C6. Đây là quyền triển khai QA, không thay phê duyệt production. OpenAPI draft tăng lên 1.8.0. Các mục chờ quyết định ở §2 và §4 là trạng thái lịch sử trước quyết định này.

- Lượt BE sau thay đổi v3 từng có 94 test, 2 fail và 1 skip: client local trả TIMEOUT ở ca SUCCESS; test controller mock overload cũ. Sau đó sửa mock sang overload có scenario context và chạy riêng hai test: BUILD SUCCESSFUL; timeout không tái hiện trong lượt riêng, chưa xác định nguyên nhân gốc.
- BE regression `TransferRiskAssessmentTest`, `TransferRiskAssessmentControllerTest`, `SystemOneAdvisoryClientTest`, `AdvisoryAssessmentTraceUnitTest`, `JdbcAdvisoryExplanationTest`: BUILD SUCCESSFUL 55s. Không suy diễn thành bằng chứng PostgreSQL hoặc runtime.
- FE lượt đầy đủ trước đó: 40 file pass, 7 fail; 280 test pass, 12 fail, 2 skip; build chưa chạy. Một lỗi kỳ vọng version đã sửa; các lỗi preview/timeout khác chưa phân loại hoặc chạy lại đầy đủ.
- FE targeted gồm panel, OpenAPI contracts, staff trace, customer read contract: 4 file, 38 test pass (jsdom/contract). Sau khi bổ sung test trực tiếp v2 từ chối burst và v3 chấp nhận, panel: 14/14 pass; `pnpm typecheck` exit 0. Node 24.14.1 ngoài khoảng engine dự án yêu cầu >=22.14.0 <23. Đây không phải browser thật.
- `git diff --check` exit 0, cảnh báo LF→CRLF tại `LocalQaSeed.java`; không bao phủ file untracked.
- PostgreSQL tests `AdvisoryAssessmentTracePostgreSqlIntegrationTest` + `JdbcTransactionHistoryPostgreSqlIntegrationTest` hoàn tất `BUILD SUCCESSFUL` sau 5m19s: XML lần lượt 5/5 và 14/14, 0 skipped. Không suy diễn thành QA runtime hoặc coverage mọi ca v3.
- Còn mở: kiểm ngưỡng burst và xử lý thiếu activity, regression chuỗi đổi đích xuyên lớp, privacy/context provider, PostgreSQL, full FE/build, build/deploy image mới và parity, API/provider synthetic, browser, ledger/OTP/audit/RBAC và latency có đối chứng. Không suy pass từ container healthy hoặc replay. Không stage/commit/push/merge, không thay credential/DB/volume hoặc hạ threshold.


Owner/BA/Risk/Security/Privacy, UI review, production rollout và merge đều chưa ký; không stage/commit/push/merge. Không tạo transfer hoặc thay DB/volume/credential trong lượt này.

