# VP-22 · Tải D5 và đối soát tất cả giao dịch

Baseline `audit-E2E@0b4c1dd`, worktree sạch trước lượt, 04/12/2026 23:19 +07:00. Đọc AGENTS, VP-22, SRS D5/AC-031, Test plan §5.1/§7.6, Modules contract Transfer/Audit, cấu hình và audit nhóm 00. Chạy PostgreSQL 16 thật trong project riêng, cùng phiên bản đã kiểm VP-21. Limiter luôn bật theo mặc định.

## Oracle chốt trước tải

- Target 100 customer tổng hợp, mỗi actor chuyển 2.000,01 VND cho tài khoản kế tiếp. 120 yêu cầu/actor trong 10 phút tương đương 12 POST/phút, dưới quota 30. Tổng mỗi actor 240.001,20 VND, dưới daily 20M và ngưỡng OTP dự kiến 20M. HTTP 201 COMPLETED là kỳ vọng duy nhất, mọi 4xx ngoài ý muốn, 5xx, timeout và missed arrival đều tính lỗi. Mỗi request mới có key riêng.
- Arrival rate 20/s trong 600 giây, trần 80 request đang chờ, timeout 10 giây. Warm-up có nhãn riêng và kiểm bất biến cùng DB. Thành công kỹ thuật D5 yêu cầu p95 ≤ 2 giây, p99 ≤ 5 giây, dưới 1% lỗi ngoài kỳ vọng, đủ 12.000 arrival và không lệch tiền/audit.
- Seed 100 customer bằng fixture SQL tổng hợp và session pre-provisioned với hash. Tải qua API và authorization stack thật. Dùng cùng mailbox QA chỉ dành cho fixture khi kiểm OTP, tìm tin bằng correlation. 20/100 customer cho phép SMS kết quả. Worker kiểm consent khi gửi theo Modules §11.3.1.
- Mixed chạy hai wave 100 request. Mỗi wave gồm 10 auth/session, 30 tạo/chốt transfer, 20 verify OTP/step-up, 25 status/history, 10 account/balance và 5 invalid/replay. Mỗi wave tạo trước 18 challenge step-up qua 428 và ghi các request chuẩn bị riêng. Sau verify, 18 lệnh 10M được gửi lại đúng binding. 2 request login có 2 lượt OTP, 8 request bootstrap dùng session sẵn. Ba vector lỗi dự kiến của mỗi wave gồm ownership 403, số tiền 0 trả 400 và reference không tồn tại 404. Hai vector replay giữ 201 gốc. Tổng hai wave có 4 POST login và 4 OTP verify public. Phiên Auditor thêm 1 login và 1 verify ngoài pha đo, vẫn trong quota mặc định trên một IP.

## Kết quả Transfer target

**Pass.** Đã gửi đủ **12.000 POST trong 600 cửa sổ một giây**, 19–21 request mỗi cửa sổ và 0 request ngoài cửa sổ. Tất cả **12.000/12.000** trả 201 COMPLETED. Độ trễ p50 **29,77 ms**, p95 **37,67 ms**, p99 **46,30 ms**. Sai lệch lịch gửi tối đa 4 ms, đỉnh 7 request đồng thời. 100 transfer warm-up được ghi riêng.

- Đối soát **12.100** transfer gồm warm-up, **24.200** ledger rows, **12.100** usage effects và **11.600** fraud flags. Ledger/số dư, movement, idempotency, reservation, usage, liên kết audit C1/C2 và mã giao dịch theo trace đều khớp. Verifier của backend tính lại và kiểm **35.802** dòng audit.
- 291 mẫu monitoring. Hikari đạt đỉnh 3/20 active với 0 pending. Đỉnh 2 waiter DB, quan sát một lần chờ lên đến 9 ms. Các mẫu advisory audit không bắt gặp waiter. Transfer PENDING trong lúc tải đạt tối đa 2 bản ghi với tuổi quan sát tối đa 41 ms, cuối tải 0. Hàng đợi outbox đỉnh 564, cuối tải 516 và sau giai đoạn drain 0.
- Mỗi transfer có một outbox với payload đã che. Có 2.420 SMS SENT. 9.680 row hết xử lý với `FAILED DESTINATION_UNAVAILABLE` ngay lần đầu vì fixture thiếu consent. Điều này khớp policy kiểm consent tại thời điểm gửi. Không có tin được gửi cho các row đó.

[Kết quả tải](target-01/load.json) · [Đối soát PostgreSQL và audit](target-01/reconciliation.json) · [Request đã lọc](target-01/requests.jsonl.gz) · [Mẫu monitoring](target-01/monitor.jsonl.gz).

## Kết quả Mixed workload

**Pass.** 200/200 request đúng kết quả dự kiến, trong đó 6 lỗi nghiệp vụ 4xx và 4 replay 201. Không có lỗi ngoài dự kiến. 36 response 428 ở bước chuẩn bị chưa tạo transfer. Sau verify, cả 36 lệnh có proof đã tiêu thụ và chuyển tiền thành công.

| Nhóm | Số request | p50 ms | p95 ms | p99 ms |
|---|---:|---:|---:|---:|
| Auth/session | 20 | 16,86 | 525,96 | 534,82 |
| OTP/step-up verify | 40 | 215,13 | 324,71 | 354,46 |
| Tạo/chốt transfer | 60 | 45,64 | 78,53 | 109,85 |
| Status/history | 50 | 12,15 | 23,10 | 45,31 |
| Account/balance | 20 | 12,74 | 20,66 | 61,68 |
| Invalid/replay | 10 | 8,85 | 16,88 | 16,88 |
| Toàn bộ | 200 | 36,80 | 262,50 | 488,76 |

Đối soát 160 transfer gồm warm-up, 320 ledger rows, 160 usage effects, 404 audit rows đã kiểm lại chuỗi và 36 liên kết step-up đúng. Bốn replay giữ reference và trace gốc, không thêm ledger. PENDING và outbox đều 0 khi kết thúc.

[Kết quả tải](mixed-01/load.json) · [Đối soát](mixed-01/reconciliation.json) · [Request đã lọc](mixed-01/requests.jsonl.gz) · [Chuẩn bị 428](mixed-01/preparation.jsonl.gz).

## Môi trường và tái lập

Docker Linux x86_64, 16 CPU và 16.033.476.608 bytes RAM do Docker báo cáo. PostgreSQL 16.15, shared_buffers 128 MB, max_connections 100, Flyway V27. Backend Java 21 từ image `banking-audit-vp21:c741a88`, JAR giống revision `0b4c1dd` chạy khi đo. Node 22.14.0. Mỗi workload dùng một volume QA mới. Business date Asia/Ho_Chi_Minh, timezone PostgreSQL UTC. Hikari max 20. Rule High Frequency v1 là 5 trong 600 giây. Large Value v2 có ngưỡng 50M, cả hai ở chế độ gắn cờ. Kết quả đo trên topology QA local; số liệu của môi trường demo triển khai phụ thuộc topology đó.

```sh
node "$VP22_QA/load.mjs" target "$TARGET_STATE" "$TARGET_OUTPUT"
node "$VP22_QA/verify.mjs" "$TARGET_STATE" "$TARGET_OUTPUT"
node "$VP22_QA/load.mjs" mixed "$MIXED_STATE" "$MIXED_OUTPUT"
node "$VP22_QA/verify.mjs" "$MIXED_STATE" "$MIXED_OUTPUT"
```

[Cách dựng stack, fixture và dọn dẹp](<../../../vu phuong/qa/vp22/README.md>) · [Ca cùng key và mất phản hồi VP-07](../../VP-07/2026-12-04-182900-0a41ee5/run.md).
