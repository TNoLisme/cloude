# VP-12 · Kiểm cutover qua Chrome

Dựng project synthetic mới theo [runner VP-03](../vp03/README.md). Thêm `--limit-writes` vào lệnh `stack.py up` để truyền hai trần DEC-AUDIT-002 vào BE. Chạy Vite ở chế độ API, tắt MSW, giữ các cổng loopback của VP-03. Dùng JAR của checkout cần kiểm.

```sh
VP03_PLAYWRIGHT_MODULE=/path/to/playwright/index.mjs \\
  node "$VP12_QA/browser-cutover.mjs" "$QA_STATE" "$VP12_OUTPUT/browser-01"
```

Chrome đăng nhập customer và mở màn Hạn mức. Runner dùng hai session staff riêng với OTP và CSRF qua API maker–checker hiện có để duyệt lịch tương lai. Chrome đọc lại trước và sau mốc BE đã lưu. Kết quả so `asOf`, IDs/version, tiền và giá trị hiển thị. Ảnh chỉ chụp màn hạn mức sau đăng nhập. Mỗi lượt thay đổi config của fixture, vì vậy chạy lại trên project/DB mới. Khi ca hoàn tất, truy vấn observer trước khi dừng stack.

```sh
docker exec -i "$QA_PROJECT-postgres-1" psql -qAtX -U postgres -d digital_banking \\
  -v ON_ERROR_STOP=1 -v customer="$FIXTURE_CUSTOMER_ID" -v approval="$QA_APPROVAL_ID" \\
  < "$VP12_QA/snapshot.sql"
```

Lấy hai ID tổng hợp từ `result.json`. Snapshot chạy read-only, giới hạn đúng customer và approval. Dừng project bằng `stack.py down` theo VP-03.
