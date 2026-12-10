# VP-18 · AUTH và deny audit trên QA

Dựng project PostgreSQL/BE/SMS riêng theo [VP-03](../vp03/README.md), dùng JAR revision cần kiểm. Runner Node chỉ gọi API loopback. Chạy project mới cho mỗi lượt vì runner có ca lockout tài khoản tổng hợp.

```sh
node "$VP18_QA/http-audit.mjs" "$QA_STATE" "$VP18_OUTPUT/http-01"
```

Runner chỉ lưu correlation, status và metadata audit đã lọc. Các constraint test-only để mô phỏng lỗi C2 hoặc C3 áp dụng riêng cho DB synthetic, được gỡ trong `finally`. Không reset dùng chung hoặc xuất OTP/cookie/token. Sau khi rà log theo correlation, dọn project bằng `stack.py down`.
