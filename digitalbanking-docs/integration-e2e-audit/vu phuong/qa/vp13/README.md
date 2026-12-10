# VP-13 · Maker–checker và metadata approval qua Chrome

Dựng project synthetic theo [VP-03](../vp03/README.md), thêm `--limit-writes` vào `stack.py up` để bật trần DEC-AUDIT-002. Dùng JAR hiện tại, Vite API v1, MSW tắt và cổng loopback sẵn có.

```sh
VP03_PLAYWRIGHT_MODULE=/path/to/playwright/index.mjs \\
  node "$VP13_QA/browser-read.mjs" "$QA_STATE" "$VP13_OUTPUT/browser-01"
```

Runner metadata lịch sử dùng API thật của hai actor staff tổng hợp để tạo và duyệt fixture; lấy CSRF hiện hành sau khi workspace bootstrap. Chrome kiểm GET chi tiết khi PENDING và APPLIED và chứng minh trang không phát POST Admin. Chỉ lưu tên field payload, metadata, correlation ID và ảnh sau đăng nhập. Lấy snapshot DB bằng [truy vấn read-only VP-12](../vp12/snapshot.sql) với đúng customer và approval của fixture. Dừng Vite và dùng `stack.py down` để gỡ các container/network của project QA.

## FET-09

Dùng DB synthetic mới và giữ Vite API v1, không sửa source trong lúc chạy để tránh HMR. Từ cùng project QA, browser FET-09 đăng nhập các actor synthetic qua UI và thực hiện bốn thao tác ghi maker/checker có step-up. Dùng thời điểm primary trả về để đặt cutover và kiểm GET CUSTOMER trước/sau. Kiểm direct denial với Auditor. Runner lưu trạng thái, correlation, đối chiếu key/body dạng boolean và ảnh. Không lưu giá trị key, OTP hoặc proof.

```sh
VP03_PLAYWRIGHT_MODULE=/path/to/playwright/index.mjs \
  node "$VP13_QA/browser-fet09.mjs" "$QA_STATE" "$VP13_OUTPUT/browser-01"
```

Lấy `approvalId` APPLIED/REJECTED từ result để đối chiếu audit, config và usage bằng SQL read-only VP-12. Dừng Vite và project QA sau khi lấy snapshot.
