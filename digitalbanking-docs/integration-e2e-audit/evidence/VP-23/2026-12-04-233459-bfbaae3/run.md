# VP-23 · Chốt phạm vi và xử lý các yêu cầu còn mở

Baseline `audit-E2E@bfbaae3`, worktree sạch lúc bắt đầu. 04/12/2026, Asia/Ho_Chi_Minh. Nguồn gồm AGENTS, VP-23, DECISIONS, BRD/SRS, API, Modules contract, Security, audit nhóm 01/04/07 và tracker FE. Kiểm tra trước quyết định mới nhất ở phạm vi role, trusted device, Account, Audit retention và CUSTOMER provisioning.

## BRL-003 và FR-005

Code cũ chỉ đặt thời hạn 10 phút cho mọi lần khóa. Lần thứ ba trong 24 giờ giờ đặt trạng thái `LOCKED` với `locked_until=NULL`. DB cập nhật counter, trạng thái và `auth_attempt` cùng transaction dưới khóa hàng user. Hai loại credential đang dùng chung policy là password và FIDO. Chỉ những transition khóa thật được đếm. Việc bị từ chối khi đã khóa hoặc khóa thử thách OTP được tách khỏi bộ đếm này. Sau khóa không tự hết hạn, password đúng tiếp tục trả 423 và không cấp challenge/session. Policy giữ mặc định 5 lỗi/10 phút và 3 lần khóa/24 giờ lăn, cấu hình được.

QA HTTP dùng một actor giả lập của VP-03. Fixture chuẩn bị counter ở 4 và đưa hạn khóa tạm về quá khứ để kiểm liền ba chuyển trạng thái qua entry login công khai. Có một transition lịch sử ngoài cửa sổ và một lần bị từ chối vì đang khóa. Hai lần đầu có `lockedUntil`, sau expiry nhập sai trở lại 401. Lần ba và lần thử tiếp bằng password đúng trả 423, không có `lockedUntil`. DB ghi đúng 3 lock transition còn trong cửa sổ và 0 challenge/session. Mỗi lần khóa mới có `AUTH_LOGIN_FAILED` và `AUTH_ACCOUNT_LOCKED` ở audit DB cùng correlation.

JUnit **121/121** đạt, gồm concurrency ở Identity, HTTP/PostgreSQL, FIDO và cấu hình. Lượt đầu có hai lỗi setup test. Snapshot mock còn giữ trạng thái LOCKED sau mở khóa và SQL fixture chạy ngoài transaction trên pool đặt auto-commit false. Đã sửa cả hai fixture và chạy lại cùng lệnh, không đổi hành vi sản phẩm để làm xanh.

[HTTP và audit](lockout-http.json) · [JUnit](backend-junit-summary.json).

```sh
GRADLE_USER_HOME=/tmp/vp10-gradle ./gradlew --offline --no-daemon --max-workers=2 test \
  --tests '*PasswordLoginServiceTest' --tests '*IdentityAuthPostgreSqlIntegrationTest' \
  --tests '*FidoLoginHttpIntegrationTest' --tests '*AppPropertiesTest'
node "$VP23_QA/lockout.mjs" "$QA_STATE" "$VP23_OUTPUT/lockout-http.json"
```

## Phạm vi còn phụ thuộc

| Mục | Căn cứ và tình trạng | Điều kiện tiếp tục |
|---|---|---|
| Auditor đọc hồ sơ và scope Operations | SRS §§4.2/8 mô tả Auditor đọc customer. DEC-INT-008, API §3.6 và seed chỉ cấp ACCOUNT_READ với AUDIT_READ/AUDIT_EXPORT. Operations/Admin có CUSTOMER_READ theo exact-ID single-bank. | Phiếu VP-23A chờ chọn cách đồng bộ quyền. Search phone và quyền PII theo OI-API-08/09. |
| Nguồn target role | VP-15 kiểm maker–checker bằng target cố định trong QA. OI-API-18 chưa chốt danh bạ hoặc API source dùng thật. | VP-23B chờ nguồn staff và phạm vi lookup. |
| Trusted devices | DEC-ID-008/009 giữ password + OTP và passcode fail-closed. DEC-ID-010 đã duyệt FIDO verification, còn enrollment/device proof/UI/RP origin ở môi trường đích. | VP-23C chờ quy trình provision được duyệt. FR-002/003 và AC-002 còn thiếu ca dương tính browser. |
| Account lifecycle | Đã có kiểm trạng thái Account khi transfer. ACC-DR-12 giữ ma trận ghi và trigger còn mở. Audit design có tên action, API chưa có operation/actor điều phối. | VP-23D chờ nguồn trigger, transition/actor và payload C2. VP-24 có thể kiểm quyền và masking hiện hành. |
| Audit retention/hold/manifest | Giữ 5 năm và archive sau 4 năm đã chốt. QA V27 thiếu cả ba bảng policy/hold/checkpoint. App role không có DELETE/TRUNCATE audit. Wire export M6 theo DEC-INT-025, thiết kế OI-AUD-12 yêu cầu thêm signed manifest. | VP-23E cần luồng approval, kho archive/anchor, quy tắc scope và contract manifest. AC-029 chưa đạt. |
| Hạn mức default lần đầu | VP-11 kiểm cấp 5M/20M bền qua fixture maker–checker. DEC-AUDIT-002 chốt mức tiền, còn lifecycle/backfill chưa có caller và quyền đã duyệt. | VP-23F nhận điều kiện, kiểm audit/rollback và no-overwrite khi có caller. |
| Inbox/kênh ngoài SMS | VP-20 kiểm SMS theo policy hiện hành. GAP-10 chưa có contract inbox hoặc kênh phát triển thêm. | VP-23G ghi phạm vi mở, phụ thuộc quyết định BA/FE/BE. |

Ba câu hỏi về Auditor, nguồn target role và đăng ký thiết bị đã gửi trong chat ngày 04/12/2026. Chưa có lựa chọn tại thời điểm ghi phiếu. Không ghi quyết định chuyên môn thay owner. Các hạng mục trên được tách thành [checklist theo owner và tiêu chí](<../../../vu phuong/tasks/VP-23-followups.md>). Phần D4/DR độc lập đi tiếp ở VP-24. VP-25 ghi các Must còn thiếu vào kết luận nghiệm thu.

[Catalog quyền, bảng và quyền purge từ QA](scope-catalog.json).
