# VP-21 · OpenAPI và correlation qua HTTP thật

Dựng hai stack riêng lần lượt bằng [VP-03](../vp03/README.md), một từ baseline và một từ JAR đã sửa. Dùng Node 22 và dependency đã cài theo lockfile FE để đọc YAML. Mỗi lượt runner tạo một transfer tổng hợp và gửi lại cùng key. Lượt sau còn kiểm OTP resend cooldown và tải CSV bằng session Auditor.

```sh
node "$VP21_QA/http-contract.mjs" before "$BASELINE_STATE" "$VP21_OUTPUT/before.json"
node "$VP21_QA/http-contract.mjs" after "$FIXED_STATE" "$VP21_OUTPUT/after.json"
```

Ở lượt baseline, chạy script với YAML từ revision baseline. Lượt sau đòi JSON công bố và YAML đóng gói khớp contract, Swagger dùng bản công bố, route MVC không thiếu/thừa, header có đúng một giá trị trên từng response và replay giữ bytes gốc. Tên placeholder khác nhau được liệt kê riêng. Output chỉ lưu diff và metadata đã lọc. Dừng stack theo VP-03.
