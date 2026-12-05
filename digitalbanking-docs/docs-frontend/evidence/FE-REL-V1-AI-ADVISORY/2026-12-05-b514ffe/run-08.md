# Phiếu chạy task FE-REL-V1-AI-ADVISORY / run-08

## 1. Định danh và đầu vào

| Trường | Giá trị |
|---|---|
| Ngày / người thực hiện | 05/12/2026, Asia/Bangkok · Codex |
| Task | FE-REL-V1-AI-ADVISORY / BE-AI-02 |
| FE / BE nền | b514ffe, working tree dirty có thay đổi trước lượt này |
| Contract | OpenAPI v1.4.0, API-TRF-04 và mục đích transfer/history |
| Môi trường | Java 21, Node 22.14.0, PostgreSQL 16 Testcontainers, QA localhost 5184/28180/25542/28181 |
| Nguồn | AGENTS, FE README/tracker/lifecycle/roadmap/FE-03/CUST-TRANSFER/FE-TEST-03, common 04/07/security/Modules contract/fraud design, BE-AI-01/02 |
| Phạm vi | Người điều hành yêu cầu hoàn thiện rule và SystemOne, cho dùng dữ liệu user, chọn lưu mục đích cùng transfer và duyệt rule chuỗi đổi đích |

## 2. Kiểm tra sẵn sàng và quyết định

- Chat ngày 05/12/2026 chọn rule và SystemOne, cho dùng dữ liệu user. Mục đích được chọn “Lưu mục đích cùng giao dịch, hiển thị khi xem lại và trong lịch sử”.
- Người điều hành chỉ ra chuỗi chuyển ít trước rồi chuyển nhiều, có thể đổi người nhận. Sau khi được hỏi về rule toàn customer 10 phút, từ lần 2, tổng gồm nháp >= 3 lần median và nhịp vượt nền lịch sử, người điều hành trả lời “Duyệt bộ quy tắc khởi điểm”.
- Người điều hành chỉ vị trí backend/.env đã gitignore, có base URL/model/key SystemOne. Đọc vào tiến trình kiểm thử và cấu hình QA, không in key. Ghi quyết định tại DEC-AI-03.

## 3. Thay đổi

- Account cung cấp projection ngày mở tài khoản nội bộ. Transfer tính lịch sử source và aggregate hai phía, count/sum toàn customer 10 phút, count/sum cùng đích 24h, số customer gửi khác nhau của người nhận. Query và index V28 thuộc module Transfer.
- Rule 3×, tối thiểu 5 mẫu, tổng/count 24h và chuỗi 10 phút theo policy DB version V30. Cùng chủ loại NEW_RECIPIENT. Nền nhịp lịch sử là max count cửa sổ trượt 10 phút trên 500 giao dịch gần nhất từ 90 ngày trước 24 giờ gần nhất. Thiếu nền nhịp thì bỏ riêng rule so sánh nhịp. Đây là quy ước feature triển khai cần kiểm chứng chất lượng trên dữ liệu đại diện.
- SystemOne nhận aggregate, mục đích tự khai, rule status/reasons và feature/prompt version. Chỉ nâng cảnh báo theo OR. Dữ liệu định danh, token, description và raw history bị loại khỏi payload.
- FE dùng hai lượt API cùng nháp, rule trước rồi SystemOne. Cảnh báo đã hiển thị được giữ khi lượt bổ sung lỗi/quá hạn. Sửa mục đích cũng làm kết quả cũ bị bỏ. Confirm sử dụng transfer controller hiện hành.
- V29 lưu purpose_category bất biến. Create, settlement, replay, recovery, history và receipt mang mục đích. Mục đích khác UNKNOWN tham gia request hash/OTP binding. Vắng/UNKNOWN giữ hash cũ. FE chọn enum tùy ý, hiện review và lịch sử/chi tiết.

## 4. Kiểm chứng

| Hạng mục | Kết quả thực tế |
|---|---|
| Hosted SystemOne | Test opt-in dùng cấu hình .env và fixture tổng hợp mới, hai score hữu hạn. UNKNOWN 0.8485 / 1948 ms, INVOICE 0.8601 / 389 ms. Ngân sách test 5 giây. Runtime giới hạn 2 giây và giữ kết quả rule khi hết hạn. Hai ca này chứng minh gọi được API, chưa đo chất lượng phân loại. |
| Regression chuỗi | Có test khoản 20k đã hoàn tất rồi nháp 280k tới đích khác, median 100k, nền nhịp 1 lần. Kiểm nhịp quen thuộc 2 lần để tránh gắn cờ cùng trường hợp. |
| Mục đích | Test tạo/settle/replay cùng key, đổi mục đích cùng key bị conflict, đọc lịch sử và trigger bất biến. Hash legacy UNKNOWN được kiểm riêng. |
| BE | 117 test được chọn, 116 đạt, 1 hosted skip khi không opt-in, 0 lỗi. Có 22 kiểm tra ranh giới module/audit do Gradle chọn thêm. Hosted được chạy riêng và đạt như dòng trên. |
| FE | vitest run --maxWorkers=2 đạt 262 test, 1 live opt-in skip, 0 lỗi. Test rule hiện trước SystemOne và giữ cảnh báo khi lượt bổ sung unavailable. Lint, typecheck, generated contract 1.4.0, format và production build đạt khi chạy từng gate. Build có cảnh báo bundle lớn và annotation của dependency Zod. |
| Live FE/API | RUN_LOCAL_ADVISORY_QA=1 chạy AuthApiApp.live-advisory.test.tsx với một worker, 1/1 đạt. Login/OTP, chọn purpose INVOICE, review warning và sửa amount bỏ kết quả cũ qua Vite/Spring thật, dùng jsdom cho render FE. |
| Live HTTP qua Vite | Script qa-advisory-live.mjs đạt. Tạo thêm một khoản QA 100.000 VND tới 0012 mục đích INVOICE bằng key cố định, replay giữ mục đích, đổi sang SALARY cùng key bị 409, GET history trả INVOICE. Rule nháp 350k tới 0014 WARNING 87 ms, sửa 150k NO_WARNING 52 ms, 350k tới đích quen có tổng 24h cao WARNING 107 ms. Combined 150k/INVOICE NO_WARNING 1973 ms, có thể gồm phần ngân sách chờ classifier. Đây là smoke cục bộ. |
| Browser | Mở tab API mode localhost:5184/login và thấy UI login. Thử paste mật khẩu QA bị chặn vì clipboard ảo của browser trống, chưa có browser evidence sau login. Bằng chứng login/review hiện là live FE/API ở dòng trên. |

Các lượt đầu phát hiện test cũ buộc query dùng Seq Scan, thiếu dependency trong HTTP fixture khi Fraud bị tắt, kỳ vọng số request advisory là một và kiểm số version schema cũ. Đã cập nhật test theo index/contract mới. Lượt full FE đồng thời nhiều worker với BE integration gặp timeout ở preview auth, cần kiểm lại với worker giới hạn. Không dùng việc sửa timeout để thay logic nghiệp vụ.

## 5. Demo và giới hạn

QA dùng tài khoản tổng hợp qa-sender. Nguồn đuôi 0011, người nhận mới 000000000014, số tiền 350000.00 để xem rule cảnh báo. Có lựa chọn mục đích, xem lại trước xác nhận và lịch sử giao dịch. Chuyển hoàn tất tới một đích làm nó thành đích quen cho các lượt sau.

Ca lừa nhiều đợt được mô tả bởi Singapore Police Force ở [hoạt động ASC–DBS](https://www.police.gov.sg/media-hub/news/2023/20230713_joint_operation_between_anti_scam_centre_and_dbs_bank). Nguồn mô tả khoản lợi nhỏ ban đầu và yêu cầu chuyển số tiền lớn hơn vào tài khoản kẻ gian. Không khẳng định thủ đoạn luôn có đúng hai lần hoặc chứng minh hiệu quả rule mới.

Review UI, đo tải/p95 và nghiệm thu FE-TEST-03 còn là các mốc riêng. Tỷ lệ cảnh báo nhầm/recall chưa có nhãn đại diện để kết luận. Lần này không commit/push/merge.

Backend chạy từ bản sao JAR hash 8a5e198d5c52 để việc build kế tiếp tránh ghi lại JAR đang mở. FE dev server chạy trong phiên lệnh task sau khi bộ duyệt tự động chặn cách mở Start-Process nền mà không nêu nguyên nhân cụ thể. Hai container QA mới tên advisory-v2-postgres và advisory-v2-sms. File cấu hình/khóa thuộc build cache hoặc .env đã gitignore. Bộ FE mặc định nhiều worker có ba timeout UI khi chạy đồng thời integration BE; chạy lại hai worker đạt và không đổi giới hạn thời gian test.

Các lệnh kiểm chứng chính từ backend là `gradlew.bat test` với selectors PreTransfer, SystemOneAdvisoryClientTest, TransferRiskAssessment, JdbcTransactionHistory, AccountQueryServiceTest, AdvisoryThreshold, CanonicalMigrationChain, FraudV21Migration, TransferRequestHash, TransferCreateInput, test T2 purpose và SessionCustomerAccountRead payment advisory. Hosted dùng RUN_ADVISORY_HOSTED_QA=1 chỉ với method hostedSystemOneAcceptsEnrichedSyntheticContext. FE dùng pnpm exec vitest run --maxWorkers=2, build/lint/typecheck/api:check/format:check và test live opt-in riêng. Các kết quả thuộc working tree của run-08.
