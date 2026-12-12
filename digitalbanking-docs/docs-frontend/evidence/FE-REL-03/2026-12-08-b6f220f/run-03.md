# Phiếu chạy task FE-REL-03 / run-03

## 1. Định danh và đầu vào

| Trường | Giá trị |
|---|---|
| Ngày / người thực hiện | 2026-12-08 / Codex |
| Task cha / con | FE-REL-03 — chuẩn bị dữ liệu demo; không đóng task |
| FE SHA / working tree | Baseline `b6f220f2`; working tree ban đầu dirty; run-02 tạo mới trong lần chạy trước. Không ghi đè thay đổi hiện hữu |
| BE SHA / môi trường | EC2 `i-0e9c67fd8effbd988`, RDS `digitalbanking-demo-postgres`, region `us-east-1`; chưa gọi endpoint nghiệp vụ |
| Contract | OpenAPI v1.4.0; chưa có advisory path; image literal route chưa xác minh auth/contract |
| Mức chứng minh | Đọc source/docs; không có API/DB data verification |
| Nguồn đã đọc | `LocalQaSeed`, V2/V5/V8/V21/V27 migration, Argon2PasswordHasher, OpenAPI v1, demo handover, tracker GAP-01/07/11, audit/fraud design |
| Phạm vi được phép | Người dùng trong chat ngày 2026-12-08 yêu cầu: “Bỏ qua bước SELECT trên RDS. Hãy đọc schema từ các file Flyway migration (V*.sql) và tài liệu trong repo để lên kế hoạch, sau đó xuất sẵn file SQL tạo tài khoản mẫu và script gọi API để tôi tự chạy trên EC2.” Không có phê duyệt ghi RDS hoặc chạy script |

## 2. Kiểm tra sẵn sàng

| Phụ thuộc / GAP / câu hỏi | Căn cứ và ảnh hưởng | Quyết định người dùng, ngày và nguồn | Có được tiếp tục? |
|---|---|---|---|
| Bỏ qua truy vấn RDS | Không biết username/role đã có, collision hay trạng thái `demo_admin`; không thể tuyên bố uniqueness hoặc chọn password/account number không va chạm. | Người dùng chốt bỏ qua SELECT trong chat 2026-12-08. | Có thể soạn plan tổng quát; không thể bảo đảm insert an toàn tới DB hiện tại |
| SQL trực tiếp tạo customer/account | `V8` ghi account fields là ciphertext AES-GCM và HMAC SHA-256; `customer` cần PII ciphertext; password schema/runtime dùng Argon2id PHC. `account` do account module sở hữu; ledger balance phải khớp ledger entries. SQL thuần không thể tạo các giá trị này đúng nếu bỏ qua service logic. | Người dùng yêu cầu file SQL, nhưng chưa có phê duyệt owner cho bypass nghiệp vụ/module boundary. | Không phát hành SQL insert giả/không an toàn |
| Customer provisioning API | Tracker GAP-01 xác nhận không có public customer-create operation/contract. User registration/seed đường dẫn hiện hữu chưa sẵn dùng cho demo profile. | Chưa có quyết định BE/BA/DB để bổ sung API hoặc seed service. | Script chưa thể tạo tài khoản mới end-to-end |
| Existing seed | `LocalQaSeed` chỉ chạy khi profile chính xác `local`, opt-in, DB rỗng hoặc đúng toàn bộ actors; tạo fixed QA identities và không là demo-safe incremental migration. | Không có phê duyệt đổi profile hoặc áp dụng local seed lên demo DB. | Không thể reuse trên EC2 demo |
| API scenarios | Transfer API có thể tạo transfer/ledger/fraud/audit thật nếu caller đã có tài khoản hợp lệ, session/CSRF, OTP/step-up và limit. Approval mutation cần flow/quyền maker-checker. | Chưa có account/customer seed và API credentials; chưa chạy. | Chỉ lập được scenario conditional |
| Advisory `Rule + SystemOne` | Local OpenAPI không khai báo advisory contract; prior deployment evidence chỉ thấy class literal path và unauthenticated 401. Repo review chưa chứng minh SystemOne adapter, payload, auth, or Rule seeding. | Chưa có owner-approved contract or runtime evidence. | Không tạo API script/payload advisory đoán định |

## 3. Kết quả và phương án an toàn

Không tạo SQL/script mới vì không thể đáp ứng ràng buộc “đúng schema và đồng bộ 100%” bằng SQL trực tiếp trong khi thiếu SELECT hiện trạng và provisioning contract. Không có RDS/API mutation.

Phương án thực thi an toàn cần một backend-owned demo seed command/service với explicit demo opt-in, uniqueness checks thay vì overwrite, Argon2 password hashing, PII AES encryption + HMAC account index, account/ledger opening balance được ghi qua account/ledger owner, và cleanup không xóa customer data. Sau seed, API smoke dùng session/CSRF/OTP theo runtime để tạo transfers; HIGH_FREQUENCY scenario có 6 intent trong 600 giây, mỗi transfer dưới $10M step-up và total dưới configured daily limit. Approval chỉ thêm nếu supported maker/checker API/permissions xác minh. Advisory/SystemOne chờ API contract/adapter xác nhận.

Cần BE/BA/DB chốt phương thức provision được phép (backend seeder/API), phân biệt opening balance tạo ledger record, tên người dùng demo/credential distribution, và advisory SystemOne contract. Sau đó mới lập file runnable artifacts, test trên disposable DB, trình plan đầy đủ (usernames/password delivery, số dư/account numbers, transaction cases) để người dùng duyệt trước lần chạy trên RDS.

## 4. Đối chiếu

| Đầu ra | Kết quả | Trạng thái |
|---|---|---|
| Flyway/schema/docs review | Đã đọc V2, V5, V8, V21, V27 và source seed/password encoder; các trường mật mã và owner constraints làm SQL trực tiếp không an toàn | Pass — source review |
| Trình SQL + API script chạy trên EC2 | Không tạo bởi thiếu flow customer provisioning, không có DB snapshot, advisory contract/SystemOne chưa rõ | Blocked |
| Ghi dữ liệu RDS / gọi API mutation | Không thực hiện | Chưa chạy — cần artifact + kế hoạch được duyệt |
| `demo_admin` | Không đụng tới; không kiểm tra tồn tại/trạng thái vì user cho bỏ qua SELECT | Chưa xác minh |

## 5. Tài liệu và review

| Hạng mục | Kết quả |
|---|---|
| Docs/Tracker/GAP | FE-REL-03 tiếp tục mở; giữ GAP-01/07/11 mở. Không tự cập nhật contract/schema nghiệp vụ chưa được owner chốt |
| Review/approval | User đã cho bỏ qua SELECT, chưa duyệt kế hoạch ghi RDS và chưa duyệt bypass SQL trực tiếp |
| Local skill install | Sau khi người dùng chọn tiếp tục SELECT-only, `rds-oss` skill được cài trong `.agents/skills/rds-oss`; không có DB credentials/secret nào được đọc. User sau đó bỏ qua SELECT, nên không truy vấn database |

## 6. Kết quả lần chạy

Dừng trước khi sinh artifacts không đúng nghiệp vụ. Tiếp tục được khi có phương án seed/service do backend sở hữu và contract/API cho customer/account provisioning và advisory SystemOne, hoặc khi người dùng chấp thuận rõ phương án khác sau khi BE/DB xác nhận invariants. Chưa thực thi, chưa cấp credential demo, chưa tạo giao dịch, cờ fraud, approval, advisory assessment hay audit event.