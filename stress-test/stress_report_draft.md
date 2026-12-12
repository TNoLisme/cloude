# Mục 4 — Kết quả kiểm thử tải và tranh chấp (bản nháp)

> **Trạng thái:** bản nháp, chưa chạy kiểm thử. Chỉ kiểm thử trên môi trường local/demo cô lập, với dữ liệu tổng hợp và được phép; không dùng tài khoản, dữ liệu hoặc dịch vụ production. Không coi biểu đồ tải là bằng chứng thay cho xác minh trực tiếp các bất biến trong PostgreSQL.

## 4.1. Phạm vi và cấu hình chạy

| Hạng mục | Giá trị cần điền |
|---|---|
| Mã nguồn / commit | `[commit SHA]` |
| Môi trường / phiên bản backend | `[local hoặc demo cô lập; phiên bản]` |
| Cấu hình DB | `[PostgreSQL 16; tài nguyên/pool đã cấu hình]` |
| Bộ dữ liệu | `[fixture tổng hợp; số customer/account]` |
| Thiết bị chạy tải | `[Kali; CPU/RAM]` |
| Ngày giờ / múi giờ | `[YYYY-MM-DD HH:mm:ss, TZ]` |
| Công cụ / phiên bản | `[k6, Python, matplotlib]` |
| Kết quả JSON / log tài nguyên | `[đường dẫn tương đối hoặc mã băm artifact]` |
| Lưu lượng và thời lượng | `[mô tả stage/profile thực tế]` |
| Tỷ lệ luồng đọc / ghi | `[theo cấu hình đã chạy]` |

## 4.2. Bảng tổng hợp kết quả

| Chỉ số | Mục tiêu / tiêu chí | Kết quả | Đánh giá |
|---|---:|---:|---|
| Tổng request | Theo profile đã duyệt | `[ ]` | `[ ]` |
| Thành công | — | `[ ]` | `[ ]` |
| Thất bại | Lỗi ngoài dự kiến `<1%` theo TEST-09 §7.6 | `[ ]` | `[ ]` |
| Tỷ lệ thất bại | `<1%` lỗi ngoài dự kiến | `[ ]%` | `[ ]` |
| HTTP 409 | Phân loại theo mã lỗi/ngữ cảnh | `[ ]` | `[ ]` |
| HTTP 5xx | Không có lỗi không giải thích được | `[ ]` | `[ ]` |
| Độ trễ chuyển tiền p95 | `≤ 2 s` | `[ ] ms` | `[ ]` |
| Độ trễ chuyển tiền p99 | `≤ 5 s` | `[ ] ms` | `[ ]` |
| CPU / RAM đỉnh | Ghi nhận cùng timestamp | `[ ]` | `[ ]` |
| DB connections / waiting / latency | Ghi nhận cùng timestamp | `[ ]` | `[ ]` |
| Số dư âm / ledger imbalance / audit lỗi | `0` | `[ ]` | `[ ]` |

> Mục tiêu D5 trong `digitalbanking-docs/docs-common/09. Test plan.md` là 20 RPS trong 10 phút. Chỉ ghi đạt khi đúng profile đã chạy và có bằng chứng tương ứng; đừng suy ra kết quả của bài test từ cấu hình dự kiến.

### Biểu đồ

![Thành công và thất bại](plots/success_failure.png)

![Request theo HTTP status](plots/requests_by_status.png)

![CPU](plots/cpu.png)

![RAM](plots/ram.png)

![Tài nguyên DB](plots/db.png)

`plot_stress.py` đọc k6 summary JSON hoặc JSONL (`--out json=...`) và log tài nguyên CSV/JSONL. Các cột tài nguyên được hỗ trợ gồm `timestamp`, `cpu_pct`, `ram_used_mb` hoặc `ram_pct`, `db_active_connections`, `db_waiting_connections`, `db_cpu_pct`, `db_latency_ms` (các alias được liệt kê trong script). Biểu đồ không có dữ liệu tương ứng sẽ ghi rõ điều đó; không diễn giải dữ liệu thiếu thành giá trị 0.

## 4.3. Phân tích tranh chấp khóa và mã 409

| Nhóm | Kết quả quan sát | Diễn giải / bằng chứng |
|---|---|---|
| Chuyển tiền đồng thời cùng tài khoản nguồn | `[ ]` | `[số completed/failed; latency; chờ khóa; deadlock/retry nếu có]` |
| Chuyển ngược chiều A↔B | `[ ]` | `[deadlock, thứ tự khóa account_id tăng dần, số dư cuối]` |
| Cùng `Idempotency-Key`, cùng payload | `[ ]` | `[một tác dụng phụ tiền; phản hồi replay/409 IN_PROGRESS]` |
| Cùng key, payload khác | `[ ]` | `[409 IDEMPOTENCY_CONFLICT; không phát sinh tác dụng phụ thứ hai]` |
| Checker là maker / quyết định lặp | `[ ]` | `[409 ROLE_CONFLICT hoặc APPROVAL_ALREADY_DECIDED nếu thực tế phát sinh]` |
| Các xung đột khác | `[ ]` | `[phân loại Problem `type`/`code`; không gộp mọi 409 thành lỗi hệ thống]` |

HTTP 409 là mã trạng thái, không tự nó xác định lỗi: ghi lại mã lỗi public và operation tương ứng. Đối chiếu `Idempotency-Key`, actor, request hash và trạng thái đã lưu; không đưa key/token vào báo cáo. Với tải gồm nhiều customer, xác nhận cấu hình không vượt giới hạn rate limit đã công bố.

## 4.4. Xác minh toàn vẹn dữ liệu sau tải

**Nguồn xác minh:** `[transaction snapshot/SQL kiểm tra đã được reviewer duyệt; phiên bản DB; thời điểm chụp]`

| Bất biến | Kết quả | Bằng chứng tham chiếu |
|---|---|---|
| Không tài khoản nào có số dư khả dụng hoặc ledger âm | `[ ]` | `[ ]` |
| Mỗi transfer COMPLETED có đúng một debit và một credit cân bằng | `[ ]` | `[ ]` |
| FAILED/PENDING không có biến động tiền hoặc bút toán sai | `[ ]` | `[ ]` |
| Một cặp actor + idempotency key + payload chỉ có một hiệu ứng tài chính | `[ ]` | `[ ]` |
| Trạng thái terminal không bị thay đổi ngoài workflow cho phép | `[ ]` | `[ ]` |
| Audit events bắt buộc hiện diện và chuỗi hash hợp lệ | `[ ]` | `[ ]` |
| Không lộ PII/credentials trong output, logs hoặc artifact | `[ ]` | `[ ]` |

Tải HTTP và metric không chứng minh các bất biến này. Phải xác minh trực tiếp DB cô lập bằng các truy vấn kiểm toán đã review, đồng thời đối chiếu số dư, ledger, transfer, idempotency và audit; không chạy thao tác ghi/dọn dữ liệu lên DB dùng chung.

## 4.5. Kết luận và giới hạn

- **Kết luận:** `[đạt / không đạt / chưa đủ dữ liệu]`.
- **Sai lệch cần xử lý:** `[mã lỗi, giai đoạn tải, biểu đồ / truy vấn bằng chứng]`.
- **Giới hạn môi trường:** `[CPU/RAM/DB/network/pool/rate limit/thiếu metric]`.
- **Điều chưa được chứng minh:** `[nêu rõ; không ngoại suy sang production]`.
- **Người rà soát và ngày:** `[ ]`.
