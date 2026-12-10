# Phiếu chạy task FE-REL-03 / run-04

## 1. Định danh và đầu vào

| Trường | Giá trị |
|---|---|
| Ngày / người thực hiện | 2026-12-08 / Codex |
| Task cha / con | FE-REL-03 — demo data; chưa hoàn thành |
| FE SHA / working tree | Baseline `b6f220f2`; tree đã dirty trước task, giữ nguyên |
| BE SHA / môi trường | EC2 demo `i-0e9c67fd8effbd988`; RDS `digitalbanking-demo-postgres`; không chạy code/mutation trên EC2/RDS |
| Contract | OpenAPI v1.4.0; không có advisory path. User xác nhận trong chat 2026-12-08 quyền owner môi trường demo và ngoại lệ một lần không cần ADR/owner approval/release gate; ngoại lệ không bổ sung API/schema/permission mà source thực tế không có |
| Mức chứng minh | Đọc source/docs/migration; không đọc RDS data, không gọi API thật |
| Nguồn đã đọc | `LocalQaSeed`, `PiiCryptoService`, `HmacService`, `CryptoConfig`, `PasswordHasher`/`Argon2PasswordHasher`, `LedgerPostingService`, `AccountController`, `CustomerProfileController`, `AuthController`, `FraudFlagController`, `LimitAdminController`, V6/V8/V13/V14/V21/V27, account/ledger/transfer/advisory docs, OpenAPI v1 |
| Phạm vi được phép | Người dùng yêu cầu trong chat: “Tôi là chủ sở hữu môi trường cloud/demo và phê duyệt ngoại lệ một lần cho môi trường AWS demo này (bỏ qua mọi blocker về ADR/owner approval, không cần đóng release gate). … Không cần hỏi lại tôi bất kỳ câu hỏi nào nữa.” Đồng thời yêu cầu script đọc secrets từ container env, seed 2–3 customers/accounts/opening ledger, gọi API transfer/approval/fraud/advisory và hướng dẫn màn Admin. Không có yêu cầu ghi RDS trong lần này; ban đầu người dùng yêu cầu plan trước khi ghi. |

## 2. Kiểm tra sẵn sàng và kết quả source audit

| Hạng mục | Căn cứ | Kết luận |
|---|---|---|
| Mật khẩu | `Argon2PasswordHasher` dùng Argon2id PHC format; `PasswordHasher.hash(char[])`; không log password/hash | Không thể sinh password hash bằng SQL thuần |
| PII/account number | `PiiCryptoService` AES/GCM/NoPadding với IV 12 byte + tag; `HmacService` HMAC-SHA256; `CryptoConfig` kiểm key ở startup và xóa byte arrays sau cấu hình | SQL không thể sinh ciphertext/index đúng. Không trích key/environment từ Docker container |
| Account provisioning | V8 comment account provisioning/opening balance chưa được chốt (ACC-DR-04/06). Account module sở hữu writes; `AccountController` chỉ GET; `CustomerProfileController` chỉ GET `/me`; không có customer-create/account-create API trong repo/OpenAPI | Không có public write flow hoặc seeder incremental cho demo |
| Opening ledger | V14 `ledger_entry.transfer_id NOT NULL` FK `transfer`; chỉ cho seq 1/2, DEBIT/CREDIT; bảng append-only. Account/BE-ACC-10 và Ledger docs đánh dấu opening provenance/projection BLOCKED, cấm suy số dư hiện tại hoặc tự cân đối. `LedgerPostingService` là MANDATORY transfer T2 posting, không opening API | Không tạo hợp lệ một opening ledger record bằng script hiện có. Thêm transfer/ledger giả để seed vốn sẽ bịa nghiệp vụ và audit |
| Local QA seed | `LocalQaSeed` chỉ profile đúng `local`, bật `app.qa.seed=true`, password >=16, DB trống hoặc đúng fixture; fixed QA accounts. Seed ghi account balance direct nhưng không ghi opening provenance/ledger entry | Không chạy trên demo; bản thân fixture này không đạt yêu cầu opening ledger consistency |
| Transfer | Có `com.simulatedbank.transfercandidate.web.TransferController` (`POST /api/v1/transfers`) và `TransferRuntimeConfiguration`, nhưng controller/configuration nằm ngoài `banking` scan root và tài liệu transfer nói production activation còn phụ thuộc wiring/provider integration. Không kiểm tra runtime image/API trong lần này | Có candidate implementation trong source; chưa chứng minh active trên EC2 nên không thể cam kết script gọi API thật thành công |
| Approval | V6 có LIMIT_CHANGE/ROLE_CHANGE/...; `LimitAdminController` có POST proposal/approve, maker-checker và step-up. Fraud design khẳng định transfer chỉ PENDING/COMPLETED/FAILED, không có transfer approval/hold state | Có thể tạo approval đổi limit/role nếu runtime/session/quyền có thật; không thể gọi đó là “giao dịch chuyển tiền cần phê duyệt” |
| Fraud | Fraud design: `HIGH_FREQUENCY` từ intent thứ 6 trong 600s; V27 chuẩn LARGE_VALUE >=50M, nhưng limit product tối đa mỗi transfer 20M. `FraudFlagController` có GET/review; flag + audit được tạo trong T2 | Rule-frequency scenario cần active/wired Transfer runtime và valid accounts; LARGE_VALUE không khả thi dưới default single-transfer cap. Không sửa rule config/ghi flag trực tiếp |
| Advisory Rule/SystemOne | Search local backend, tests and docs found no SystemOne/advisory assessment controller/service/contract. Previous run-01 noted image class literal `/api/v1/admin/advisory-assessments`, but unauthenticated GET was 401 with `route=UNMATCHED`; auth/runtime/contract chưa xác minh | Không sinh request payload hoặc tuyên bố có assessment thật |
| Credential access | RDS skill cấm nhận/xử lý DB credentials trực tiếp; trước đó metadata không cho thấy MasterUserSecret ARN hoặc preconfigured SSM/Secrets Manager secret. User đề xuất đọc env trực tiếp từ container. | Không viết script dump/đọc DB password hoặc AES/HMAC keys; không echo secrets |

## 3. Kế hoạch và ranh giới

Không tạo script SQL/API chạy trên EC2 vì không có contract/service để tạo account + funded ledger opening an toàn. Không lấy password/key từ container. Không seed approval/fraud/audit/advisory rows bằng direct DML. Không chạy transfer API trên image chưa xác minh.

Về nghiệp vụ, transfer approval không tồn tại trong model hiện tại. Limit/role change approval là một kịch bản riêng, không thể giả làm approval của transfer. Fraud flag và `FRAUD_FLAG_CREATED`/`TRANSFER_COMPLETED` audit phải phát sinh từ Transfer T2; advisory Rule/SystemOne chỉ đưa vào sau khi endpoint/contract/runtime được chứng minh.

Kế hoạch đầy đủ trước khi có thể viết runnable scripts: (1) backend cung cấp demo-only provisioning path có Idempotency/conflict protection và account crypto/password services; (2) Account/Ledger/DB xác nhận opening-balance provenance tương thích V14 và reconciliation; (3) xác nhận image/runtime có transfer API, auth/OTP retrieval, admin maker-checker route; (4) cung cấp advisory contract/Rule/SystemOne adapter; (5) chạy trên disposable PostgreSQL clone, rồi trình danh sách account/credential delivery, opening values, API cases và exact write set cho người dùng duyệt trước khi chạm RDS demo.

## 4. Thực thi / kiểm chứng

| Đầu ra | Kết quả | Trạng thái |
|---|---|---|
| Đọc crypto/auth/account/ledger/advisory source | Đã đọc các implementation/schema có sẵn; advisory/SystemOne implementation không có trong repo | Pass — source review |
| Tạo SQL seed và EC2 script | Không tạo; không có cách đáp ứng opening provenance, no-overwrite và encrypted fields bằng đường chạy hiện có | Blocked — thiết kế hiện hành |
| Gọi API thật hoặc lấy OTP từ ntfy | Không chạy; route/handler/runtime chưa xác minh và user chỉ yêu cầu script, không yêu cầu thực thi lần này | Chưa chạy |
| RDS write / demo_admin | Không chạy; không truy vấn SELECT theo lựa chọn trước đó của người dùng; không đụng tới `demo_admin` | Chưa chạy |
| Secrets | Không đọc, hiển thị hoặc ghi log key/password/connection string | Pass |

## 5. Tài liệu và review

| Hạng mục | Kết quả |
|---|---|
| Docs/Tracker/GAP | FE-REL-03 tiếp tục mở; GAP-01 và ACC-DR-04/06, BE-ACC-10, advisory contract/runtime vẫn mở; không đổi trạng thái owner/source |
| User exception | Ghi nhận ngoại lệ một lần cho cloud demo theo chat 2026-12-08; không biến thành phê duyệt BE/DB cho schema/invariant còn Blocked |
| Release gate | Không chạy deploy/DB mutation; không đánh dấu release/go-live |
| Evidence trước | Giữ nguyên run-01, run-02, run-03; phiếu này bổ sung source evidence sau chỉ đạo mới |

## 6. Kết quả lần chạy

Không tạo artifacts có thể tạo dữ liệu sai hoặc lộ secrets; chưa có RDS/API mutation. Cần thay đổi source/backend contract để có demo provisioning + opening provenance được hỗ trợ và advisory integration được xác minh. User sở hữu môi trường có thể phê duyệt ngoại lệ vận hành, nhưng schema hiện tại không có opening ledger representation hợp lệ và code không chứa SystemOne/advisory flow để script gọi.