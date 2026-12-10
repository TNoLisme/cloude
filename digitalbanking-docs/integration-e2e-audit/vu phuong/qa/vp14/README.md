# VP-14 · Audit read-only Chrome

Dựng stack synthetic riêng bằng [VP-03](../vp03/README.md) từ JAR hiện tại. Chạy Vite API v1 và MSW tắt trên cổng loopback 5189. Runner mở Chrome và dùng tài khoản tổng hợp, dựng một transfer thật và fixture lịch sử/approval QA trước khi bắt đầu đo. Hai approval và 22 dòng lịch sử synthetic chỉ phục vụ đọc, không dùng làm bằng chứng apply/audit/money path. Runner từ chối seed vào DB đã có transfer.

```sh
VP03_PLAYWRIGHT_MODULE=/path/to/playwright/index.mjs \\
  node "$VP14_QA/browser.mjs" "$QA_STATE" "$VP14_OUTPUT/browser-01"
```

Để chạy lại cùng DB QA do chính runner đã seed, dùng thư mục output mới và truyền `--reuse-fixture`. So snapshot dùng SQL READ ONLY; auth/audit denial, thuộc tính phiên và log kỹ thuật không tham gia hash nghiệp vụ. Giữ ảnh sau đăng nhập và phản hồi đã lọc. Tắt Vite và dọn project synthetic bằng `stack.py down`.
