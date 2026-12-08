# FE-REL-V1-AI-ADVISORY / run-05 — Source review và giới hạn kiểm chứng phiên tiếp nối

## 1. Định danh và đầu vào

| Trường | Giá trị |
|---|---|
| Ngày / người thực hiện | 07/12/2026, 15:59–16:13 Asia/Bangkok |
| Task | FE-REL-V1-AI-ADVISORY, tiếp tục sau run-04 |
| FE/BE SHA | HEAD `6b1ada9c5aa076f362df33dd015417579dd9f449`; working tree đã dirty từ trước và tiếp tục dirty; chưa commit |
| Contract | OpenAPI 1.7.0 draft; capability scenarios-v2; `POST /api/v1/transfer-risk-assessment` |
| Mức chứng minh lượt này | Đọc source/docs; không có API/runtime/browser mới |
| Nguồn đọc | AGENTS.md; DECISIONS.md; docs-common design/06, design/07, design/05, API contracts, Database design; OpenAPI; FE README/tracker/roadmap/lifecycle/template, FE-03, CUST-TRANSFER, FE-TEST-03; BE-AI-05, run-04, runtime verification, transfer source |

## 2. Kiểm tra sẵn sàng và giới hạn công cụ

Không có `.codegraph` trong workspace; không tự index. `git diff --cached` rỗng tại lần kiểm, HEAD vẫn là `6b1ada9c`; không stage/commit/reset. Working tree vốn đã có nhiều thay đổi từ các lượt trước.

Trong shell cô lập của phiên này, `docker` và `podman` không có trong PATH; truy cập `http://localhost:5173/` và `http://127.0.0.1:18083/actuator/health` bị từ chối kết nối. Điều này chỉ chứng minh shell cô lập hiện không kết nối được tới runtime QA; không chứng minh Docker/container trên Windows đã dừng. Inventory công cụ của phiên không có tương tác browser/CUA cho trang localhost. Người dùng đã yêu cầu tiếp tục thao tác web, nhưng không có công cụ browser-control được cấp trong phiên hiện tại để thực hiện an toàn. Không dùng HTTP test/DOM test làm browser acceptance.

Không đọc/đổi secret, không gọi SystemOne, không deploy/restart, không tạo transfer mới, không tác động DB/volume.

## 3. Điều tra mẫu tạo giao dịch 8.608 ms

Đọc `TransferCreateService`, `TransferPreflightCandidate`, `TransferCreateAdapters`, `TransferSettlementHandoff`, `TransferSettlementCandidate` và `JdbcAdvisoryAssessmentRepository`.

Đường tạo transfer gọi orchestrator rồi T1/T2 đồng bộ; T2 thực hiện claim, khóa/đọc lại transfer, khóa account/usage, kiểm tra trạng thái/limit/fraud, move money, post ledger, ghi trạng thái/outbox và audit trước khi xác nhận commit. Đây là money path có thể chứa độ trễ, nhưng source review không phân rã thời gian thực tế của request 8.608 ms.

Advisory assessment/SystemOne nằm ở endpoint riêng; transfer create không gọi kết quả assessment để quyết định tiền. Sau khi settlement trả kết quả, `TransferPreflightCandidate` mới gọi `linkAdvisoryTrace`. Adapter chuyển lệnh liên kết sang repository async. Worker pool dùng `ThreadPoolExecutor` với `AbortPolicy` (không phải `CallerRunsPolicy`); caller chỉ enqueue hoặc ghi nhận drop, không đợi SQL worker. Vì vậy source hiện tại không cho thấy transfer chờ HTTP provider hay chờ ghi/link trace trên worker. Enqueue có thể có overhead nhỏ, nhưng không đủ bằng chứng để gán hoặc loại trừ nguyên nhân 8.608 ms ngoài nhận định này.

Số 8.608 ms vẫn là một cold sample đơn lẻ; replay 154 ms là replay, không phải lần tạo mới. Chưa có baseline có đối chứng, phase timing, cold/warm lặp lại hoặc p95. Không kết luận nguyên nhân và không gọi là đạt SLA.

## 4. Đối chiếu contract/docs và thay đổi

Theo run-04, hành vi hiện hành là một request scenarios-v2/includeClassifier=true; SystemOne QA ON; kết quả hosted được ghi nhận SUCCESS/TIMEOUT, score quan sát dưới 0.400, nên chưa có `reviewRecommended=true` hosted/browser. Rule warning được giữ khi timeout/lỗi; FE confirm không chờ assessment. Runtime/browser mới chưa được kiểm trong lượt này.

Đã sửa các phần trạng thái đầu tài liệu gây nhầm lịch sử với hiện hành: acceptance C1–C5 ghi rõ run-04 hiện hành và run-03 là RULE_ONLY lịch sử; design 06 cập nhật baseline FE và đánh dấu ghi chú run-02 lịch sử; FE-03 đánh dấu đoạn scenarios-v1/run-03 đã superseded bởi run-04; DECISIONS đánh dấu DEC-ADV-20261207-C là lịch sử bị DEC-ADV-20261207-D thay thế; tracker ghi kết luận source review và giới hạn session hiện tại. OpenAPI endpoint/request descriptions được đồng bộ lại theo scenarios-v2; API07 §8.3.3.2 đã khớp. System architecture extension được cập nhật theo một request + V32 worker link, best-effort. Common 01/BRD/SRS tiếp tục xếp advisory vào Extension/ngoài MVP hoặc chưa gán AC của MVP; quyền triển khai QA của user không thay PO/BA/Risk/Security/Privacy sign-off hay xác nhận mở rộng scope. Generator/API check không chạy được: openapi-typescript entrypoint có nhưng pnpm dependency symlink của `@redocly/openapi-core` không resolve. Các JSDoc trong generated types đã được đồng bộ thủ công theo YAML, không đổi shape type; chưa thể tuyên bố codegen/API check đạt. Không cài dependency hoặc sửa node_modules trong lượt này. Các thay đổi không sửa policy, code nghiệp vụ, threshold hay fixture.

## 5. Đối chiếu hoàn thành

| Hạng mục | Kết quả | Trạng thái |
|---|---|---|
| Caller transfer có chờ provider/trace worker không? | Source không gọi advisory provider; link trace sau settlement được enqueue với `AbortPolicy`, không đợi worker SQL | Source review đạt, chưa đo runtime |
| Giải thích 8.608 ms | Không có phase timing hoặc phép đo đối chứng trong evidence hiện có | Chưa xác định / gate mở |
| Runtime QA hiện tại | Không truy cập được từ shell cô lập; không kiểm container/image/flags hiện thời | Chưa chạy |
| Browser scenarios-v2 trên image QA | Không có browser-control trong tool inventory phiên này | Bị chặn bởi khả năng công cụ phiên; không thay bằng jsdom |
| FE critical-flow acceptance | Loading/timeout/stale/reset/back/confirm và staff/admin UI ở image cuối chưa xác minh browser mới | Chưa đạt trong lượt này |
| Invariant tiền / trace / RBAC | Không tạo transfer, không đọc DB runtime ở lượt này; run-04 giữ nguyên kết quả lịch sử | Không kiểm lại |
| Docs chronology / scope | Các ghi chú mâu thuẫn đã gắn nhãn hiện hành/lịch sử; common 01/BRD/SRS giữ advisory ở Extension/chưa gán AC MVP; owner scope review chưa có | Cập nhật kỹ thuật; owner sign-off còn mở |
| Diff whitespace check | `git diff --check` trên các file tracked có báo trailing whitespace ở `DECISIONS.md`; file vốn dirty trước lượt này và không cô lập nguồn từng dòng | Warning; giữ nguyên, không normalize file broad-scope |
| OpenAPI/generated types | YAML/API07 được đồng bộ mô tả v2; generated types schema hiện có sáu trường đúng và JSDoc được đồng bộ thủ công, nhưng codegen/API check không chạy khi `@redocly/openapi-core` không resolve từ pnpm symlink | Contract shape đã đọc đối chiếu; generation/API check chưa đạt trong session |
| OpenAPI/generated types | YAML/API07 được đồng bộ mô tả v2; generated types schema hiện có sáu trường đúng và JSDoc được đồng bộ thủ công, nhưng codegen/API check không chạy khi `@redocly/openapi-core` không resolve từ pnpm symlink | Contract shape đã đọc đối chiếu; generation/API check chưa đạt trong session |

## 6. Bước tiếp theo và trạng thái

Task vẫn **Đang kiểm chứng**, không hoàn thành. Cần một phiên có browser-control thật và kết nối tới QA Windows để xác minh image/flags hiện tại, chạy browser scenarios-v2 và review staff/admin; cần phép đo latency có đối chứng/phase timing để điều tra cold create mà không spam giao dịch. Mọi giao dịch synthetic mới, nếu được thực hiện, phải được giới hạn, ghi rõ idempotency key/reference/balance side effects và kiểm invariant sau đó. Owner review, Security/Privacy/retention, ngưỡng production và merge vẫn mở.

Không stage/commit/push/merge. Evidence này ghi kết quả source review của phiên, không thay thế run-04 runtime evidence và không tuyên bố nghiệm thu toàn task.
