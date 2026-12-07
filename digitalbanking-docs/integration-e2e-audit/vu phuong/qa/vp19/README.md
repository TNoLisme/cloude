# VP-19 · Audit export Chrome

Dựng QA riêng bằng [VP-03](../vp03/README.md), Node 22 và Vite API v1, MSW tắt. Runner dùng Chromium với QA tổng hợp. Dùng DB mới vì runner tạo một transfer synthetic và dùng quota export mặc định.

```sh
VP03_PLAYWRIGHT_MODULE=/path/to/playwright/index.mjs \\
  node "$VP19_QA/browser.mjs" "$QA_STATE" "$VP19_OUTPUT/browser-01"
```

Chrome lọc audit, mở detail, tải CSV/JSONL, đối chiếu C2/file SHA-256, thử 413/429 và quyền. Lỗi C2 được mô phỏng bằng CHECK tạm trên project riêng và gỡ trong finally. Chỉ giữ file từ dữ liệu tổng hợp, không lưu token/OTP. Vite và stack dừng theo VP-03.
