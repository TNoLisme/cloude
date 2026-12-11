# QA backend local theo source

> Bản hiện hành theo main `9c52b055` · 12/12/2026 · [hồ sơ đồng bộ](../../reconciliation/README.md).
> Mô tả source đã chốt; không phải xác nhận nghiệm thu hoặc trạng thái cloud trực tiếp.

QA overlay `digitalbanking-backend/compose.qa.yaml` dùng cùng compose.yaml, profile local, APP_QA_SEED=true và disposable APP_QA_PASSWORD tối thiểu16ký tự, QA_SMS_TOKEN độc lập. Overlay thêm Python SMS mailbox loopback18081, bật SMS/worker/recovery, staff contacts tổng hợp. Không dùng overlay hoặc credential mẫu trên cloud/production.

Từ backend sau khi cấp secret QA qua môi trường an toàn:

```bash
docker compose -f compose.yaml -f compose.qa.yaml config --quiet
docker compose -f compose.yaml -f compose.qa.yaml up --build -d
curl --fail http://127.0.0.1:18080/actuator/health
```

Đây là lệnh hướng dẫn, không kết quả đã chạy của lượt docs. Chỉ tạo stack/volume disposable của task; không down -v/prune tài nguyên khác. Không dùng seed thật/customer dữ liệu cá nhân; không ghi password/mailbox token/OTP/session vào evidence. LocalQaSeed và gateway mailbox là fixture, không SMS production.

Advisory enable/URL/key/model chưa được Compose forward, cần override environment tường minh nếu QA cần; classifier ngoài cần key/model/config/policy riêng. Test primary invariants, proof/replay/unknown outcome và cleanup; không coi mock/seed/HTTP200 là đủ acceptance. [Test plan](../../docs-common/09.%20Test%20plan.md).

## Cập nhật remote main v4

Default assessment4500ms/provider4s; Compose local forward hai biến budget/timeout, các biến enable/URL/key/model/scenario vẫn cần override tường minh. Scenario policy bật qua app.transfer.advisory.scenarios.enabled (defaultfalse), minimum-amount1000000/minimum-jump500000/burst-sum3000000 ở @Value; không phải classifier threshold (dual config DB0.700/0.900 seed). QA overlay compose.advisory-scenarios.qa.yaml và bộ scripts PowerShell cấp credential/demo/history theo môi trường Windows đã có; không gọi chúng là deploy được kiểm lại trên macOS trong lượt docs. Không tự chạy hosted provider/QA mutation khi chỉ đồng bộ tài liệu.
