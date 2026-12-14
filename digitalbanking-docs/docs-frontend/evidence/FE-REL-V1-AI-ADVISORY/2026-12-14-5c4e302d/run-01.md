# Phiếu chạy FE-REL-V1-AI-ADVISORY / run-01

## 1. Định danh và đầu vào

14/12/2026 10:37 UTC+07, Codex. [Tracker](../../../management/03-work-tracker.md), FE-03, FE-06. FE và BE main 5c4e302d42c4e613e4a5e48a7a09b37e5786a457, trước sửa có 12 file thay đổi (gồm tracker) và 19 mục chưa theo dõi. OpenAPI 1.10.0 SHA-256 e24cc7d53abd2f9f1f542a7e23980529d9f69ef4a1e54ac3ddd7d3c52ca1f428. Đọc README FE, roadmap, lifecycle, standards 01–05, FE-03, FE-06, CUST-TRANSFER, OPS-FRAUD, BRD/SRS Extension, 07 §8.3.3, design/04–07, BE-AI-07, DEC-AI-04…06. Operation assessTransferRisk, listAdvisoryAssessments, getAdvisoryAssessment.

## 2. Kiểm tra sẵn sàng

Người điều hành trong chat 14/12/2026 yêu cầu “Luồng AI không hiện lên giao diện rồi, sửa và e2e luôn giúp tôi”. Design/06 yêu cầu bật rõ ràng. Hỏi phạm vi CD hay QA, người dùng chốt “Bật cho bản CD và chạy E2E local với dữ liệu tổng hợp, chưa deploy”. Giữ SystemOne hosted opt-in. Không đổi API, rule, quyền, PIN hay OTP.

## 3. Thay đổi và kịch bản

Người dùng gửi ảnh C3, bổ sung “15 triệu”, yêu cầu tự kiểm tra và sau đó “Xong rồi deploy đi” (thay chỉ đạo chưa deploy). Đã xác nhận proxy QA cũ cho một lần thử tổng hợp. Không đưa secret vào mã nguồn hay bằng chứng. Từ 10:37–10:48 UTC+07 ngày 14/12/2026, bản local chưa commit. Main remote 755f05c9 chỉ khác tài liệu backend so với nền kiểm thử.

- CD truyền cờ vào Vite và SSH, kiểm tra bundle trước sync và biến trong container sau khi deploy. Compose chuyển tiếp cờ route, scenarios và cấu hình provider. Mặc định local tắt.
- transfer-controller giải thích hai mã 422 theo contract. Không đổi lệnh, retry hay xác thực. Không có log giao dịch Cloud của người dùng để gán nguyên nhân cụ thể.
- Chạy Java 21, Node 22.14, Chrome 158, PostgreSQL 16. Project riêng cloude-ai-e2e-1214. Dùng fixture LocalQaSeed, SMS QA và HTTP double theo [bộ QA trước](../2026-12-09-yuiyl-integration/qa/README.md), JAR hiện tại, chuyển hai cờ từ overlay sang môi trường Compose. Cổng BE/SMS/FE 18390/18391/5194. Chạy Chrome qua Playwright Core 1.66 trên Vite preview build production, MSW tắt. Đăng nhập và xác minh OTP bằng giao diện. Nhập tài khoản, số tiền nguyên, Tiếp tục, kiểm POST và UI trước PIN.

## 4. Đối chiếu hoàn thành

| Kiểm tra | Kết quả thực tế |
|---|---|
| Chẩn đoán build | curl GET CloudFront /customer/transfers/new và JS, cmp khớp V1CustomerDashboard-CVZf4WC5.js local. node scripts/check-advisory-build.mjs thất bại trước sửa. Compose config thiếu cờ. Bật route riêng trả 200 UNAVAILABLE. |
| Build | ./gradlew bootJar --offline --console=plain đạt. VITE_ADVISORY_SCENARIOS=true VITE_ENABLE_MOCKS=false VITE_API_BASE_URL=/api/v1 pnpm build và node scripts/check-advisory-build.mjs đạt. pnpm check đạt lint, types, OpenAPI, format, 482 pass/2 live skip và build mặc định. Có cảnh báo kích thước chunk. actionlint .github/workflows/cd.yml đạt. |
| Chrome, node e2e.cjs, target.cjs, extra.cjs (runner tạm) | C3 vàng 0016 → 0017, C4/C1/burst đỏ, không cảnh báo khi điểm thấp, 503 từ double dùng rule vàng. C2/C5 có câu hỏi, chọn Không và Không chắc. Đúng một request v4/nháp trong ca kiểm, không hiện điểm. [Mobile 360](mobile.png), [15 triệu C3](c3-15m.png). Admin mở trace #9, customer đọc list bị 403. |
| SystemOne thật | Người dùng chọn proxy QA cũ. node hosted.cjs, 0016 → 0017, 1 triệu, không xác nhận chuyển. Lượt #13 HTTP 200 SUCCESS, 2037 ms, rule WARNING và kết luận PROVIDER NO_WARNING. [Ảnh](hosted.png), [các lượt 1–13](assessments.txt). Dừng và tự xóa container hosted. |
| FET chuyển tiền, node money.cjs, target.cjs, final.cjs | Ba lệnh QA 15 triệu có PIN 200, 428, OTP 200, gửi lại cùng key/body/proof, 201 COMPLETED. [Biên nhận 0016](receipt-15000000.png), [bản cuối](receipt-final.png). psql xác nhận mỗi lệnh 2 dòng ledger tổng ròng 0, một trace và đủ tổng sự kiện tạo/hoàn thành. [Đối chiếu](ledger.txt). Ca 100.000 tạo lịch sử C2 cũng qua PIN và 201. |
| 422, node rejected.cjs | Trước sửa cả hai lỗi cùng hiện thông báo chung. Sau sửa 15 triệu khi nguồn còn 2,3 triệu hiện [thiếu số dư](INSUFFICIENT_BALANCE.png), 21 triệu trên hạn mức 20 triệu hiện [vượt hạn mức](LIMIT_EXCEEDED.png). pnpm exec vitest run src/features/transfers/v1/transfer-controller.test.ts từ 2 fail lên 12/12. |
| Lần thử chưa đạt | Một lần login chạy khi BE đang khởi động lại. Lần kiểm khoản đầu đã nhận 201 nhưng runner đòi nhầm header SENSITIVE_ACTION. Bỏ assertion sai theo 07 §8.1, không gửi lại lệnh cũ. Kiểm mobile ban đầu đo khi vừa resize, chờ layout cập nhật rồi đạt. |

## 5. Tài liệu và review

Đồng bộ FE-03, CUST-TRANSFER, guide 01, tracker, DECISIONS. Chưa có nghiệm thu UI hoặc owner. Chat cho triển khai CD, không tự thay cấu hình secret của EC2.

## 6. Kết quả lần chạy

Đang kiểm chứng triển khai. API thật QA và Chrome đạt phạm vi trên. Không dùng kết quả QA để kết luận OTP, hạn mức, cấu hình hoặc giao dịch trên AWS. Chưa đóng FE-TEST-03.
