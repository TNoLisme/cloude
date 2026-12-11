# Phiếu chạy task FE-REL-V1-M7 / run-02

## 1. Định danh và đầu vào

| Trường | Giá trị |
|---|---|
| Ngày / người thực hiện | 06/12/2026, Asia/Bangkok, Codex |
| Task cha / con | [FE-REL-V1-M7, FE-01-02, FE-03, FE-05/06/07/08 và GAP liên quan](../../../management/03-work-tracker.md) |
| FE SHA / working tree | Đọc `origin/frontend@a463b7170c1ef83f4a7ffd81816b290708bd2994` bằng Git. Worktree chính `c1092cc9` có thay đổi tracked và untracked từ trước. |
| BE SHA / môi trường | Hiểu BE mới theo ngữ cảnh chat là `origin/audit-E2E@18f7d8fc832006125d726ba0e6c052912cf0449b`. Runtime source thuộc bản audit kiểm tại `f06c50ae`; diff giữa hai SHA trong FE/BE source và OpenAPI rỗng. `origin/dev2` vẫn `740ab5fc`. Chưa có SHA của môi trường BE đích. |
| Contract | OpenAPI v1 `info.version` 1.3.0 trên FE, 1.4.0 trên audit. HTTP base cùng `/api/v1`. |
| Mức chứng minh | Đọc source và so sánh YAML theo cấu trúc. |
| Nguồn đã đọc | FE README, tracker, roadmap/lifecycle; FE-01/02/03/05/06/07/08, các thiết kế auth/staff/audit, standards API/auth/testing; Common 07, Security, Modules contract, FINAL-2026-12-05, DECISIONS và YAML của hai ref. |
| Phạm vi được phép | Chat 06/12/2026 “với be mới được update thì fe có cần thay đổi những gì”. Đầu ra là đánh giá tương thích theo source. |

## 2. Kiểm tra sẵn sàng

| Phụ thuộc / GAP / câu hỏi | Căn cứ và ảnh hưởng | Quyết định người dùng, ngày và nguồn | Có được tiếp tục? |
|---|---|---|---|
| GAP-04/05/08, FE-01-02/03/05 | FE theo DEC-ID-PASSCODE-20261130 gọi API passcode thiết bị và fallback method. Audit theo DEC-FINAL-002 dùng WebAuthn cho thiết bị và OTP cho step-up, thiếu 5 operation FE đang gọi. | Cần xác nhận BE đích và chọn baseline credential cho mốc tích hợp. Chưa có quyết định mới trong yêu cầu rà soát này. | Đọc source được. Sửa luồng phụ thuộc sau khi xác nhận baseline. |
| FE-05/08, GAP-07/08 | `approvalApi` yêu cầu mỗi item thuộc `LIMIT_CHANGE` hoặc `ROLE_CHANGE`; BE thêm `ACCOUNT_STATUS_CHANGE`, `RETENTION_HOLD` và target `DATA_SCOPE`. UI mặc định liệt kê không truyền `requestType`. | Cần giữ quyền theo từng loại và xác nhận phạm vi UI trước khi mở approve/reject mới. | Xác định cách xử lý parser/list; chưa triển khai. |
| FE-06/08, GAP-03/07 | BE cho Auditor đọc hồ sơ masked theo exact-ID và có directory chỉ dành đúng role/quyền. Directory staff không giải quyết tìm customer theo phone. | Baseline FE hiện hành và DEC-GOLIVE-002 cần đối chiếu theo nhánh BE được nhận. | Đọc source được. Giữ quyết định UI và QA mở. |

## 3. Thay đổi và kịch bản

Các bước nếu chọn BE audit làm đích: cập nhật OpenAPI v1/types/parser/fixture liên quan đồng bộ; bỏ phụ thuộc vào các route passcode cũ của FE và giữ xác thực OTP theo server; điều chỉnh list/detail approval để một loại mới không làm hỏng trang; xử lý `404 ACCOUNT_NOT_FOUND` ở màn hạn mức khi account đang chọn không còn hợp lệ. `AUTH_REAUTH_REQUIRED` cần luồng MFA lại cho thao tác có yêu cầu recent MFA, tách khỏi `AUTH_SESSION_EXPIRED`.

Phần UI mới đi theo các mốc riêng: directory staff cho chọn target role; profile CCCD self chỉ hiển thị masked và có recent MFA; WebAuthn theo capability và origin được cấu hình; account status và legal hold theo quyền/maker–checker; vận hành default-limit/backfill, retention/archive. Nếu môi trường dùng CSP nonce của audit thì nối nonce ingress vào Ant Design và kiểm browser HTTPS. Giữ cấu hình FE `/api/v1`, chạy API thật với MSW tắt và BE proxy/origin được cấp. Không phát sinh thay đổi source trong worktree, phiếu này ghi kết quả rà soát.

## 4. Đối chiếu hoàn thành

| Đầu ra / AC / FET | Expected | Actual | Kết quả | Evidence / command |
|---|---|---|---|---|
| Nhánh BE và phiên bản | Xác định hai ref đang so | Fetch xác nhận audit `18f7d8fc`, FE `a463b717`, dev2 `740ab5fc`; YAML 1.3.0 và 1.4.0. | Đạt ở source | `git fetch --no-tags origin ...`, `git log -1`, `git show <ref>:digitalbanking-docs/openapi/digital-banking-v1.yaml`. |
| Phạm vi breaking trên operation hiện hành | So method/path, request/response, enum và code | YAML parse bằng `js-yaml`: FE-only 5, audit-only 19. Hai operation chung có khác biệt ngoài diễn giải/ví dụ: `loginPasscode` đổi trạng thái runtime, `getLimits` thêm `404 ACCOUNT_NOT_FOUND`. Enum ApprovalRequestType, ApprovalTargetType và ErrorCode mở rộng, payload approval detail thêm biến thể. | Đã xác định | Đọc `paths` và `components` theo `operationId`; đối chiếu `PasscodeController`, `StepUpVerificationController`, `ApprovalAdminController`, FE `passcode-api.ts`, `step-up.ts`, `approval-api.ts` và `limits-read-api.ts`. |
| FET-01/03/05/06/09/10/11/12/13 | API và browser trên bản FE ghép với đúng BE | Chưa có bản ghép hoặc runtime QA được xác định trong lượt này. | Chưa chạy | FE-TEST-03/04. |

## 5. Tài liệu và review

| Hạng mục | Kết quả |
|---|---|
| Feature / standards / design / local guide | Rà soát tương thích, chưa có hành vi mới để đồng bộ. |
| Tracker / GAP | Giữ các GAP và mốc runtime hiện hành. |
| Review UI / tích hợp / xác nhận merge | Chưa có phê duyệt cho lát BE mới. |

## 6. Kết quả lần chạy

Nếu chuyển sang BE audit, ưu tiên sửa passcode/OTP và danh sách phê duyệt, sau đó chạy hồi quy FE–BE trên cùng phiên bản. Các màn và thao tác mở rộng theo contract/quyền của từng feature. Mức chứng minh hiện tại là đọc source, chưa có API/browser của cặp FE/BE này.
