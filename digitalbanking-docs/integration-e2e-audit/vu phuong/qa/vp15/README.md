# VP-15 · Chrome role maker–checker

Dựng stack synthetic mới theo [VP-03](../vp03/README.md). Dùng Node 22, Chrome và Playwright, cổng loopback hiện có. Khởi chạy Vite với `VITE_API_MODE=api VITE_API_BASE_URL=/api/v1 VITE_ENABLE_MOCKS=false VITE_QA_ROLE_EXACT_ID=true` và proxy BE thật. Biến QA chỉ bật form nhập ID trong dev.

```sh
VP03_PLAYWRIGHT_MODULE=/path/to/playwright/index.mjs \\
  node "$VP15_QA/browser.mjs" "$QA_STATE" "$VP15_OUTPUT/browser-01"
```

Runner dùng qa-admin làm maker, qa-checker làm checker và qa-maker làm target Operations. Tạo bốn thay đổi rồi kiểm REJECT của đề xuất thứ năm. Query PostgreSQL qua transaction READ ONLY kiểm assignment version, role/privilege và audit. Chỉ lưu kết quả tổng hợp và ảnh sau đăng nhập, OTP/token/key giữ trong bộ nhớ. Dừng Vite và dọn Docker project bằng `stack.py down`.
