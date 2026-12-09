# FE-REL-V1-AI-ADVISORY / run-10 — Điều tra abort và history

## Định danh và phạm vi

Ngày 07/12/2026, Asia/Bangkok. HEAD nền `6b1ada9c5aa076f362df33dd015417579dd9f449`, working tree dirty từ nhiều phiên. Tiếp nối [run-09](run-09.md). QA synthetic; không thay timestamp, balance, threshold, DB, volume hoặc credentials. Không có phê duyệt production/merge.

## Điều tra browser

Instrumentation tạm ghi thời điểm start/timeout/cleanup/response và tên dependency đổi, không ghi giá trị; đã xóa khỏi source. Bốn lần review C4 bằng Chrome thật sau đăng nhập: HTTP 200 sau 2121,9; 2156,1; 2258,8; 1952,8 ms. UI mỗi lần hiện banner C4, không câu hỏi; chưa confirm transfer. Hai lần cleanup được quan sát khi bấm Sửa, sau 9698,3 và 27801,4 ms; không thấy timeout trong bốn lượt này. Chưa bắt được snapshot confirm trong lúc chờ.

Hai abort ở run-09 không có instrumentation đồng thời. Log server có hai assessment HTTP 200 tại 15:16:23,483Z và 15:17:28,349Z với latency 2888 và 3492 ms, trùng khoảng thời gian thử browser; giả thuyết vượt deadline FE 2500 ms có cơ sở nhưng chưa đối chiếu được correlation ID browser và không khẳng định nguyên nhân từng abort. Bốn mẫu thành công không chứng minh p95 hay sửa hiệu năng.

## History

Browser QA hai lần nhận HTTP 200 nhưng UI báo lỗi; instrumentation parser trả 9 lỗi `items.item.reference` / `invalid_format`. Fixture seed cũ tạo `TXNQAHIST0001`…`0009`, không khớp regex OpenAPI `^TXN[0-9]{8}[A-Z0-9]{8,20}$`; FE parser và backend detail đều yêu cầu regex này. JDBC trả reference DB trực tiếp. Nguyên nhân đã xác định là dữ liệu QA fixture không đúng contract, không phải lý do để nới validator.

Source fixture mới dùng prefix `TXN20261207QAHIST`; logic seed lặp vẫn nhận fixture legacy nguyên trạng để không chỉnh dữ liệu đã gắn audit; dữ liệu legacy hiện hữu vẫn gây lỗi history và chưa được sửa. Test FE kiểm reference mới được chấp nhận và legacy bị từ chối, không nới assertion. Test PostgreSQL seed bổ sung regex reference.

## Gates

| Gate | Actual | Giới hạn |
|---|---|---|
| FE targeted | 17/17 pass, 2 file history/advisory | Node hệ thống 24.14.1; rerun dưới Node 22.14.0 còn cần thiết. |
| FE typecheck/lint | Exit 0 | Lượt này chạy Node 24, ngoài engine pin. |
| FE Vite build | Exit 0, Node 22.14.0; warning chunk/annotation | Vite build riêng, không thay typecheck Node 22. |
| Backend fixture PostgreSQL | `LocalQaSeedPostgreSqlIntegrationTest` BUILD SUCCESSFUL, 2m45s; lượt sau BUILD SUCCESSFUL 41s | Cần xác nhận test bao gồm source cuối và legacy branch; không cộng số lượt. |
| Docker build | FAIL: Docker Hub auth token TLS `x509: certificate signed by unknown authority` | Không bỏ TLS, image run10 chưa tạo, chưa deploy. |
| Log tạm | Không còn `advisory-debug`, `history-debug` trong hai source | Không ghi secret/PII. |

## Các gate còn mở

- QA DB hiện tại chứa chín reference legacy gắn audit, nên history vẫn lỗi dù fixture mới đã sửa; chưa chỉnh dữ liệu cũ hoặc tạo lại DB. Cần phương án được review/cho phép giữ nguyên audit và contract.
- Build/deploy image mới sau khi xử lý chứng chỉ Docker Hub; đối chiếu image/source/migration. Chưa tuyên bố deploy.
- Chưa xác minh timeout/back/đổi draft không hiện stale qua browser cuối, confirm trong lúc đang chờ, hay p95.
- Burst đổi người nhận bằng transfer synthetic thật, v2/v3 cùng snapshot, provider error có kiểm soát, staff trace/RBAC list/detail, Flyway V32 và invariant sau giao dịch mới còn mở.
- Đo riêng assessment, tạo mới và replay; không dùng replay làm latency tạo mới. Không stage/commit/push/merge.
