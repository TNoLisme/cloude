# VP-20 · SMS timeout và restart worker

Dựng QA riêng bằng [VP-03](../vp03/README.md) trên DB tổng hợp mới với JAR từ revision cần kiểm. Dùng Node 22, Chrome và Vite API v1 ở loopback 5189, MSW tắt. Chỉ chạy trên Docker project QA trong `runtime.json`. Runner pause container SMS, restart BE và gỡ pause SMS ngay khi BE đã khởi động lại hoặc khi ca lỗi. PostgreSQL và mailbox giữ nguyên trong lúc BE restart.

```sh
VP03_PLAYWRIGHT_MODULE=/path/to/playwright/index.mjs \
  node "$VP20_QA/browser.mjs" "$QA_STATE" "$VP20_OUTPUT/browser-01"
```

Runner dùng Chrome để đăng nhập OTP, tạo transfer và kiểm lỗi step-up. PostgreSQL chỉ được đọc để đối chiếu tiền, ledger, usage, audit, outbox và lifecycle. Mailbox chỉ tra đúng actor bằng token runtime. Prometheus được đọc qua session Admin QA. `result.json` và ảnh giữ các trường tổng hợp cần thiết. OTP, session, raw payload và địa chỉ nhận đầy đủ chỉ có trong bộ nhớ của lượt chạy. Dọn Vite và stack theo VP-03.
