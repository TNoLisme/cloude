# VP-16 · Ngưỡng fraud 50 triệu trên QA

Dựng project mới bằng [VP-03](../vp03/README.md), dùng JAR từ revision có V27 và thêm `--limit-writes`. Restart đúng container BE của project một lần; ghi mốc process trước và sau, chờ health. Chạy Vite API v1, MSW tắt, cổng loopback 5189.

```sh
VP03_PLAYWRIGHT_MODULE=/path/to/playwright/index.mjs \\
  node "$VP16_QA/browser.mjs" "$QA_STATE" "$VP16_OUTPUT/browser-01"
```

Runner dùng project/DB synthetic và maker–checker OTP thật để duyệt 50M/100M. Đặt số dư mở đầu của tài khoản tổng hợp trước mọi transfer; cơ sở dữ liệu dùng chung không tham gia. Kiểm +0,01 từ chối trước T1, hai lệnh quanh biên và lệnh 10M sau OTP. Staff Operations/Admin dùng Chrome đọc cờ thật. Dùng thư mục và DB mới cho mỗi lượt. Dừng Vite/stack QA sau khi lấy snapshot.
