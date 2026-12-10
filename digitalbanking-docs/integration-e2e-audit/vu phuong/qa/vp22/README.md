# VP-22 · D5 Transfer

Dùng Java 21, Node 22, Docker Compose, PostgreSQL 16 và `unzip`. Dựng một stack mới cho từng chế độ bằng [VP-03](../vp03/README.md), thêm `--limit-writes`, dùng JAR từ revision cần kiểm. Chạy theo thứ tự để hai workload cùng máy độc lập về tài nguyên. Runner từ chối DB đã có transfer hoặc fixture D5. Mỗi lượt nạp 100 customer có tài khoản, số dư và limit synthetic. DB chỉ lưu hash session. OTP và token thô ở bộ nhớ Node. `stack.py down` dừng container và giữ volume riêng để tái đối chiếu.

```sh
node "$VP22_QA/load.mjs" target "$TARGET_STATE" "$VP22_OUTPUT/target-01"
node "$VP22_QA/verify.mjs" "$TARGET_STATE" "$VP22_OUTPUT/target-01"
# Dừng stack target và dựng stack mixed với state/volume mới.
node "$VP22_QA/load.mjs" mixed "$MIXED_STATE" "$VP22_OUTPUT/mixed-01"
node "$VP22_QA/verify.mjs" "$MIXED_STATE" "$VP22_OUTPUT/mixed-01"
```

Target làm ấm 100 lệnh ở 10 RPS, rồi gửi 12.000 POST trong 600 giây theo lịch arrival-rate 20 RPS với tối đa 80 request đang chờ. Mỗi customer gửi 12 POST/phút, dưới quota 30. Mỗi lệnh 2.000,01 VND, tổng 240.001,20 VND/customer trong pha đo. Oracle là 201 COMPLETED. 428, 429, các 4xx/5xx khác, timeout hoặc missed arrival đều tính lỗi. Dùng `shakeout` với 20 giây để kiểm runner và `target` để kiểm ngưỡng D5.

Mixed chạy 2 wave, mỗi wave 100 request với tỷ lệ 10/30/20/25/10/5 của Test plan. Chuẩn bị 18 challenge step-up thật trước mỗi wave, ghi 428 riêng. Sau verify, mỗi challenge được submit bằng chính key/payload đã bind. Mỗi wave gồm 2 login/confirm OTP thực, 8 bootstrap phiên và 18 bước verify step-up. Cùng một IP chỉ gọi 5 login trong cả lượt gồm profile Auditor quan sát metric, dưới quota 10/phút. Nhóm kiểm âm gồm 400, 403, 404 và hai replay 201 giữ reference/correlation gốc. Những nhánh này có oracle riêng và không được tính là giao dịch mới.

`load.json` ghi percentiles cho target và từng nhóm mixed, peak in-flight, status, deadline và phân bố lỗi. `*.jsonl.gz` giữ từng response đã lọc cùng sample Hikari và số waiter, tuổi query đang chờ advisory/DB lock từ `pg_stat_activity` mỗi khoảng hai giây. Số đo lock là quan sát lấy mẫu. `verify.mjs` chờ SMS drain tối đa 45 giây rồi đối soát mọi transfer, ledger, balance path, movement, idempotency, reservation, usage, C1/C2 và outbox theo trace của các request. Trình kiểm Java chạy verifier của JAR trên DB read-only để tính lại hash và kiểm toàn bộ liên kết chuỗi. Ghi báo cáo kể cả khi một assertion fail.
