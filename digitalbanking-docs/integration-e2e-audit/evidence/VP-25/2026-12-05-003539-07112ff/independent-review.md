# Review độc lập VP-25

Reviewer: `/root/vp25_independent_review`, model `gpt-6.2-astra`, context riêng, đọc source tại `07112ff`; root thực hiện các kiểm chứng động bổ sung. Áp dụng code-review-and-quality/Multi-Model Review Pattern. Không là chữ ký nghiệm thu của người phụ trách. Reviewer không sửa source hoặc chạy full gate/browser.

## Findings

| ID / mức | Nguồn và tác động | Phân loại / xác minh | Owner |
|---|---|---|---|
|R25-01 High | `SecurityAccessDeniedAuditor.java:163`: durableTarget cho POST chỉ nhận Fraud review. POST Admin tạo/approve Limit/Role bị filter403 bỏ qua durable audit dù có log. Security Audit design§9/A.3 yêu cầu C3. | Có từ baseline276cdf1; VP-18 vẫn chưa phủ. Tái kiểm live ở journeys-02/admin-denials, giữ từng endpoint/correlation và control GET. | Common/Audit/Admin, mở lại VP-18 |
|R25-02 Medium | `NotificationOutboxWorker.java:139`, `NotificationJdbcRepository.java:94`: claim cả50 row tăng retry_count; renew trước send bỏ các row đã hết lease khi còn đợi nội bộ. 50 row, lease30s, gateway khỏe4s/call, max5 làm10 row FAILED mà chưa từng gọi gateway. | Regression VP-20. Root đã tái hiện production worker/repository + PostgreSQL thật, gateway double theo port, không rút lease: [result](slow-notification-02/result.json) có40SENT,10FAILED/0call,0gateway error; không phải lỗi tiền hoặc bằng chứng E2E gateway. | Notification, mở lại VP-20 |
|R25-03 Medium | Audit design OI-AUD-05/15 yêu cầu anon:first16Hex; phụ lụcVP18 và `SecurityLogAuditAdapter.java:105` dùng Base64URL toànSHA. Query entityId dùng phép bằng, tra theo ID đã đặc tả có thể bỏ sót. | Contract conflict tạiVP18. Người dùng đã chốt trong chat05/12: “Giữ mở, giao BE/Security chốt”. Không đổi dữ liệu hay định dạng trongVP25. | BE/Security, phối hợp BA/Audit |

## Phạm vi đã rà

Production diff276cdf1..07112ff: auth/session/denial audit và caller proposal/approve, Limit fail-closed, migration V21/V27 và bảo toàn version cũ, notification lease/retry, Nginx CSP và nonce wiring FE. Không duyệt toàn bộ dòng UI Admin. Reviewer chưa chạy mutation/full gate/browser trong lượt độc lập.

Reviewer tính lại VP-22 từ gzip request:12000/12000 target201, p95=37,67ms/p99=46,30ms, mixed200/200. VP-24:11source hashes khớp8c4f8b0/07112ff,180selected tests đạt,11D4groups, before=restored, có1marker mất chủ đích,RTO29,953s/RPOupper2,788s. Đây là xác minh artifact lịch sử, không thay chạyVP25.

## Chẩn đoán full gate

- Class ApprovalDecisionIdempotencyPostgreSqlIntegrationTest thiếu hai trần policy ở fixture positive; đường APPROVE đã yêu cầu policy hợp lệ từVP10. Full gate xác nhận stack LimitPolicy.requireWithinPolicy → SERVICE_UNAVAILABLE. Cấp trần50M/100M tường minh cho riêng class; không nới production hoặc bỏ negative fail-closed.
- AdminHttpContractPostgreSqlIntegrationTest line338: actual[] thay vì own approval. Source predicate vẫn bắt maker_id=actor, không có bằng chứng lộ approval của actor khác. Fixture created_at lấy từ DB và upper bound exclusive từ Clock JVM tạo phụ thuộc hai nguồn thời gian. Không đo được clock skew trong lần đỏ; không gán lỗi ownership khi actual rỗng. Patch cuối đặt created_at=JVMnow−60s cho ca scope, giữ assert đúng own-ID/404; full02 kiểm patch cuối2470/2470.
- OtpDispatchServiceTest8vector còn assert outcome/ref trong formattedMessage; VP20 đổi sang event OTP_DELIVERY_FAILED + KV. Root đổi kiểm tuple field+khôngleak+khôngThrowable theo contract structured logging.

## Rà lại QA và test cuối

Reviewer đọc lại ba fixture và runner cuối, không phát hiện vấn đề mới trong patch test. Root xác nhận full02 có2470/2470, không skip; line coverage90.349%, branch73.828%. Đã sửa oracle C3 yêu cầu đúng một record đúng action/outcome/entityType; Notification yêu cầu50distinct gateway calls/50SENT/0FAILED/0unfinished; collector từ chối khôngJUnit và contradiction; Vite port5189 phải là PID vừa spawn. Journeys05/06 có positive PID proof;14lượt trước chỉ có log startup riêng, không hồi tố PID.

Reviewer chỉ ra cleanup Vite timeout có thể bỏ stack down/manifest; root thêm terminate→timeout→kill đúng child và giữ cleanup phía sau, kiểm bằng own child bỏ SIGTERM thật. Notification cleanup lỗi phải trả nonzero ngay cả functional exit0, đã kiểm biểu thức exit thật. Các guard này được ghi runner-validation-tests.json; không gọi chúng là kiểm nghiệp vụ. README có scenario responsive.

Ảnh auth04 viewport360 còn loading: root bổ sung responsive.mjs đợi account masked và balance hiển thị, chạy journeys06 PASS cho360/768/1440 và CSS200%,0pageerror/MSWfalse; đã xem ảnh loaded360 và receipt. Chưa kiểm native browser zoom/full focus hoặc human UI acceptance. Cleanup03Notification chỉ đổi exit khi cleanup thất bại; lượt03 đã cleanuptrue, kết quả40SENT/10FAILED không đổi.

Bằng chứng mới: Admin4POST403 thiếuC3 (GETcontrol1row), Notification10FAILED chưa gọi gateway, DR02PASS RTO29.867s/RPOupper2.621s. Reviewer không chạy fullsuite/browser/container riêng. Đây là technical review có giới hạn, không phải human Security/BA/UI sign-off.

## Sửa truy vết và provenance sau review gói

Reviewer phát hiện parser nhầm FR từ NFR tại AC030–032 và gán scope quá rộng cho các lát AC025. Root đã tách token bằng word boundary, giữ FRDirect/NFR riêng, bổ sung ánh xạ secondary từ SRS§2/§11.1. AC030 không có FR; AC031/032 chỉ BR042 và NFR tương ứng. FR025 chuyển về AC007/008 với vế sensitive description Chưa chạy, không Pass từ report; FR041 delivery/inbox không làm OTP FR042 hoặc masking FR043 Fail/Blocked. FR052 classification tách FR053 retention. Ma trận cuối47lát/34AC, không mất53FR. Validator có assert chống các lỗi này.

Manifest mở rộng từ708source inputs sang745file gồm tất cả tracked BE/FE build/config/assets/wrapper và OpenAPI, trừBEsrc/test được kiểm riêng theo exact patch. Validator so cả file set baseline/current/untracked và hash; không chỉ lặp một subset. Số272FE được parse từ log thực, không chỉ hard-code sau exit0. Target02 PASS12000/12000/600s, p95=46.25ms/p99=141.18ms, reconciliation0mismatch/outbox, chain35802rows. Target01 host sleep giữFail, mixed01PASS200/200.

Reviewer đọc gói cuối sau các sửa trên: không phát hiện sai lệch trọng yếu còn lại trong phạm vi đóng gói đã rà. Xác nhận bằng artifact, không chạy lại workload; kết luận sản phẩm NO-GO giữ nguyên.
