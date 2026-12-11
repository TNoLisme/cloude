# Phiếu chạy task DOC-ROOT-README / run-12

## 1. Định danh và đầu vào

| Trường | Giá trị |
|---|---|
| Ngày / người thực hiện | 2026-12-11, Asia/Bangkok; Codex |
| Task cha / con | DOC-ROOT-README — `digitalbanking-docs/docs-frontend/management/03-work-tracker.md` |
| FE SHA / working tree | Commit nền chưa xác minh trong lượt này; working tree dirty từ các lượt trước. Không quy thay đổi trước đó cho run-12. |
| BE SHA / môi trường | Backend chỉ đọc; không sửa, khởi chạy, gọi API hoặc DB. SHA không xác minh. |
| Contract | OpenAPI v1.5.0 (`digitalbanking-docs/openapi/digital-banking-v1.yaml`); không sửa. |
| Mức chứng minh | Đọc mã nguồn và kiểm tra tĩnh README; không phải API/runtime evidence. |
| Nguồn đã đọc | `README.md` §§1–4; `docs-common/design/04. security.md`; `docs-common/design/05. Modules contract.md`; FE tracker/roadmap/lifecycle/template/security/API standards và FE-01/03; OpenAPI v1.5.0; backend `SessionAuthenticationFilter`, `SecurityFilterChainConfig`, `SessionCsrfTokens`, `IdentitySessionAuthenticator`, `JdbcSessionRepository`, `Argon2PasswordHasher`, `OtpChallengeService`, `TransferRequestHash`, `TransferPreflightCandidate`, `TransferIntentCandidate`, `TransferPersistence`, `IdempotencyDecision`, `AccountLockService`, `JdbcAccountLockAdapter`, `LedgerPostingService`, `PiiCryptoService`, `HmacService`, `PiiMaskingUtils`, `AccountQueryService`, `AccountViewMapper`, `JdbcAuditWriter`, `AuditHashing`; migrations V10, V13, V14; `TransferT0T1PostgreSqlIntegrationTest`. |
| Phạm vi được phép | Yêu cầu người dùng ngày 2026-12-11: nối Mục 5 về bảo mật/toàn vẹn dữ liệu, giữ nguyên Mục 1–4, đối chiếu trực tiếp backend và không ghi secret/key/password. |

## 2. Kiểm tra sẵn sàng

| Phụ thuộc / GAP / câu hỏi | Căn cứ và ảnh hưởng | Quyết định người dùng, ngày và nguồn | Có được tiếp tục? |
|---|---|---|---|
| Cơ chế bảo mật | Implementations và migrations dưới `digitalbanking-backend/` được đọc trực tiếp; mô tả không suy rộng sang môi trường chạy. | Chat người dùng ngày 2026-12-11 yêu cầu Mục 5 và cấm ghi secret/key/password. | Có; viết tóm tắt ở mức mã nguồn. |
| Runtime / DB state | Không được yêu cầu chạy backend; code review không chứng minh deployment/runtime hoặc dữ liệu DB. | Không có yêu cầu kiểm chứng runtime trong chat. | Có; ghi rõ mức chứng minh chỉ đọc source. |

## 3. Thay đổi và kịch bản

- `README.md`: thêm riêng Mục 5 với sáu gạch đầu dòng về session/RBAC/ownership/CSRF, Argon2id và step-up, idempotency, lock account/ledger, PII và audit hash-chain. Không chỉnh Mục 1–4.
- Không đưa giá trị secret, key, password, OTP, token hoặc dữ liệu cá nhân vào README/evidence.
- Cập nhật tracker để liên kết run-12; task vẫn Chờ review.

## 4. Đối chiếu hoàn thành

| Đầu ra / AC | Expected | Actual | Trạng thái | Evidence / command |
|---|---|---|---|---|
| Tóm tắt bảo mật | Đủ sáu chủ đề, đúng implementation | README §5 trình bày sáu chủ đề, gồm 428/binding, 409 conflict, khóa `account_id` có thứ tự, append-only ledger/audit và masking. | Pass — đối chiếu source | README §5; source đã đọc nêu tại §1 |
| Giữ Mục 1–4 | Không chỉnh nội dung trước đó | Thay đổi README chỉ chèn sau §4 và trước §6. | Pass — phạm vi edit | Patch thao tác chỉ thêm Mục 5; validator cuối kiểm heading/order |
| Không lộ secret/key/password | Không đưa material hoặc giá trị nhạy cảm vào mô tả | Mục 5 không ghi secret/key/password values; validator không phát hiện gán key/password dạng secret. | Pass — kiểm tra tĩnh | README §5; validator Node.js inline, 2026-12-11 |
| Markdown / heading checks | Có §1–7 theo thứ tự, đủ sáu đầu mục bảo mật, không có giá trị key/password, evidence và tracker link hợp lệ | Validator Node.js inline xác nhận headings `[1,2,3,4,5,6,7]`, sáu bullet, các thuật ngữ bắt buộc, không có gán key/password dạng secret, file phiếu và tracker link có mặt. | Pass — validator tĩnh | `node --input-type=module` inline; 2026-12-11 |
| API / DB runtime | Không khẳng định điều chưa chạy | Không khởi chạy backend, không gọi API/DB. | Chưa chạy — ngoài phạm vi | 2026-12-11 |

## 5. Tài liệu và review

| Hạng mục | Kết quả / liên kết |
|---|---|
| Feature / standards / design | Root README §5; đối chiếu `docs-common/design/04. security.md`, `docs-common/design/05. Modules contract.md`, FE auth/API standards, FE-01/FE-03 và OpenAPI v1.5.0. Không đổi feature/API/contract. |
| Tracker / GAP | DOC-ROOT-README tiếp tục Chờ review; mục 7 còn mở. Liên kết run-12 sẽ được thêm vào tracker. |
| Review UI / tích hợp / PR | Không áp dụng; chưa có review docs/PR, không commit/merge. |

## 6. Kết quả lần chạy

README §5 hoàn tất với sáu nội dung bảo mật/toàn vẹn dữ liệu đã đối chiếu với implementation/migration backend; không ghi secret/key/password. Validator tĩnh Node.js pass: README có Mục 1–7 theo thứ tự, đủ sáu bullet và nội dung yêu cầu; kiểm tra gán key/password không phát hiện, evidence file và tracker link tồn tại. Không chạy API/DB/browser; không có runtime evidence. Task DOC-ROOT-README tiếp tục Chờ review.
