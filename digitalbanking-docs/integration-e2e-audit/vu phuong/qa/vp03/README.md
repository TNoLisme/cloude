# VP-03 · Chrome smoke và đối soát DB

Chạy một lệnh chuyển **2.000,01 VND** trong QA tổng hợp từ `qa-sender` sang `qa-receiver`. Cả hai actor đăng nhập bằng OTP, mỗi actor có Chrome context riêng. Runner kiểm biên nhận, lịch sử DEBIT/CREDIT, logout và hậu điều kiện ở PostgreSQL. Mỗi lần chạy tạo thêm một giao dịch. `snapshot.sql` chỉ đọc.

## Dựng QA riêng từ checkout hiện tại

Cần Java 21, Gradle Wrapper của repo, Docker Compose, Node và Chrome đã cài. Lượt đầu dùng Node **24.18.0**, Chrome **152.0.7977.82** và runner ghim Playwright **1.62.1**. Dùng cache hoặc cài riêng Playwright đúng phiên bản ở ngoài repo. Dùng một thư mục riêng cho mỗi revision/stack và giữ nguyên thư mục đó nếu cần chạy lại cùng DB.

Từ root của repo:

```sh
VP03_QA="$PWD/digitalbanking-docs/integration-e2e-audit/vu phuong/qa/vp03"
VP03_STATE="$(mktemp -d /tmp/cloude-vp03.XXXXXX)"
VP03_OUTPUT="$PWD/digitalbanking-docs/integration-e2e-audit/evidence/VP-03/<run-id>"
mkdir -p "$VP03_OUTPUT"

(
  cd digitalbanking-backend
  bash ./gradlew --offline --no-daemon --max-workers=1 bootJar
)
# Gán tên hoặc ID image Java 21 local có java và wget.
# Lượt đầu dùng banking-audit-group00-backend:c1092cc làm lớp runtime.
# Compose chạy JAR mới bằng bind mount read-only tại /vp03/app.jar.
python3 "$VP03_QA/stack.py" up "$VP03_STATE" \
  --jar "$PWD/digitalbanking-backend/build/libs/digitalbanking-backend-0.1.0-SNAPSHOT.jar" \
  --image "$VP03_JAVA_IMAGE"
```

Gradle dựng JAR từ checkout. Bỏ `--offline` khi cần nạp dependency lần đầu. Compose dùng lại `compose.yaml` và `compose.qa.yaml` của BE. PostgreSQL, SMS và BE thuộc project riêng có tên trong `runtime.json`. Cổng loopback là BE **18190**, SMS **18191**, DB **15534**, FE **5189**. `config.json` chứa seed password và mailbox token, tạo ngoài repo với quyền 0600. Mỗi stack có DB/crypto key riêng. Nếu port bận, xác định tiến trình dùng port trước khi chạy tiếp.

Ở terminal FE, cài dependency theo lockfile nếu máy chưa có rồi chạy Vite API mode:

```sh
cd digitalbanking-frontend
VITE_API_MODE=api VITE_ENABLE_MOCKS=false VITE_API_BASE_URL=/api/v1 \
  API_PROXY_TARGET=http://127.0.0.1:18190 \
  node node_modules/vite/bin/vite.js --mode development --host 127.0.0.1 --port 5189 --strictPort
```

## Chạy runner và đọc kết quả

Từ terminal ở root, trỏ `VP03_PLAYWRIGHT_MODULE` vào đường dẫn đầy đủ đến `playwright/index.mjs` của phiên bản **1.62.1**:

```sh
VP03_PLAYWRIGHT_MODULE=/path/to/playwright/index.mjs \
  node "$VP03_QA/browser.mjs" "$VP03_STATE" "$VP03_OUTPUT/smoke-01"
```

Chọn thư mục con mới cho mỗi lần chạy. `result.json` ghi riêng `runner` và `business`. Exit **0** khi toàn bộ assertion đạt, **1** nếu có assertion Fail, **2** nếu lượt chưa thể hoàn tất do đầu vào hoặc lỗi runner. Thiếu UI đã biết như trường biên nhận VP-06 được ghi Fail, và runner vẫn tiếp tục history, logout và đối soát. Ảnh và JSON giữ mã hỗ trợ, status/Problem, reference và các trường tổng hợp cần thiết. OTP, cookie value, token CSRF và idempotency key chỉ được dùng trong runtime; tránh lưu HAR hoặc storage dump.

`db-before.json` và `db-after.json` chạy trong transaction read-only, giới hạn hai account và reference. Kiểm số dư và cặp ledger, movement, idempotency status, reservation, usage effect, audit C1 và outbox bằng correlation của giao dịch. Có thể chạy SQL riêng bằng `docker exec -i <project>-postgres-1 psql -qAtX -U postgres -d digital_banking -v ON_ERROR_STOP=1 -v source=<id> -v destination=<id> -v reference=<ref> < snapshot.sql`. Lấy project từ `runtime.json`, account ID và reference từ evidence QA. Để chụp trước thao tác, dùng `-v reference=` và giữ hai account ID.

Các task sau có thể tái dùng hàm `login(actor)`, `observe`, `capture` và `snapshot` trong runner. Với staff, thêm fixture demo đúng actor/route vào ca cần kiểm, gọi `login` để tạo context riêng, rồi thao tác qua entry point theo contract. Vẫn ghi mọi ca thiếu UI hoặc bị chặn theo [Runbook](../../../RUNBOOK.md).

Khi xong, dừng Vite bằng Ctrl+C và chạy:

```sh
python3 "$VP03_QA/stack.py" down "$VP03_STATE"
```

Lệnh dừng giữ volume riêng. Đầu ra trong [lượt VP-03 đầu tiên](../../../evidence/VP-03/2026-12-04-145514-952044a/run.md) mô tả mức chứng minh của smoke local. HTTPS, D1–D5 và các lỗi nghiệp vụ có lượt kiểm riêng.
