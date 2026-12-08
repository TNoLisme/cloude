# VP-17 · Fraud review Chrome

Dựng stack riêng theo [VP-03](../vp03/README.md) từ JAR có V27, Vite API v1 với MSW tắt. Runner tạo giao dịch tổng hợp đã quyết toán qua API thật, seed cờ cho các ca review và chụp digest PostgreSQL read-only trước/sau. Các cờ seed phục vụ vòng đời review, còn rule sinh cờ thuộc VP-16.

```sh
VP03_PLAYWRIGHT_MODULE=/path/to/playwright/index.mjs \\
  node "$VP17_QA/browser.mjs" "$QA_STATE" "$VP17_OUTPUT/browser-01"
```

Tạo DB synthetic mới cho mỗi lượt. Chrome kiểm 4 quyết định, giữ filter, stale 409, lần đọc sau khi mất response và quyền. Runner chặn response cho một POST sau khi backend QA đã trả 200 để kiểm đối chiếu GET. Không ghi OTP/token. Dừng stack bằng `stack.py down`.
