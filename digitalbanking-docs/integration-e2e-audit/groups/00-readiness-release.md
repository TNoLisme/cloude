# Môi trường, phạm vi và hồi quy

Nguồn [Test plan chung](<../../docs-common/09. Test plan.md>) §3–4, §7.6–10, [Deployment](<../../docs-common/08. Deployment infrastructure.md>), [guide BE QA](../../docs-backend/deployment/qa-backend-local.md), [guide FE](../../docs-frontend/guides/01-local-development.md), [FE-TEST](../../docs-frontend/standards/05-testing-and-acceptance.md), [tracker](../../docs-frontend/management/03-work-tracker.md), [OpenAPI v1](../../openapi/digital-banking-v1.yaml), [quyết định](../../../DECISIONS.md).

## E2E-ENV-01

**Chuẩn bị revision có thể kiểm chứng.** Dùng bản FE/BE được giao, Docker/PostgreSQL QA riêng, migration đến phiên bản có trong bản chạy, actor synthetic và mailbox khả dụng.

| Ca | Các bước và kết quả kỳ vọng | Bằng chứng |
|---|---|---|
| A | Ghi source/image/working tree, contract hash, kết quả Flyway, profile, browser/origin và seed. Kiểm `getHealth` theo quyền trong hợp đồng và kiểm kết nối FE tới đúng BE. | Nhật ký setup đã lọc, migration, health |
| B | Bật API mode, mở entry thật rồi đăng nhập một actor tổng hợp hoặc dùng phiên QA theo guide. Đối chiếu request v1 do browser gửi với response và log/correlation từ BE. Xác nhận MSW tắt, seed và phiên khớp revision. | Ảnh entry hoặc workspace, endpoint/status/correlation, cấu hình đã lọc |
| C | Kiểm actor, mailbox, khả năng tạo fixture và reset cho task được giao. Ghi thiếu dữ liệu/fixture theo từng luồng có ảnh hưởng. | Danh mục dữ liệu QA, cách tái lập và điều kiện chưa sẵn sàng |

## E2E-SCOPE-01

**Rà tính đầy đủ trước khi chạy.** Với mỗi mục, ghi yêu cầu/độ ưu tiên, nguồn mới nhất, trạng thái UI/API/runtime, owner, quyết định còn thiếu và task bị ảnh hưởng. Đối chiếu [BRD](<../../docs-common/02. BRD.md>) §4.14, [SRS](<../../docs-common/03. SRS.md>) §10–11, tracker và [GAP handoff](../../docs-frontend/management/08-common-dev2-gap-final-review.md).

| Ca | Việc cần làm | Bằng chứng |
|---|---|---|
| A | Rà `GAP-01` từng luồng đăng ký, quên mật khẩu, PIN, tạo khách tại quầy, seed/top-up và khóa/mở khóa thủ công. Xác định riêng vai trò của passcode và khóa do xác thực sai. | Bảng từng luồng và vị trí nguồn. Nếu chỉ có preview, ghi nhận mức preview |
| B | Rà `GAP-03/04/10/11/12` cho tìm customer/user, thiết bị tin cậy, inbox/retention, phạm vi fraud và export. So với những phần có căn cứ độc lập như exact-ID, OTP, job retention và export trực tiếp. | Bảng phân loại theo nguồn. Ca thiếu quyết định có câu hỏi và điều kiện mở lại |
| C | Rà khả năng hiển thị ngoài MVP như chuyển liên ngân hàng, reversal, phí. Ghi mỗi mục được hoãn hoặc loại trừ theo quyết định thực tế. Mục Must còn thiếu vẫn có dòng riêng trong báo cáo. | Danh mục phạm vi và link quyết định |

## E2E-REL-01

**Hồi quy xuyên suốt.** Nguồn `CT-API-001–024`, `FET-13–15`, `DVT-001–010` theo phạm vi môi trường, [readiness BE](../../docs-backend/deployment/common-readiness.md).

| Ca | Các bước và kết quả kỳ vọng | Bằng chứng |
|---|---|---|
| A | Chạy `pnpm check`, OpenAPI/contract suite và regression BE phù hợp revision. Đối chiếu operation đã dùng, types, schema, status, Problem, header, cookie/CSRF và read/write scope theo hợp đồng. | Lệnh, exit code và báo cáo test, sai lệch theo operation |
| B | Chạy lại luồng ngắn đã có dữ liệu qua login, customer đọc, staff đọc và một luồng ghi đã đủ điều kiện. Kiểm direct URL/reload, viewport 360/768/1440, keyboard/focus/zoom, lỗi console và dữ liệu sau đổi phiên theo FET. | Ảnh trình duyệt ở từng viewport và mốc nghiệp vụ, browser report và API correlation |
| C | Build sạch và kiểm bản deploy QA được giao, SPA deep link, /api routing, cookie HTTPS và health theo chuẩn. Rà migration, giám sát, log, backup/DR và các kiểm tra triển khai theo 08/09. | Build/CI, ảnh deep link, bằng chứng deploy và danh sách phần phụ thuộc môi trường |

## E2E-REL-02

**D5, kiểm thử tải và bất biến sau tải.** Dùng môi trường tải QA được giao, fixture/tài khoản tổng hợp và runner theo Test plan §7.6. Nếu điều kiện tải chưa đủ, ghi yêu cầu bàn giao và giữ AC-031 Blocked.

| Ca | Các bước và kết quả kỳ vọng | Bằng chứng |
|---|---|---|
| A | Chạy các chế độ tải của Test plan với cấu hình thực. Với workload mục tiêu, duy trì 20 RPS trong 10 phút, p95 chuyển tiền ≤ 2 giây, p99 ≤ 5 giây, lỗi ngoài kỳ vọng < 1%. Giữ rate limit và ghi các 4xx nghiệp vụ riêng. | Runner config, số liệu tải/latency/status, điều kiện môi trường và báo cáo |
| B | Sau lượt tải, kiểm số dư, ledger, idempotency, PENDING, usage, audit hash chain và bất biến §5.1. Soát log/metrics lock, pool và thời gian xử lý. | File đối soát đã lọc, nhóm lỗi và link D5. Browser: không áp dụng |

## E2E-REL-03

**Bàn giao review.** Điền [mẫu báo cáo](../templates/review.md) từ phiếu thực tế. Kiểm từng AC/FET và D1–D5 trong [ma trận](../TRACEABILITY.md). Giữ trạng thái thực tế cho từng dòng chưa có bằng chứng.

1. Tổng hợp theo nhóm, ghi phần đủ/thiếu chức năng, mức chứng minh, ca chưa đạt và revision tương ứng. Mỗi kết luận có link tới phiếu, ảnh browser khi áp dụng, và bằng chứng BE/QA cho bất biến. Kiểm lại ảnh/link và đối chiếu kết luận của từng ca với dữ kiện.
2. Gộp defect trùng, ghi severity theo Test plan §9, AC bị ảnh hưởng, tái lập, owner và dependency hoặc quyết định chờ xử lý. Mỗi việc còn mở đủ thông tin để giao agent sửa hoặc chạy lại.
3. Đối chiếu tiêu chí nghiệm thu theo SRS §10.4, Test plan §8 và FE-TEST-03. Trình người dùng bảng kết luận, đường dẫn bằng chứng và các điểm cần quyết định.
