# QA riêng cho VP-01

Runner chuyển tiền từ Chrome qua BE thật và đối soát DB dùng [bộ QA VP-03](vp03/README.md).

Baseline: `audit-E2E@bdee2c9`, dữ liệu synthetic; bằng chứng [lượt 03/12/2026](<../../evidence/VP-01/2026-12-03-184921-bdee2c9/run.md>). Chạy từ root worktree `cloude-audit-E2E`. Các script cố định project **banking-qa-vp01**, không nhận URL DB tùy ý. Docker Engine/Compose, Python 3, Java 21, Node **22.14.0** và pnpm **10.34.9** là điều kiện chuẩn bị; chọn `JAVA_HOME`/`PATH` cho từng lệnh. Không đổi toolchain toàn máy.

## Dựng và reset

```sh
python3 'digitalbanking-docs/integration-e2e-audit/vu phuong/qa/stack.py' up
python3 'digitalbanking-docs/integration-e2e-audit/vu phuong/qa/stack.py' status
```

`up` build image riêng `cloude-vp01-backend:bdee2c9`, đợi health và 6 actor seed commit. Dùng PostgreSQL 16, mailbox và backend trong network/volume riêng. Cổng loopback: **18180 BE**, **15532 PostgreSQL**, **18181 mailbox**. Recovery/notification worker bật; profile `local`; business timezone `Asia/Ho_Chi_Minh`, DB UTC. Chỉ origin `http://127.0.0.1:5181` nằm trong allowlist.

Tên image/AppVersion là nhãn fixture VP-01, không tự checkout hoặc ghim source. Muốn tái lập đúng lượt cũ phải dùng revision `bdee2c9`; build trên HEAD mới cần run mới và manifest source/JAR/image thực tế. Phiên sửa VP-02 chỉ chạy Testcontainers, chưa thay image QA local hoặc chạy lại browser trên bản BE mới; chuẩn bị lại baseline khi tiếp tục VP-03.

Secret disposable được tạo một lần ngoài repo tại `~/.local/share/cloude-qa/vp01/secrets.json` (folder `0700`, file `0600`), gồm password QA, mailbox token, DB password và crypto keys. Đọc trực tiếp file local khi cần đăng nhập; không copy vào evidence/chat/git. Giữ file khi DB còn tồn tại: thay password/key rồi dùng volume cũ có thể làm seed hoặc đọc PII thất bại. `--env-file /dev/null` và env riêng ngăn nạp `.env` stack khác.

```sh
# Dừng container, giữ dữ liệu:
python3 'digitalbanking-docs/integration-e2e-audit/vu phuong/qa/stack.py' down
# Chỉ xóa DB/volume VP-01, cần nhập đúng tên project:
python3 'digitalbanking-docs/integration-e2e-audit/vu phuong/qa/stack.py' reset --confirm-reset=banking-qa-vp01
# Sau reset: up, rồi fixtures.mjs và các smoke bên dưới.
```

Lượt đã kiểm chứng thực hiện **up → reset → up**. Reset chỉ tác động project VP-01; không dùng `docker system prune`, không xóa volume chung. Nếu cổng/project đã có dữ liệu của người khác, dừng và phân môi trường trước; không tự reset. Artifact/image ID, JAR hash và source/lock/OpenAPI hashes trong manifest là bản thực chạy. Base image tag có thể thay đổi khi build ở máy/ngày khác: so lại digest và tạo run mới, không gán kết quả này cho image khác.

## Fixture và kiểm migration

Đặt `EVIDENCE_DIR` thành một folder run **mới** trước khi chạy; chỉ dùng shell variable của task. Không ghi đè artifact của lượt thất bại. Node dưới đây phải là 22.14.0.

```sh
node 'digitalbanking-docs/integration-e2e-audit/vu phuong/qa/fixtures.mjs' "$EVIDENCE_DIR/fixtures.json"
python3 'digitalbanking-docs/integration-e2e-audit/vu phuong/qa/validate-migration.py' "$EVIDENCE_DIR/migration-validation.log"
```

`LocalQaSeed` hiện có 6 actor, 2 customer và 2 account. `fixtures.mjs` là Account QA provisioning chạy bởi operator DB riêng, thêm `...0013` ACTIVE cho sender và `...0014` LOCKED cho receiver, số dư 0; dùng đúng AES-GCM/HMAC canonical. Không cung cấp API lifecycle giả hoặc đường ghi xuyên module trong ứng dụng. Script yêu cầu 6 actor đã seed, kiểm project label, upsert không ghi đè account, kiểm V26 và không có transfer. Sau khi đã chạy giao dịch, dùng task fixture phù hợp hoặc reset riêng; không suy snapshot mới từ baseline VP-01.

Sender `...0011` có opening balance synthetic **50M**; receiver `...0012` là 0. Hai cấu hình CUSTOMER **20M/lệnh, 50M/ngày** có sẵn từ `LocalQaSeed`, là fixture riêng dưới trần 50M/100M. `created_by/approved_by` là metadata seed có sẵn, **không phải evidence maker/checker đã chạy approval/audit**. Không coi đây là default 5M/20M hoặc bằng chứng provisioning production. VP-10/11/12 triển khai và kiểm riêng; không nới tất cả customer lên trần để vượt test.

## FE API thật và smoke

Từ `digitalbanking-frontend`, cài frozen lockfile, chạy `pnpm check`, rồi:

```sh
VITE_API_MODE=api VITE_ENABLE_MOCKS=false VITE_API_BASE_URL=/api/v1 API_PROXY_TARGET=http://127.0.0.1:18180 pnpm dev:api --port 5181
```

Mở [login QA](http://127.0.0.1:5181/login). Actor: `qa-sender`, `qa-receiver`, `qa-maker` (OPERATIONS), `qa-admin`, `qa-checker` (ADMIN + CHECKER), `qa-auditor`. Customer mapping và masked account trong [fixtures](<../../evidence/VP-01/2026-12-03-184921-bdee2c9/fixtures.json>).

Từ root, với FE đang chạy:

```sh
node 'digitalbanking-docs/integration-e2e-audit/vu phuong/qa/smoke.mjs' "$EVIDENCE_DIR"
# Cài Playwright 1.65.1 + Chromium ở runner/cache ngoài repo.
# VP01_PLAYWRIGHT_MODULE trỏ file index.mjs của package Playwright 1.65.1.
node 'digitalbanking-docs/integration-e2e-audit/vu phuong/qa/browser-smoke.mjs' "$EVIDENCE_DIR/browser"
VP01_NODE_BIN=$(command -v node) python3 'digitalbanking-docs/integration-e2e-audit/vu phuong/qa/manifest.py' "$EVIDENCE_DIR"
```

HTTP smoke đăng nhập 6 actor và logout, không gửi tiền; browser dùng profile mới, đăng nhập sender, OTP, accounts và reload; lưu ảnh trước nhập secret và sau khi OTP form đã biến mất. Không cài route mock. Nếu chạy nhiều lượt trong một phút, chờ quota thật hồi phục; không tắt limiter. Correlation phải đối chiếu log backend theo RUNBOOK trước khi đóng evidence.

QA này là **HTTP local**, cookie `Secure=false`; không thay HTTPS/DR/D5. Đầu vào thiếu và người cần nhận việc ở [readiness handoff](<../../evidence/VP-01/2026-12-03-184921-bdee2c9/readiness.md>). Chưa giao QA load/fault dùng chung; tạo project/DB riêng cho các lượt phá lỗi hoặc tải sau đó.
