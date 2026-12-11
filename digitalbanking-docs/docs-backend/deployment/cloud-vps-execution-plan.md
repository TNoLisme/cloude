# Cloud VPS Execution Plan cho Đạt

> **Hồ sơ lịch sử — không dùng làm trạng thái main hiện hành.** Giữ quyết định, kế hoạch, blocker và kết quả theo ngày/commit của lần gốc; các phần đã được code mới thay thế không còn là yêu cầu/chờ triển khai hiện tại. Từ12/12/2026 đọc [bản hiện hành](../../reconciliation/current-state.md) và [danh mục đối chiếu](../../reconciliation/document-register.md).

> **Mã:** BE-CLOUD-EXEC-01  
> **Ngày:** 30/11/2026  
> **Trạng thái:** Ready for execution  
> **Người thực hiện:** Đạt  
> **Source decision:** `digitalbanking-docs/docs-common/12. Cloud Deployment & Runbook.md`  
> **Phạm vi:** Option A — Single VPS Self-managed, ưu tiên free/low-cost VM trong thời gian demo

## 1. Mục tiêu thực thi

Dựng Option A — Single VPS Self-managed cho Digital Banking MVP trên một máy Cloud/VPS có thể truy cập qua HTTPS, dùng dữ liệu synthetic và chạy được Backend, Frontend, PostgreSQL 16, Nginx, migration, backup/restore và smoke test.

Ưu tiên triển khai:

1. Chi phí bằng `0` nếu có free VM đủ tài nguyên và quota.
2. Nếu free VM không đủ, dùng VPS giá thấp trong thời gian demo.
3. Không dùng AWS RDS/managed services làm đường triển khai này.
4. AWS Managed Core giữ trong docs như phương án managed/fallback, không nằm trong execution plan này.

## 2. Kiến trúc thực thi

```text
Browser
  -> DNS
  -> Nginx :443
       -> Frontend static files
       -> /api/v1 -> Spring Boot container :8080
                        -> PostgreSQL 16 container :5432
                        -> simulator adapters nếu được phép

PostgreSQL
  -> pg_dump
  -> checksum
  -> age encryption
  -> storage ngoài VM nếu có
```

### Public ports

| Port | Public | Quy tắc |
|---:|---|---|
| `80/tcp` | Có | ACME challenge và redirect HTTPS |
| `443/tcp` | Có | Nginx |
| `22/tcp` | Hạn chế | Chỉ IP quản trị; đóng nếu provider có console/SSM |
| `8080/tcp` | Không | Backend chỉ loopback/private network |
| `5432/tcp` | Không | PostgreSQL chỉ Docker network/loopback |

## 3. Điều kiện đầu vào

Đạt cần có:

- Quyền tạo/quản lý một VM hoặc VPS.
- Quyền đăng nhập provider console/SSH.
- Domain hoặc subdomain để trỏ DNS.
- Source revision cần deploy.
- FE/BE commit SHA.
- Quyền đọc `digitalbanking-backend/` và `digitalbanking-frontend/`.
- Docker Engine và Docker Compose plugin trên máy local hoặc VM.
- PostgreSQL 16 image.
- `age` hoặc công cụ encryption đã được cài và pin version.

Không đưa vào plan:

- AWS access key.
- Password thật.
- OTP thật.
- PII thật.
- Full account number.
- Secret trong Git hoặc tài liệu evidence.

Không xử lý trong execution plan:

- Sửa nghiệp vụ transfer/fraud/notification/audit.
- Sửa UI feature ngoài deployment smoke.
- Đóng task M4/M5/M6 thay cho owner feature.
- Claim toàn bộ D1–D5 nếu chưa chạy đúng môi trường.
- Claim commercial production readiness.
## 4. Phase 0 — Chọn VM free/low-cost

### 4.1. Tiêu chí bắt buộc

Chọn VM chỉ khi đạt tất cả:

- x86_64; ARM64 chỉ dùng sau khi toàn bộ image/dependency pass ARM64.
- Tối thiểu 2 vCPU và 4 GB RAM cho Backend + PostgreSQL + Nginx.
- Tối thiểu 40 GB persistent disk.
- Public IPv4 hoặc DNS target ổn định.
- Firewall/security group.
- Outbound Internet.
- Có thể giữ resource tới demo.
- Có thể tạo backup ngoài VM.
- Có thể rebuild VM hoặc tạo VM thay thế.

### 4.2. Thứ tự kiểm tra

1. Kiểm tra free quota/provider credit.
2. Kiểm tra region còn capacity.
3. Kiểm tra CPU architecture.
4. Kiểm tra RAM/disk/network.
5. Kiểm tra billing alert hoặc quota alert.
6. Ghi provider, region, plan, quota, expiry và expected cost vào evidence.

### 4.3. Quyết định fallback

```text
Free x86_64 VM đủ 2 vCPU/4 GB/40 GB
  -> dùng free VM

Free VM không đủ tài nguyên hoặc sai architecture
  -> dùng VPS giá thấp x86_64

Không có backup ngoài VM
  -> NO-GO, không deploy dữ liệu demo
```

Google Cloud `e2-micro` Free Tier không phải baseline vì tài nguyên quá nhỏ cho Backend + PostgreSQL + Nginx + Frontend. Oracle Always Free chỉ dùng sau khi kiểm tra capacity và ARM64 compatibility. AWS credits chỉ là cost offset, không coi là miễn phí vĩnh viễn.

## 5. Phase 1 — Provision VM

### 5.1. Tạo VM

- Dùng Ubuntu LTS.
- Dùng x86_64.
- Gán public IP.
- Tạo firewall.
- Mở `80`, `443` và `22` từ IP quản trị nếu cần.
- Không mở `8080`.
- Không mở `5432`.

### 5.2. Tạo user vận hành

```bash
sudo adduser deploy
sudo usermod -aG sudo deploy
```

Cấu hình SSH key nếu dùng SSH:

```bash
install -d -m 700 /home/deploy/.ssh
# Chép authorized_keys qua provider console hoặc kênh quản trị an toàn.
chmod 600 /home/deploy/.ssh/authorized_keys
chown -R deploy:deploy /home/deploy/.ssh
```

Sau khi kiểm tra key login thành công:

- Disable password login.
- Disable root login.
- Giữ `22/tcp` chỉ cho IP quản trị.
- Nếu provider có Session Manager/console tương đương, đóng `22/tcp` sau khi xác nhận console hoạt động.

### 5.3. Cập nhật OS và cài Docker

```bash
sudo apt-get update
sudo apt-get upgrade -y
sudo apt-get install -y ca-certificates curl git nginx certbot python3-certbot-nginx age rsync
```

Cài Docker theo tài liệu chính thức của Ubuntu/provider. Sau khi cài:

```bash
docker --version
docker compose version
sudo systemctl enable --now docker
sudo usermod -aG docker deploy
```

Đăng nhập lại user `deploy`, sau đó kiểm tra:

```bash
docker run --rm hello-world
docker compose version
```

Ghi Docker/Compose/OS version vào evidence.

## 6. Phase 2 — Chuẩn bị source và release

### 6.1. Chốt revision

Ghi:

- Git commit SHA.
- FE commit SHA.
- BE commit SHA.
- OpenAPI version/hash.
- Migration version hiện tại: `V26`.
- Node version: `22.14.0`.
- pnpm version: `10.34.9`.
- Java version: `21`.

Không deploy working tree không rõ revision.

### 6.2. Backend check

Trên máy có Backend source:

```powershell
cd D:\work\Xgame\XCreative\yuiyL\cloude\digitalbanking-backend
.\gradlew clean check
```

Nếu PowerShell không chạy wrapper do tên file, dùng wrapper command đúng theo repository. Ghi exit code và test report.

### 6.3. Frontend check

```powershell
cd D:\work\Xgame\XCreative\yuiyL\cloude\digitalbanking-frontend
pnpm install --frozen-lockfile
pnpm check
pnpm build
```

Artifact cần ghi:

- FE SHA.
- Node/pnpm version.
- Build command.
- Output directory, thường là `dist/`.
- Checksum artifact.

### 6.4. Backend image

Build image từ commit đã chốt:

```bash
docker build -t digitalbanking-backend:<BE_SHA> digitalbanking-backend
docker image inspect digitalbanking-backend:<BE_SHA>
docker image save digitalbanking-backend:<BE_SHA> | sha256sum
```

Không dùng `latest` hoặc `0.1.0-SNAPSHOT` làm release identity.

Cách chuyển image lên VM:

- Registry private đã được chốt; hoặc
- `docker save`/`rsync` qua kênh quản trị an toàn.

Ghi image SHA/digest.

## 7. Phase 3 — Cấu hình secrets

Tạo secrets riêng cho Cloud:

- `DB_APP_PASSWORD`.
- `DB_MIGRATION_PASSWORD`.
- `POSTGRES_SUPERUSER_PASSWORD`.
- `APP_PII_AES_KEY_BASE64`.
- `APP_HMAC_KEY_BASE64`.

Sinh key mới:

```bash
openssl rand -base64 32
openssl rand -base64 32
```

Hai crypto key phải khác nhau.

Tạo file ngoài repository:

```bash
sudo install -d -m 700 /etc/digitalbanking/secrets
sudo install -m 600 /dev/null /etc/digitalbanking/secrets/cloud.env
sudo chown -R deploy:deploy /etc/digitalbanking/secrets
```

Điền giá trị bằng kênh an toàn. Không paste secret vào terminal log hoặc evidence.

Required profile:

```dotenv
SPRING_PROFILES_ACTIVE=demo
APP_ENVIRONMENT=demo
APP_VERSION=<BE_SHA>
APP_CORS_ALLOWED_ORIGINS=https://<domain>
APP_COOKIE_SECURE=true
DB_APP_USER=banking_app
DB_MIGRATION_USER=banking_migrator
DB_NAME=digital_banking
DB_HOST=postgres
DB_PORT=5432
```

## 8. Phase 4 — Chuẩn bị Docker Compose Cloud

Không dùng nguyên `compose.yaml` local nếu file có:

- local profile mặc định;
- local passwords;
- sample crypto key;
- public/loopback DB mapping không phù hợp;
- mutable image tag.

Tạo compose override Cloud:

```yaml
services:
  backend:
    image: digitalbanking-backend:<BE_SHA>
    env_file:
      - /etc/digitalbanking/secrets/cloud.env
    environment:
      SPRING_PROFILES_ACTIVE: demo
      APP_ENVIRONMENT: demo
      APP_VERSION: <BE_SHA>
      DB_HOST: postgres
      DB_PORT: 5432
    ports:
      - "127.0.0.1:18080:8080"

  postgres:
    ports: []
```

Quy tắc:

- PostgreSQL chỉ trong Docker network.
- Backend chỉ bind loopback.
- Nginx proxy tới `127.0.0.1:18080`.
- Flyway tự chạy khi Backend start bằng `banking_migrator`.
- Runtime dùng `banking_app`.
- Migration phải đạt `V26`.

Kiểm tra trước khi start:

```bash
docker compose --env-file /etc/digitalbanking/secrets/cloud.env config
```

Không để output config chứa secret trong evidence.

## 9. Phase 5 — Deploy PostgreSQL và Backend

Tạo thư mục release:

```bash
sudo mkdir -p /opt/digitalbanking/releases/<BE_SHA>
sudo chown -R deploy:deploy /opt/digitalbanking
```

Copy source/config/image vào release directory. Start:

```bash
cd /opt/digitalbanking/releases/<BE_SHA>
docker compose --env-file /etc/digitalbanking/secrets/cloud.env up -d postgres backend
docker compose ps
docker compose logs --no-color --tail=200 postgres backend
```

Kiểm tra:

```bash
curl -fsS http://127.0.0.1:18080/actuator/health
```

Kỳ vọng:

```json
{"status":"UP"}
```

Kiểm tra Flyway:

```bash
docker compose exec -T postgres psql \
  -U "$DB_MIGRATION_USER" \
  -d "$DB_NAME" \
  -c "select version, success from banking.flyway_schema_history order by installed_rank desc limit 3;"
```

Kỳ vọng migration cuối là `V26`, `success = t`.

Kiểm tra role:

- `banking_app` không có DDL privilege.
- `banking_migrator` chạy được Flyway.
- `recipient_lookup_quota` tồn tại.
- `banking_app` có quyền runtime cần thiết.

Không chạy `DROP`, `TRUNCATE`, bulk `DELETE` trên database Cloud.

## 10. Phase 6 — Deploy Frontend và Nginx

Build trên máy local/CI:

```powershell
cd D:\work\Xgame\XCreative\yuiyL\cloude\digitalbanking-frontend
pnpm install --frozen-lockfile
pnpm check
pnpm build
```

Copy output:

```bash
sudo mkdir -p /var/www/digitalbanking/releases/<FE_SHA>
sudo rsync -a --delete dist/ /var/www/digitalbanking/releases/<FE_SHA>/
sudo ln -sfn /var/www/digitalbanking/releases/<FE_SHA> /var/www/digitalbanking/current
```

Nginx phải:

- phục vụ `/var/www/digitalbanking/current`;
- dùng `try_files $uri $uri/ /index.html`;
- proxy `/api/v1/` tới Backend;
- không fallback API 404 về HTML;
- không cache HTML dài hạn;
- chỉ cache hashed assets dài hạn;
- thêm HSTS sau khi HTTPS ổn định;
- chặn metrics/actuator ngoài health được phép.

Kiểm tra:

```bash
sudo nginx -t
sudo systemctl reload nginx
curl -fsSI https://<domain>/
curl -fsSI https://<domain>/customer/history
curl -fsS https://<domain>/api/v1/health
```

## 11. Phase 7 — DNS và TLS

1. Tạo A record trỏ tới VM public IP.
2. Chờ DNS propagation.
3. Kiểm tra bằng resolver độc lập.
4. Cấp certificate:

```bash
sudo certbot --nginx -d <domain> --redirect
sudo certbot renew --dry-run
```

5. Kiểm tra:

- TLS 1.2/1.3.
- HTTP redirect `301`.
- Certificate hostname/expiry.
- HSTS.
- Cookie `Secure; HttpOnly; SameSite=Strict; Path=/`.
- `APP_CORS_ALLOWED_ORIGINS=https://<domain>`.

## 12. Phase 8 — Synthetic seed

Không bật local-only QA seed trên Cloud nếu seed yêu cầu profile `local`.

Dùng fixture/script synthetic đã được duyệt để tạo:

- Customer.
- Operations.
- Auditor.
- Admin.
- Maker/checker.
- Accounts.
- Transfer reference.
- Fraud flag.
- Audit data.

Ghi seed version và fixture ID. Không ghi password/OTP vào evidence.

Sau seed:

- Login.
- Account read.
- History read.
- Recipient resolve.
- Transfer smoke.
- Audit read/export.

## 13. Phase 9 — Backup và restore

Backup:

```bash
export BACKUP_FILE="/opt/digitalbanking/backups/digital_banking_$(date -u +%Y%m%dT%H%M%SZ).dump"
pg_dump --format=custom --no-owner --no-acl --schema=banking \
  --file="$BACKUP_FILE" "$DATABASE_URL"
sha256sum "$BACKUP_FILE" > "$BACKUP_FILE.sha256"
age -r "$BACKUP_AGE_RECIPIENT" -o "$BACKUP_FILE.age" "$BACKUP_FILE"
sha256sum "$BACKUP_FILE.age" > "$BACKUP_FILE.age.sha256"
```

- Upload encrypted backup tới storage ngoài VM.
- Không overwrite backup.
- Không giữ backup duy nhất trên VM.
- Ghi timestamp/checksum/key ID.
- Restore vào DB cô lập.
- Chạy Flyway validation tới `V26`.
- Kiểm balance, ledger, audit chain và recipient quota.
- Ghi thời gian restore.

## 14. Phase 10 — Smoke và evidence

Smoke tối thiểu:

1. HTTPS.
2. Frontend assets.
3. SPA deep-link.
4. Login/password/OTP.
5. Reload session.
6. Account read/masking.
7. History.
8. Recipient resolve.
9. Transfer synthetic.
10. Step-up `428` nếu fixture đủ điều kiện.
11. Idempotency replay.
12. Audit search/export.
13. Fraud read.
14. Logout.
15. Unauthorized URL/API `403`.
16. Backend/PostgreSQL không public.
17. Backup/restore.

Evidence phải ghi:

- Provider/region/plan.
- FE SHA.
- BE SHA.
- OpenAPI version/hash.
- Migration `V26`.
- Image digest.
- Tool versions.
- Commands/exit code.
- Health/smoke output.
- Backup checksum/restore result.
- Known limitations.

## 15. Failure handling

| Lỗi | Xử lý |
|---|---|
| VM không đủ RAM/disk | Dừng deploy, tăng plan hoặc đổi provider |
| Backend `DOWN` | Kiểm secrets/DB/log; không mở public DB |
| Migration fail | Dừng traffic; không sửa migration đã chạy |
| Flyway không tới V26 | `NO-GO`; kiểm database chain/role |
| Nginx `502` | Kiểm Backend loopback/health/proxy path |
| TLS fail | Không disable HTTPS; kiểm DNS/ACME/certificate |
| Backup fail | `NO-GO`; không coi backup là evidence |
| Restore fail | Giữ isolated target; không nhận traffic |
| Disk full | Giữ audit/evidence; rotate log được duyệt, không xóa ledger/audit |
| Cost/quota hết | Stop deployment; giữ backup/evidence; chuyển fallback |

## 16. Definition of Done

- URL HTTPS hoạt động.
- Frontend load và deep-link hoạt động.
- Backend health `UP`.
- PostgreSQL không public.
- Flyway V26 pass.
- Role `banking_app`/`banking_migrator` pass.
- Nginx proxy `/api/v1` pass.
- Login/account/history smoke pass.
- Có recipient/transfer/audit smoke hoặc limitation rõ.
- Backup ngoài VM.
- Isolated restore pass.
- FE/BE SHA và OpenAPI hash ghi evidence.
- Runbook có thể chạy lại từ đầu.
- Known limitations không bị che giấu.

## 17. Handover cho Đạt

Đạt cập nhật sau mỗi phase:

```text
Phase:
Provider/region:
Source FE SHA:
Source BE SHA:
OpenAPI version/hash:
Migration version:
Command:
Exit code:
Expected:
Actual:
Evidence path:
Blocked/Fail reason:
Next action:
```

Không chuyển sang phase tiếp theo khi phase trước chưa có evidence hoặc đã ghi rõ `Blocked`.

## 18. Phạm vi không thuộc execution plan

- Sửa nghiệp vụ transfer/fraud/notification/audit.
- Sửa UI feature ngoài deployment smoke.
- Đóng các task M4/M5/M6 thay cho owner feature.
- Claim toàn bộ D1–D5 nếu chưa chạy đúng môi trường.
- Claim commercial production readiness.
