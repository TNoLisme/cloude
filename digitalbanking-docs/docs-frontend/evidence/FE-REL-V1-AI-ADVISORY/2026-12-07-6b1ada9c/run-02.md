# FE-REL-V1-AI-ADVISORY / run-02 — tiếp tục kiểm chứng 07/12/2026

> Trạng thái lịch sử của lượt này được giữ nguyên. [run-03](run-03.md) đã build/deploy được image mới không bypass TLS, kiểm C3/C4 bằng API và full audit chain thật; browser post-fix đã kiểm subset, C3/C4 browser còn mở. Không dùng blocker TLS bên dưới làm trạng thái hiện tại.

## 1. Định danh và đầu vào

| Trường | Giá trị |
|---|---|
| Ngày / người thực hiện | 07/12/2026, Asia/Bangkok / agent phiên tiếp tục |
| Task | FE-REL-V1-AI-ADVISORY; xem tracker |
| FE / BE | HEAD `6b1ada9c5aa076f362df33dd015417579dd9f449`; working tree dirty, bao gồm thay đổi chưa commit từ các phiên trước. Không gán kết quả cho riêng HEAD. |
| Contract | OpenAPI v1.6.0 draft; YAML SHA-256 `41a443322fb7dad2d72319115c09d317bd54241da63de28cdb2313e055a07e3e` tại thời điểm kiểm tra. |
| Nguồn | Repo AGENTS; FE README, lifecycle, roadmap, template, tracker; common Modules contract; proposal fixture; runtime verification run-01; bàn giao user ngày 07/12. |
| Mức chứng minh lượt này | Kiểm tra trạng thái Docker và chạy source/contract gates; không chạy browser hoặc API giao dịch trong lượt này. |
| Phạm vi | Tiếp tục C1–C5; user duyệt fixture lịch sử và hosted SystemOne trên dữ liệu synthetic, không duyệt thay BA/Risk/Security. |

## 2. Readiness

| Phụ thuộc | Thực trạng và giới hạn | Tiếp tục |
|---|---|---|
| DB QA / fixture lịch sử | User đã duyệt fixture C3/C4 và build/restart BE/SMS; fixture source/test đã bổ sung. PostgreSQL integration test pass, nhưng QA runtime chưa deploy image mới ở đầu lượt này. | Được phép build/deploy giữ DB/volume/credentials; chỉ ghi runtime sau khi quan sát thật. |
| Combined/SystemOne | FE source hiện gọi một assessment RULE_ONLY mỗi draft; QA SystemOne tắt. Không kết luận provider đã được gọi. | Luồng combined tương lai cần dùng kết quả và timeout rõ ràng. |
| Browser | C5 thật đã được quan sát ở lượt trước; bước đổi recipient và unchanged-draft chưa quan sát trong lượt này. | Chỉ ghi browser facts đã có; C3/C4 browser còn phải chạy sau deploy. |

## 3. Môi trường và thông tin bàn giao

Theo báo cáo user: FE thật localhost:5173, mock tắt, scenario bật, proxy BE18083; image `sha256:c2f3a1ecd5c9ac2eceebaaba4245545e5bc55b74875fe55d6d87605d0e17c400` đã được phiên trước đối chiếu 910 class. Quan sát phiên này: container backend, SMS, PostgreSQL `advisory-shadow-qa` đang chạy; backend/PostgreSQL healthy. Chưa xác minh lại image/source, cấu hình FE, phiên đăng nhập hoặc DB đang kết nối; health không thay thế các kiểm tra đó.

User bàn giao browser thật C5 và C1/C2 đã chạy: C5 có một câu hỏi, confirm không phụ thuộc trả lời, rời/quay lại cùng draft không hỏi lại; C1 banner không hỏi; C2 đã confirm không trả lời, giao dịch QA `TXN56418725YPL7DGKRKYDP` xuất hiện ở history/detail và staff trace. Các kết quả này là **báo cáo từ lượt trước**, chưa được phiên này chứng kiến hay đối chiếu artifact độc lập. Giao dịch mô phỏng 3M dưới ngưỡng step-up; không chứng minh browser step-up OTP. C3/C4 browser positive còn chưa chạy theo bàn giao.

User báo hosted SystemOne test tổng hợp 1 pass / 0 skip; hai latency 2847 ms và 945 ms với test budget 5 giây. Một mẫu vượt mục tiêu 2 giây, không chứng minh p95 hoặc hiệu quả phát hiện; không chứng minh bank/FE runtime đã gọi provider.

## 4. Đối chiếu gate lượt này

Chạy khoảng 11:40–11:42 ngày 07/12, Node 22.14.0 được user chỉ định, Java 21. Các lệnh chạy trong thư mục frontend trừ Gradle trong backend:

| Kiểm tra | Actual | Kết luận |
|---|---|---|
| `corepack pnpm typecheck` | Exit 0 | Pass typecheck, không chứng minh browser. |
| `corepack pnpm api:check` | Exit 0 | Pass kiểm generated contract; không duyệt semantics. |
| `corepack pnpm lint` | Exit 0 | Pass lint. |
| `corepack pnpm format:check` | Exit 0 | Pass format. |
| `gradlew.bat test --tests '*TransferApiContractTest' --console=plain` | BUILD SUCCESSFUL; XML 5 tests, 0 failures/errors/skips | Pass contract test, không phải bank E2E. |
| `corepack pnpm build` | Lần đầu nhầm cwd, corepack tìm pnpm 12.26.0 không tồn tại. Chạy lại tại frontend exit 0; có cảnh báo Zod và bundle trên 500 kB. | Pass build tại đúng cwd. |

## 5. Review và tài liệu

UI review, BA/Risk/Security/Privacy, quyết định rollout và xác nhận merge: chưa có bằng chứng phê duyệt. Theo `docs-common/design/05`, transfer `COMPLETED` cần hai ledger entry cân bằng và audit bền vững; migration bổ sung immutable movement và limit reservation/effects. Không thể coi việc chèn riêng transfer là fixture hợp lệ. Cần xác minh cơ chế bootstrap, audit hash chain, limit, account movement, idempotency và rollback trước ghi QA.

## 6. Kết quả lần chạy

## 7. Bổ sung từ kiểm chứng browser và source

Trước các sửa FE sau đó, browser thật, mock tắt, phiên `qa-receiver` đã vào review nguồn `****0012` → `****0015`, 1.000.000 VND. API trả `WARNING`, `caseCode=C5`, `questionCode=RECENT_INCOMING_FORWARD`; UI hiện một banner và một câu hỏi; nút xác nhận đã bật trước khi trả lời. Chọn Có và Không chắc cùng hiện hướng dẫn xác minh độc lập qua kênh chính thức; chọn Không làm mất hướng dẫn, banner vẫn giữ, không có chữ kết luận an toàn. Mã C5/questionCode không hiển thị trong UI. Đổi số tiền lên 2.000.000 không hiện advisory trong bản trước sửa. Có hai POST advisory mỗi lần review trước sửa. Không quan sát được bước rời/quay lại cùng draft hoặc đổi người nhận trong lượt này. Không chụp được screenshot vào workspace vì công cụ từ chối đường dẫn; không tự tạo ảnh.

Theo quyết định user ngày 07/12 (xem `DEC-ADV-20261207-C`), FE source đã bỏ POST thứ hai, bổ sung lời nhắc trung tính khi chọn Không và phân biệt `NO_WARNING`, `INSUFFICIENT_HISTORY`, `UNAVAILABLE`, feature tắt. Hai file Vitest mục tiêu chạy lại: 13/13 pass, ngày 07/12 khoảng 13:14. Đây là component test, chưa chứng minh UI sau sửa trong browser hoặc backend/provider thật.

Test PostgreSQL fixture và backend gate mục tiêu đã chạy BUILD SUCCESSFUL; số dư fixture kỳ vọng sửa thành nguồn 17.300.000 VND, đích 0017 2.300.000 và đích 0018 400.000. Fixture lần lặp không sửa thời gian; giới hạn ngày của limit dùng timezone nghiệp vụ. Chưa kết luận audit chain runtime: test fixture dùng audit stub.

## 8. Gates và blocker deploy lúc 13:30

- `gradlew.bat test --tests '*LocalQaSeedPostgreSqlIntegrationTest' --console=plain`: BUILD SUCCESSFUL sau sửa số dư và bổ sung regression deadline/seed lặp/business date. Dùng PostgreSQL Testcontainers, audit stub; không kiểm hash chain thật.
- `gradlew.bat test --tests '*TransferApiContractTest' --tests '*AdvisoryScenarioPolicyTest' --tests '*TransferRiskAssessmentControllerTest' --console=plain`: BUILD SUCCESSFUL.
- Node22: `corepack pnpm typecheck`, `api:check`, `lint`, `format:check`, `build` đều exit 0. `format:check` đầu tiên lỗi một file test, đã format rồi chạy lại pass. Build có cảnh báo Zod/Rollup và chunk >500 kB, không chứng minh runtime browser.
- `docker build -t digitalbanking-backend:advisory-scenarios-qa-history-6b1ada9c .` thất bại ở tải metadata image `eclipse-temurin:21-jdk-alpine`: Docker Hub token TLS `x509: certificate signed by unknown authority`. Không tắt kiểm tra TLS, không restart/reseed; DB/volume/credentials giữ nguyên. Cần sửa trust chain/registry theo cách quản trị được phê duyệt rồi build lại.
- `git diff --check` exit 0; HEAD vẫn `6b1ada9c5aa076f362df33dd015417579dd9f449`, working tree dirty. Không stage/commit/push.

## 9. Trạng thái còn mở

Chưa có bằng chứng deploy image mới, C3/C4 API/browser, kiểm audit chain thật sau seed, hoặc retest các trạng thái FE sau sửa trên browser. Chưa có review BA/Risk/Security/Privacy hay quyết định merge; không coi pass component/PostgreSQL là nghiệm thu tổng thể. Không stage/commit/push, không reset/xóa DB hoặc volume và không đọc secret.
