# Phiếu chạy M5 / run-06 — kiểm chứng timeout và hoàn thiện form

## 1. Định danh và đầu vào

Ngày 29/11/2026, Asia/Bangkok. Nhánh `codex/fe-be-v1-integration`, nền `b368888`, working tree có M4/M5 và GAP-02/09 chưa commit. API v1 theo OpenAPI 1.2.0. Người dùng yêu cầu qua chat “giúp tôi hoàn thành m5” sau đề xuất giữ timeout BE, kiểm chứng recovery cùng intent và bổ sung hướng dẫn nhập tiền.

Đối chiếu README FE, tracker, roadmap, lifecycle, FE-03, CUST-TRANSFER, standards API/testing, common `07. API contracts` §5.4/§8.3, DEC-TRF-003/004, DEC-INT-015, OpenAPI Money và transfer, run-04/05.

## 2. Kiểm tra sẵn sàng

FE hiển thị định dạng hiện hành của Money và lỗi tại ô nhập. Kiểm thử giữ ranh giới giữa HTTP retry cùng key và khôi phục bằng worker BE. Giữ các assertion về số dư/ledger và nguyên trạng hai ca stress đến khi có căn cứ xử lý.

## 3. Thay đổi và kịch bản

- FE dùng chung schema amount cho validate form và lỗi tại ô nhập. Form hiển thị ví dụ `20000.00`, liên kết trợ năng tới hướng dẫn, báo lỗi sau blur và giữ điều kiện xem lại theo schema/recipient/limits. Bổ sung bước sai định dạng vào test form submit hiện có.
- BE test `customerGuardTimeoutBeforeClaimRecoversOriginalIntent` giữ guard customer trên PostgreSQL tới khi claim trả `SERVICE_UNAVAILABLE`. Kiểm PENDING/IDLE, không có hiệu ứng tiền và cùng key trả 409 + Retry-After. Gọi recovery job hiện hành sau nhả guard, kiểm số dư, ledger/outbox/usage và replay từ bản lưu. Dùng fixture tạo intent đủ tuổi trong test. Giữ nguyên runtime và test stress.

## 4. Đối chiếu hoàn thành

| Mục | Expected | Actual | Kết quả |
|---|---|---|---|
| FET-04 số tiền | Làm rõ vì sao nút xem lại bị khóa | Node 22.14.0, `tsc -b`, ESLint file sửa, Prettier check và Vite build đạt. Vite có cảnh báo annotation Zod và bundle lớn. Vitest 5 file M5, 29/29 đạt | Pass FE |
| Hồi quy đúng tình huống user báo | Nhập `20000`, rời ô thấy lỗi và nút xem lại khóa. Sửa thành `2000.00` mở xem lại và submit một lần | Chạy riêng test dashboard `reviews and submits the integrated M5 form` sau bổ sung assertion, 1 pass, 4 skip theo filter | Pass FE |
| Đối chiếu QA dữ liệu thật | Giao dịch terminal có ledger cân bằng | SQL read-only trên `banking-qa-m5-postgres-1`, lọc actor QA. `TXN538482496MK35UJPYC5V` 20.000 VND và `TXN24428778XGOQAEXF008U` 78.000 VND đều COMPLETED ngày 29/11, mỗi giao dịch hai dòng ledger có tổng thuần 0. Log BE cùng mốc có hai POST201 và GET history200 | Pass đối chiếu BE, chưa chứng minh thao tác browser từng bước |
| FET-06/07 · PostgreSQL | Timeout trước claim giữ nguyên intent, cùng key 409 kèm Retry-After và worker xử lý đúng một lần. Claim hết hạn thiếu bằng chứng giữ MANUAL | `gradlew.bat test --tests '*TransferT2PostgreSqlIntegrationTest.customerGuardTimeoutBeforeClaimRecoversOriginalIntent' --tests '*TransferT2PostgreSqlIntegrationTest.accountLockTimeoutIsBoundedAndLeavesNonterminalIntent' --tests '*TransferT2PostgreSqlIntegrationTest.tRec04RestartQuarantinesAnExpiredClaimAndRejectsTheOldWorker' --tests '*TransferT2PostgreSqlIntegrationTest.twentyExecutorsObserveAuthoritativeBalanceUnderLock' --no-daemon --max-workers=1`. Ba ca timeout/recovery đều pass. | Pass ca chức năng |
| INT06-03 stress | 20 cùng customer phải terminal với phân bố 10/10 hoặc 20/0, đúng ledger | Hai tham số funded 10/20 vẫn fail SQLSTATE `55P03` khi lấy customer advisory lock trong T2 sau claim. Gradle 25/27 pass (22 architecture), 4m41s, exit 1. Báo cáo `build/test-results/test/TEST-com.simulatedbank.banking.integration.TransferT2PostgreSqlIntegrationTest.xml` | Fail |
| Browser | FET-04–07 luồng critical | CUA thấy dashboard QA-SENDER tại origin5176, số dư 39.900.000 VND. Click điều hướng history báo `coordinate input geometry is unavailable`. Đã hỏi người dùng gửi mã/kết quả test thủ công; chưa có browser evidence cho double-click, OTP và recovery sau reload | Một phần |

## 5. Tài liệu và review

Đã cập nhật thiết kế CUST-TRANSFER, đặc tả FE-03, tracker, integration issues và handoff BE. Không có phê duyệt review/merge mới. Trình duyệt mới xác nhận dashboard, log và ledger QA được ghi riêng theo nguồn.

## 6. Kết quả lần chạy

M5 vẫn đang kiểm chứng. Giữ timeout runtime và kỳ vọng INT06-03 gốc. Bài kiểm thử mới chứng minh worker phục hồi được intent còn IDLE, còn test claim hết hạn chứng minh nhánh bảo thủ MANUAL. Hai ca stress thực tế ở T2 sau claim và chưa đạt. Hướng xử lý tiếp theo cần BE lần theo thời gian giữ khóa và tối ưu trong ranh giới T2 đã duyệt. Thay đổi tiêu chí INT06-03 hoặc cấp lại quyền xử lý claim hết hạn cần quyết định theo common và review owner. Còn browser critical flow và review theo FE-TEST-03. Working tree giữ thay đổi M4/M5 để tách khi review. Chưa commit/push/merge lần chạy này.
