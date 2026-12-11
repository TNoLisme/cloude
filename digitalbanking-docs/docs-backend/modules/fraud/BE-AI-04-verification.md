# BE-AI-04 — Kiểm chứng thực hiện

> **Hồ sơ theo ngày/commit.** Kết quả, blocker, rollout và chữ ký bên dưới chỉ theo mốc được ghi. Xem [hiện trạng main](../../../reconciliation/current-state.md) và [phiếu cuối](../../../reconciliation/evidence/run-02.md); không suy status cũ cho release mới.

> Kết quả tiếp nối hiện hành tại [BE-AI-05](BE-AI-05-integrated-systemone.md)/[run-04](../../../docs-frontend/evidence/FE-REL-V1-AI-ADVISORY/2026-12-07-6b1ada9c/run-04.md): QA SystemOneON, scenarios-v2 có dùng recommendation,77backend pass/1skip,34FEpass/gatesđạt và live DOM+API1test đạt riêng, API hosted/trace/transfer/replay/audit đạt. V32 khắc phục wait đồng bộ và trace muộn sau persisted binding; enqueue vẫn best-effort. Browser cuối bị lỗi công cụ kernel assets/os error3 sau reset/retry; chưa nghiệm thu SLA/owner/production/merge. Nội dung run-03 dưới đây giữ lịch sử.

## Kết quả hiện hành ngày 07/12/2026

Mốc mới hơn: [run-03](../../../docs-frontend/evidence/FE-REL-V1-AI-ADVISORY/2026-12-07-6b1ada9c/run-03.md) đã deploy image history,913class khớp source, fixture tests15/15 gồm audit thật/rollback, C3/C4 positive/negative qua API thật và full runtime audit chain PASS. Browser sau sửa đạt subset C5/C1/neutral state; C3/C4 browser positive và dưới floor đã kiểm13:54–13:55 trước deadline, banner-only/confirm enabled, không gửi transfer. SystemOne OFF; chưa nghiệm thu task/production/owner. Đoạn dưới ghi mốc run-01 trước cập nhật này.

[Verification runtime và khôi phục QA](BE-AI-04-runtime-verification-2026-12-07.md) ghi bằng chứng mới: image C5 và image seed mở rộng đều đối chiếu910 class, mục tiêu policy/controller/assessment29 + guard seed/SQL/trace10 đạt ở hai lượt riêng, SMS2 đạt. Đã giữ DB/volume cũ và chuyển backend/SMS sang DB mới theo user duyệt; bốn password/OTP HTTP và C5/staff trace/RBAC đạt. Browser chưa nghiệm thu; các kết luận prototype/baseline phía dưới là lịch sử, không phải trạng thái runtime mới.

## Bằng chứng prototype trước tích hợp

- `./gradlew.bat test --tests '*AdvisoryScenarioScorerTest' --tests '*PreTransferRuleScorerTest' --tests '*PreTransferAdvisoryServiceTest' --tests '*JdbcTransactionHistoryPostgreSqlIntegrationTest' --console=plain`: BUILD SUCCESSFUL trong 1m37s. XML: scorer 8/8, rule 6/6, service 12/12, PostgreSQL adapter 7/7; Gradle còn chọn architecture tests. Không cộng kết quả các lần chạy cũ.
- Test SQL mới lần đầu thất bại với duplicate CTE khi truy vấn đang được chỉnh; chạy lại sau sửa đạt. Test PostgreSQL bao gồm dữ liệu completed theo đúng cặp, thời gian, baseline, và quá 500 giao dịch trả unknown. Testcontainers dùng DB riêng của test.
- FE component `PreTransferAdvisoryPanel.test.tsx` tại lượt trước: 8/8 pass; không có thay đổi FE trong task này.
- Docker Compose project `advisory-shadow-qa` tạo volume riêng, PostgreSQL15434 và backend18083 đều báo healthy. Image được build trước các sửa đổi BE-AI-04, nên đây chỉ xác nhận baseline khởi động, không phải chứng cứ runtime cho code mới. Vite API mode chạy tại 127.0.0.1:5175, proxy18083; chưa chứng minh hành trình đăng nhập/chuyển tiền hay SystemOne thật.
- Chưa có caller pipeline shadow, snapshot/trace, fusion policy hay UI. Chưa thực hiện corpus hard negatives hoặc đánh giá hiệu quả/latency. Không nghiệm thu task, không khẳng định BE-AI-04 hoạt động tại runtime.
