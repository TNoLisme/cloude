# Bàn giao audit và E2E — Transfer Advisory v4

> **Dự án / mã:** Digital Banking MVP / BE-AI-06
> **Phiên bản / ngày:** 2.0 draft / 09/12/2026
> **Trạng thái:** Hồ sơ bàn giao tại mốc run-06. Kết quả tích hợp tiếp theo nằm trong báo cáo ngày 09/12.
> **Owner / reviewer:** Nhóm advisory phối hợp auditor/QA; chưa có nghiệm thu chuyên môn

## 1. Điểm xuất phát

**Cập nhật đối chiếu 12/12/2026:** kế hoạch run-06 bên dưới là mốc lịch sử. [Báo cáo tích hợp 09/12](../../../../docs-frontend/evidence/FE-REL-V1-AI-ADVISORY/2026-12-09-yuiyl-integration/report.md) đã bổ sung Chrome/money-flow local, C1–C5/burst, OTP/replay và ledger/audit với provider double. Hosted không chạy trong lượt đó; không suy kết quả cho web triển khai hiện tại. Khi được giao kiểm mới, xác minh môi trường và phần còn thiếu, không mặc định mọi ca browser bên dưới đều chưa từng chạy.

Workspace Windows: D:\work\Xgame\XCreative\yuiyL\cloude. HEAD tại mốc run-06 là 6503c165 cộng thay đổi chưa commit; báo cáo tích hợp sau đó ghi revision riêng. User có thể đã stage/commit sau đó: đọc Git state thật, không suy từ report. Không sửa index/commit/push/reset/stash hoặc xóa artifact ngoài yêu cầu cụ thể.

Đọc AGENTS; docs-frontend README, tracker, roadmap/lifecycle/template và standards. Nguồn nghiệp vụ: [design/06](../../../../docs-common/design/06.%20transfer-advisory.md), [API §8.3.3.4](../../../../docs-common/07.%20API%20contracts.md), [acceptance](../../../../docs-common/design/07.%20transfer-advisory-scenarios-acceptance.md). [BE-AI-05](../tasks/BE-AI-05-integrated-systemone.md) mô tả code; [BE-AI-07](../demo/BE-AI-07-cases-and-demo.md) hướng dẫn demo.

## 2. Phần đã kiểm tại mốc run-06 và giới hạn

[Run-06](../../../../docs-frontend/evidence/FE-REL-V1-AI-ADVISORY/2026-12-09-6503c165/run-06-commit-readiness.md) ghi full FE cuối 338 pass/2 live opt-in skip, lint/type/API/format/build đạt; BE targeted/PostgreSQL đạt; HTTP provider double cục bộ qua adapter/Fraud/controller/JSON/trace; FE component và một combined live rerun customer→assessment→staff. Không coi đây là native browser hoặc chuỗi chuyển tiền E2E.

Demo wrapper đã chạy trọn bài trên DB mới, rule-only C1/burst/C3/C4 đạt, CUSTOMER403 và số dư không đổi; không submit transfer. Môi trường không phải mặc định DB 20261209 nữa. Đọc build/advisory-qa/demo-session.json để biết database/image/deadline đã ghi, rồi tự đối chiếu runtime. Manifest không chứng minh fixture chưa hết hạn hoặc runtime chưa đổi.

Image snapshot đã kiểm: digitalbanking-backend:advisory-scenarios-qa-history-6503c165, digest sha256:c687017f7783df6ed6b4ec2c116dbd85a3e7fc09badcfb446cdc5c8bef4fa4ca. Backend 18083, SMS 18084, FE API origin localhost:5173; preview dev/mock dùng localhost:5174. Kiểm capability/JAR/migrations V39/V40, không suy từ tag/health. Source/image có thể lệch sau sửa code; phải ghi revision thật.

## 3. Semantics phải giữ

- Chỉ rule + SystemOne; không ML, rule score hoặc weighted fusion.
- V4 SUCCESS: dưới yellow → NONE và bỏ case/câu hỏi/reasons; yellow…red → YELLOW; >=red → RED. Ngưỡng seed có version là 0.700/0.900, chưa hiệu chuẩn. Có thể generic warning không rule case.
- Không có điểm hợp lệ thì rule fallback, warning vàng. Median nguồn thiếu/rule UNAVAILABLE có thể bỏ provider; SKIPPED không phải TIMEOUT.
- Customer chỉ có sáu field API, không score/model/decisionSource/lỗi kỹ thuật. C2/C5 chỉ hỏi khi final warning giữ case. Confirm/OTP không chờ advisory.
- Provider 4s, backend 4500ms, FE 5000ms; một deadline cho cả model fallback. Không giữ transaction trong provider HTTP.
- Recipient activity chỉ account đích, aggregate/completeness/null đúng design; không thêm rule người nhận nguy hiểm.
- V39 lưu draft metadata tại T1, resolve reference lúc staff đọc; không tái tạo worker binding cũ. Missing link không khẳng định chưa chuyển tiền.

## 4. Checklist thực hiện khi được giao audit/E2E

1. Mở phiếu run mới trước khi làm. Đối chiếu source, docs, OpenAPI, test coverage và image; ghi findings có file/line/expected/actual. Không nhận lượt fail cũ thành pass hoặc lặp suite đã đạt nếu source không đổi.
2. Đăng nhập qua đường chính thức. Lệnh Copy-AdvisoryQaPassword/Copy-AdvisoryQaOtp và username tại BE-AI-07; chỉ đưa password/OTP vào clipboard local, không in vào chat/tool log. Cần user thao tác browser thì dùng takeover theo tool. Không đọc secret container, sửa password hash hoặc vượt OTP.
3. Browser API thật: cookie/CORS/CSRF/session bootstrap/staff direct route/customer403; review, pending Confirm, timer, stale response/back/reset/feature off và neutral copy. Demo UI màu cố định dùng provider double/preview và ghi đúng mức mô phỏng; không gọi hosted lặp tới score mong muốn.
4. Tối đa ba hosted model attempts mỗi run (tính fallback), ghi số quan sát được hoặc nêu không quan sát được; không suy 1 assessment=1 HTTP attempt. Chỉ fixture tổng hợp qua proxy được user duyệt. Không in .env/key/body/PII.
5. Nếu task audit/E2E bao gồm mutation QA: xác minh balance/limits/fixture, OTP và phạm vi được phép trước transfer. Kiểm transfer mới, replay cùng key không trừ thêm, key/payload khác conflict, history/purpose/trace reference/ledger/audit. Không sửa DB/timestamp/limit/threshold để ép kết quả. Nếu yêu cầu chưa cho phép mutation cụ thể, trình tác động trước thao tác cuối.
6. Kiểm C2/C5 journey và C1/C3/C4/burst trên fixture còn hạn, cùng đối chứng/overlap theo acceptance. Muốn phiên mới dùng Start-AdvisoryQaDemo theo guide, giữ DB/volume cũ; không reset shared environment khi người khác đang kiểm.
7. Latency: tách assessment/new transfer/replay, cold/warm, provider double/hosted và recipient-query overhead. Không gọi vài mẫu là p95/SLA; load/hiệu quả phát hiện cần bộ đo riêng.
8. Sửa finding đã chứng minh đúng scope, chạy checks liên quan, cập nhật nguồn common trước OpenAPI/types nếu semantics thay đổi. Không tự sửa nghiệp vụ còn thiếu quyết định.

## 5. Kết quả bàn giao cần có

Ghi từng gate PASS/FAIL/NOT RUN với revision/image/DB/config/capability/fixture, commands, attempts và side effects. Cập nhật tracker/verification index/current spec theo phạm vi; report cũ giữ nguyên quan sát. Khi có commit thật, thêm permalink/source manifest tương ứng; không tạo permalink trỏ HEAD cũ cho code chưa nằm trong commit.

PO/BA/Risk/Security/retention/threshold calibration/production review giữ mở nếu chưa có người xác nhận. Hosted SUCCESS không chứng minh precision/FPR. Credential rotation sau sự cố lộ key trong tool output cũ chưa được xác minh: không in lại key, xử lý qua kênh bí mật. Không tự commit/push hoặc đánh dấu task cha hoàn thành chỉ bằng test/mock.

## 6. Lịch sử tài liệu

Kế hoạch trước run-06 bao gồm nhiều gate local đã được thực hiện; report run-06 giữ lệnh/kết quả và các lần fail. Bản 2.0 này bỏ checklist đã lỗi thời khỏi prompt chính, giữ phần audit/E2E còn lại.
