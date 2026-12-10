# VP-09 · Restart JVM, scheduler và fencing

Runner chạy hai container Java21 từ JAR hiện tại trên **PostgreSQL16/DB synthetic riêng**, dùng Compose QA thật và SMS mô phỏng. Không gọi job từ code kiểm thử, không tạo API failure hook production. Mỗi lượt cần **private state/DB mới và output chưa tồn tại**. Đừng dùng lại state cũ để ghi đè evidence hoặc để cấu hình crypto khác đọc volume cũ.

Điều kiện local: Java21, Gradle cache, Docker Compose, psql, Python3 có requests, Node/Chrome và Playwright1.62.1 tại bundled runtime. Base image Java mặc định `cloude-vp01-backend:bdee2c9`; tag chỉ là lớp Java, JAR build mới mount read-only ở `/vp09/app.jar`. Cổng loopback dành riêng: A18190, B18192, PostgreSQL15534, SMS18191, proxy18193, FE5189. Không chiếm/dừng listener của task khác.

Từ root worktree:

```sh
# Dựng JAR bằng Java21 từ source được giao; xem VP-08 để chọn toolchain.
(cd digitalbanking-backend && JAVA_HOME=/Library/Java/JavaVirtualMachines/temurin-21.jdk/Contents/Home bash ./gradlew --offline --no-daemon --max-workers=1 bootJar)
VP09_STATE=$(mktemp -d /tmp/cloude-vp09.XXXXXX)
VP09_OUTPUT="$PWD/digitalbanking-docs/integration-e2e-audit/evidence/VP-09/<run-id>/process-01"
caffeinate -i python3 'digitalbanking-docs/integration-e2e-audit/vu phuong/qa/vp09/run.py' "$VP09_STATE" "$VP09_OUTPUT"
python3 'digitalbanking-docs/integration-e2e-audit/vu phuong/qa/vp09/validate.py' "$VP09_OUTPUT"
```

Hai lệnh phải exit0. Lưu stdout/stderr của runner vào file private/tmp; evidence chỉ gồm JSON/ảnh đã lọc. Mật khẩu/crypto/SMS token và env của JVM B ở state ngoài checkout với quyền0600. `result.json` giữ failure/cleanup; không xóa lượt lỗi. `process-*-sources.json` và manifest định danh bản script đã chạy.

## Các pha và seam

1. Seed từ `LocalQaSeed`, login OTP thật, DB application role banking_app. QA bật cả recovery và notification worker. `vp09` chứa trace test-only về state/epoch/owner/clientIP/DBclock, không lưu token/key/body; worker thực có owner UUID riêng. App restart policy của task là `no` để không bị Docker tự khởi động ngoài timeline.
2. Trigger test-only dừng UPDATE claim bằng advisory gate. Observer thấy T1 đã commit, rồi runner kill JVM A bằng SIGKILL, gỡ gate và khởi động hai JVM thật. Startup discovery/claim/process chỉ tạo một effect. Ca kế tiếp để B chạy sẵn, kill A sau T1 và chờ **polling60giây**, không restart B hoặc gọi job.
3. Gate cuối T2 kiểm ledger2/movement1 **trong transaction chưa commit**, rồi chặn tại audit C1. Pause JVM A, chấm dứt đúng PG connection đang chờ gate của task để rollback T2; giữ A pause đến khi B xử lý **lease120giây hết hạn tự nhiên**. Contract yêu cầu PENDING/MANUAL, không cho B nhận tiền mù. Cho A tiếp tục và kiểm không ghi tiền/terminal bằng fence cũ. Lời gọi stale epoch/token trực tiếp có suite PostgreSQL bổ trợ, không giả có endpoint gọi worker cũ.
4. Tạo metadata basis thiếu hoặc policy version khác reservation bằng BEFORE trigger trong T1, sau đó dừng direct claim có kiểm soát. Scheduler thật phải giữ MANUAL và phát incident. Không sửa ledger/status sau đó để làm recovery đạt. Read-error dùng REVOKE SELECT Ledger **chỉ trên DB task** rồi GRANT lại trong finally. Không bỏ constraint: amount reservation khác transfer bị composite FK từ chối trước T1 và không thích hợp làm fixture mismatch đã commit.
5. HTTP proxy loopback forward request thật từ Chrome, chờ201 và snapshot commit, kill JVM A rồi bỏ response tới FE. Khởi động lại A, replay đúng raw key/body/cookie/CSRF còn trong memory và kiểm exact201. Browser Unknown → đợi backend healthy → reload → GET reference thủ công; không tự POST, không tự bind/gỡ flag sau reload.

Chỉ tuổi intent QA được đặt lùi6phút lúc INSERT, theo seam của BE-INT-10; **không đổi** min age300s, lease120s, polling60s hoặc retry5lần/15phút/backoff. Observation bound90s/205s là giới hạn chờ của runner quanh lịch hiện có, không phải SLA sản phẩm mới. Có đoạn im lặng khoảng2–3phút để lease hết tự nhiên; `progress.json` và timeline ghi mốc thực.

## Bằng chứng và cleanup

`validate.py` đọc snapshot PostgreSQL độc lập, kiểm đúng hai ledger entries và account/amount/currency/balanceAfter, hai cột số dư bảo toàn/không âm, movement/usage/reservation/audit/outbox một lần và không có money effect cho MANUAL. Kiểm IP của B/claim count và incident từ log hai JVM. Unit/integration cases full-proof repair, partial ledger và malformed receipt ghi riêng trong báo cáo; không lấy object worker restart làm chứng minh restart JVM.

Runner dừng Vite/proxy, xóa hai container ứng dụng/SMS/DB/network **của project task**, giữ volume và private config cho điều tra. Cleanup không xóa volume dùng chung. Nếu runner bị chấm dứt ngoài finally, chỉ thao tác các tên project trong runtime.json/config.json; không chạy docker prune. Muốn chạy lại toàn bộ, tạo state/output mới.

Đây là HTTP local và SMS mô phỏng; không thay HTTPS/DR/D5 hoặc owner review. Không xuất HAR/storage dump, credentials, raw key/body/OTP; ảnh che input nhạy cảm.

Ca SIGKILL riêng ngay trước T2 commit dùng state/output mới:

```sh
caffeinate -i python3 'digitalbanking-docs/integration-e2e-audit/vu phuong/qa/vp09/run.py' "$VP09_STATE" "$VP09_OUTPUT" --crash-before-commit
python3 'digitalbanking-docs/integration-e2e-audit/vu phuong/qa/vp09/validate.py' "$VP09_OUTPUT"
```

Ca này gate audit cuối, SIGKILL JVM A rồi boot hai JVM thật, kiểm host PID thay đổi, T2 rollback, đợi lease tự hết và giữ PENDING/MANUAL/409. Nó bổ sung cho ca pause/resume của full runner. `--fixture-probe` chỉ kiểm T1 của metadata thiếu/lệch để phát hiện lỗi fixture nhanh; không thay full runner hoặc polling evidence. Policy mismatch chỉ được đặt khi recovery_t1_date đã có để giữ CHECK về cặp policy/date; không sửa constraint để chấp nhận fixture sai.
