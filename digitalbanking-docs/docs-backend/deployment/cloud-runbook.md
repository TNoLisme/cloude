# Cloud Deployment Runbook

> **Mã:** BE-CLOUD-13  
> **Ngày:** 22/11/2026  
> **Trạng thái:** Proposed
> **Applies to:** Option B — AWS Managed Core
> **Source decision:** `digitalbanking-docs/docs-common/12. Cloud Deployment & Runbook.md`

## 1. Preconditions

- Release commit đã review.
- Artifact digest đã có.
- Provider resources đúng decision.
- DNS/TLS sẵn sàng.
- Secrets nạp qua kênh riêng.
- Backup pass checksum.
- Synthetic seed chuẩn bị.
- Không có migration đang chạy.

## 2. Start baseline

```bash
# Run in the managed deployment directory on EC2.
# CD reaches this host through SSH with strict known-hosts.
docker compose up -d --no-deps --no-build backend
docker compose ps
curl -fsS https://$DOMAIN/actuator/health
```

RDS is managed outside the local Compose project. Match the actual host Compose/env; the repo does not contain a complete cloud manifest. CD logs in to ECR with the host AWS CLI identity, pulls latest and retags it before starting backend. Neither Instance Profile nor Secrets Manager provisioning is defined by this workflow. The example above assumes the selected image has already been pulled/tagged; it is not a full deploy/rollback command.

## 3. Frontend deploy/update

1. Check actual Frontend package manager and build script from repository.
2. Build from reviewed FE commit.
3. Record build output, FE SHA and dependency lock version.
4. Theo workflow CD, sync dist lên S3_BUCKET_NAME và invalidate CLOUDFRONT_DISTRIBUTION_ID.
5. Kiểm asset/cache/deep-link và API origin/behavior của distribution thực tế; cấu hình này chưa đầy đủ trong repo.
6. Nginx release-directory/reload chỉ dùng nếu triển khai phương án VPS riêng, không giả thành CD S3/CloudFront.
7. Verify asset load, direct route/reload, `/api/v1` proxy, cookie flags and browser console.
8. Keep previous FE release directory for rollback.

Do not hard-code `pnpm build` unless actual Frontend repository defines that command.

## 4. Health checklist

- Nginx healthy.
- Backend healthy.
- PostgreSQL private endpoint reachable.
- Flyway current.
- `/actuator/health` `UP`.
- `/api/v1/health` đúng permission.
- Startup log không có error.

## 5. Restart

1. Stop routing tại Nginx.
2. Graceful shutdown Backend.
3. Chờ connection drain.
4. Start cùng immutable artifact.
5. Check health.
6. Run smoke.
7. Restore routing.

## 6. Backup

1. Freeze mutation nếu cần.
2. Run encrypted `pg_dump`.
3. Generate checksum.
4. Upload private object storage.
5. Verify download.
6. Write manifest.

## 7. Restore

Chỉ restore vào isolated target trước. Không restore đè shared DB khi chưa có approval và maintenance plan.

## 8. Incident actions

| Symptom | First action | Không làm |
|---|---|---|
| Backend `DOWN` | Stop routing, inspect safe logs, check DB/secret | Không mark transaction completed thủ công |
| DB unavailable | Stop mutation, check provider/network | Không retry vô hạn |
| Migration fail | Keep app out of traffic, preserve logs | Không sửa migration applied |
| TLS fail | Block HTTPS traffic, inspect certificate | Không disable TLS |
| Certificate renewal fail | Check systemd timer/log, DNS/challenge và expiry; chạy dry run trước reload | Không chờ certificate hết hạn |
| Disk full | Stop non-essential logs, preserve evidence | Không xóa audit/ledger |
| FE/BE mismatch | Revert incompatible artifact hoặc align contract | Không workaround response bằng FE |
| Backup fail | Mark release `NO-GO`, use verified alternative | Không coi backup chưa verify là evidence |

## 9. VM rebuild runbook

Kịch bản mất toàn bộ VM phải dùng resource mới hoặc snapshot đã được kiểm chứng:

1. Apply AWS Security Group/approved firewall rules; public ports only `80/443`.
2. Create replacement EC2 x86_64 instance and attach least-privilege Instance Profile.
3. Cấp đường SSH deployment/strict known-hosts theo workflow và network policy thực tế; SSM là lựa chọn quản trị riêng chưa có trong CD.
4. Install pinned Docker Engine/Compose versions.
5. Cấp runtime secrets qua kênh quản trị môi trường đã chọn; chỉ dùng Secrets Manager khi host thực sự có integration, không chép secret từ evidence.
6. Pull verified Backend image from ECR using Instance Profile.
7. Retrieve Frontend release artifact and configure Nginx/TLS; run `nginx -t`.
8. Connect private RDS or restore latest verified encrypted dump into PostgreSQL 16 isolated target.
9. Run Flyway/schema validation.
10. Start containers and health checks.
11. Restore synthetic seed only when required by acceptance scope.
12. Run smoke, DVT-005/DVT-006/DVT-009 and record elapsed time.
13. Switch DNS/routing only after approval.

Record actual rebuild duration against `RTO ≤ 30m`; if target misses, mark limitation and do not claim RTO compliance.

## 10. Stop

- Disable public routing.
- Stop application/worker.
- Keep PostgreSQL only khi retention yêu cầu.
- Preserve logs/evidence.
- Stop VM khi không cần để kiểm soát cost.
- Record resource state và restart command.

## V41 — PIN giao dịch (Demo/EC2)

CD trên main đồng bộ FE lên S3, invalidation CloudFront và deploy image BE qua ECR/EC2. Cấu hình PIN mặc định bật ngay trong image. Khi BE khởi động, Flyway áp V41 trên DB hiện tại. Theo dõi health và migration version 41, sau đó dùng session CUSTOMER gọi `GET /api/v1/auth/transaction-pin` qua route CloudFront để thấy 200, `enabled: true` và trạng thái PIN. Kiểm tra tầng proxy chuyển tiếp cookie, CSRF và `X-Transaction-Pin-Token` cho API chuyển tiền. Đợi invalidation xong rồi tải lại FE.

V41 seed PIN demo dùng chung `123456` cho CUSTOMER đang tồn tại theo DEC-TX-PIN-20261214. Chỉ dùng fixture tổng hợp để demo. Xác nhận SMS OTP và hạn mức 10 triệu/lệnh cho actor demo nếu chạy kịch bản Step-up. Cơ chế tắt khẩn cấp cần biến `APP_TRANSACTION_PIN_ENABLED=false` thực sự được truyền vào container. Nếu máy EC2 dùng Compose cũ, cập nhật mapping env của service backend trước khi recreate container. Giữ volume PostgreSQL khi triển khai và khi tắt tính năng.
