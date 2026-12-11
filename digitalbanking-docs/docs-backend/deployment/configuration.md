# Cấu hình runtime backend

> Bản hiện hành theo main `9c52b055` · 12/12/2026 · [hồ sơ đồng bộ](../../reconciliation/README.md).
> Mô tả source đã chốt; không phải xác nhận nghiệm thu hoặc trạng thái cloud trực tiếp.

## Nguồn và cách tra

[Inventory đầy đủ](../../reconciliation/configuration-inventory.md) lấy property/default/biến từ application.yml, local/demo/test, điều kiện bean và @Value trong Java. Giá trị hiển thị là mặc định source, không phải cloud env. Secret mẫu không sao chép vào tài liệu. `AppProperties` và các Properties riêng validate startup; một property tồn tại không chứng minh đã có consumer enforce/job chạy.

## Profile và DB

Default local; local có credential/key mẫu cho môi trường cô lập. Demo cookie Secure và explicit origins bắt buộc; không combine demo với local/test để giữ fallback mẫu. PostgreSQL16/schema banking, DB_HOST/PORT/NAME, banking_app runtime vs banking_migrator Flyway; password qua secret môi trường. Pool20/max,5/min-idle,timeout3s mặc định. Hibernate validate; Flyway db/migration V1–V40/out-of-order false. Source JDBC không tự enforce sslmode; TLS DB cấu hình/kiểm tại môi trường.

<a id="431-gateway-systemone-cho-qa"></a>

## Bật/tắt theo source

| Nhóm | Mặc định | Điều kiện/ảnh hưởng |
|---|---|---|
| app.transfer.enabled | true | Composition money/read/history; thiếu provider bắt buộc không fake success |
| app.transfer.recovery.enabled | false | Ready+60s scheduler, primary evidence/lease/fence, min-age300s |
| app.recipient.enabled | true | Resolve và quota DB user10/IP30 mỗi phút |
| app.identity.fido.enabled | false | RP ID/allowed origins, enrollment/UV/credentials |
| app.notification.sms.enabled | false | HTTP SMS endpoint + contact hợp lệ |
| app.notification.worker.enabled | false | Poller cần cả SMS và worker true |
| app.transfer.advisory.enabled | false | Advisory endpoint/capacity2/budget4500ms |
| app.transfer.advisory.system-one.enabled | false | Cần base URL/key/model; bật thiếu thì startup fail; fallback-models/timeout4s trong budget |
| app.audit.retention.archive.enabled | absent/false | Private directory, AES/HMAC keys256bit độc lập và key IDs |
| app.audit.retention.archive.job-enabled | absent/false | Cần configured storage, interval86400000ms default |
| app.admin.ops.enabled | true | Read-only stuck/attempt detector, không tự apply approval |

Module conditions như app.identity/customer/account/limit/audit/fraud/notification.enabled có matchIfMissing=true tại bean tương ứng; đọc inventory thay vì tự khai env alias không có trong application.yml. Tắt provider bắt buộc có thể khiến app không khởi động, không phải cơ chế chạy partial money an toàn mặc định.

## Giá trị dễ nhầm

`app.transfer.min/max/pin-otp/daily-cap` có khai báo nhưng không enforce flow hiện hành. Default durable Limit5M/20M; LimitPolicy proposal/approve cần APP_LIMIT_POLICY_MAX_PER_TRANSACTION/MAX_DAILY, source rỗng →503 cho hai thao tác; trần sản phẩm50M/100M. Step-up từ app.security.step-up >=10M đơn lệnh hoặc projectedDaily>20M. Fraud T2 đọc DB seed large-value50M/high-frequency>5/600s, không app.fraud.velocity3/120. Advisory threshold/rule policy đọc DB, không env advisory threshold.

`app.jobs.reconciliation-*` không thay hằng scheduler/recovery implementation. HTTP rate-limit process-local, không quota phân tán; recipient quota DB riêng. Server forwarded none, CORS origin explicit. JSON strict Jackson2 compatibility giữ contract.

## Compose

compose.yaml chỉ forward biến trong environment; `.env` phục vụ interpolation, không tự inject mọi biến shell vào container. Compose chỉ forward budget/timeout, chưa forward enable/URL/key/model; cần override environment tường minh. Archive property/directories/keys cũng cần manifest môi trường riêng. Compose local không có SNS bridge/Nginx/Prometheus.

QA overlay compose.qa.yaml dùng synthetic LocalQaSeed + Python SMS mailbox + disposable APP_QA_PASSWORD/QA_SMS_TOKEN, bật recovery/SMS worker; không deployment manifest cloud. Không ghi secret/key/token/OTP hoặc rendered compose có secret vào evidence.

## Cập nhật remote main v4

Default assessment4500ms/provider4s; Compose local forward hai biến budget/timeout, các biến enable/URL/key/model/scenario vẫn cần override tường minh. Scenario policy bật qua app.transfer.advisory.scenarios.enabled (defaultfalse), minimum-amount1000000/minimum-jump500000/burst-sum3000000 ở @Value; không phải classifier threshold (dual config DB0.700/0.900 seed). QA overlay compose.advisory-scenarios.qa.yaml và bộ scripts PowerShell cấp credential/demo/history theo môi trường Windows đã có; không gọi chúng là deploy được kiểm lại trên macOS trong lượt docs. Không tự chạy hosted provider/QA mutation khi chỉ đồng bộ tài liệu.
