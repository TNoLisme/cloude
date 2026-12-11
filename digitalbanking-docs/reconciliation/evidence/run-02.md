# DOC-MAIN-ALIGNMENT — run-02, cập nhật remote cuối

- Ngày12/12/2026, cùng yêu cầu người điều hành “docs chuẩn với code đã chốt”, toàn quyền ngoài frontend.
- Khi chuẩn bị chốt sau run-01, `git ls-remote` phát hiện remote main đã lên `9c52b055` (Merge audit-E2E banking application into main), khác baseline ban đầu `bea52f66`.
- Fetch HTTPS exit0. Giữ bản docs cũ tại nhánh `codex/docs-alignment-bea52f66`, rebase3commit docs lên origin/main. Resolve15conflict tài liệu hiện hành và2conflict notice lịch sử; DECISIONS giữ toàn bộ body remote và thêm quyết định docs đầu sổ, báo cáo cũ giữ body mới từ remote.
- Không sửa code/FE/migrations/OpenAPI/workflow của remote. Các thay đổi FE vừa nhận là do merge remote, không phải chỉnh sửa trong task docs.

## Delta source được đối chiếu lại

Remote mới thêm advisory v4/provider-led warning NONE/YELLOW/RED, backward capabilities, recipient activity/account đích, scenario C1–C5/customer burst, source-derived features/trace và dual classifier config. Source thay ngân sách4500ms/provider4s, Compose forward hai biến budget/timeout. OpenAPI1.9.0 vẫn53operations/48codes; V40 thêm4cột tổng cộng trên advisory_config/assessment, vẫn37tables/5views,458columns kể cả view.

Đã đọc các Java/API/config/DDL bị đổi và đối chiếu thiết kế v4 từ remote. Sửa các trang hiện hành để không áp OR/two-request của baseline lên v4. Bổ sung ma trận07, new report/demo hướng dẫn theo revision. Historical decisions/body được giữ nguyên, không đổi ngưỡng/timestamp/test kết quả gốc. Các inventory, register và validator chuyển mốc9c52b055.

Finding source được ghi rõ thay vì tự sửa code: CORS allowedHeaders hiện chưa có X-Advisory-Capability; same-origin/proxy và direct cross-origin không phải cùng boundary. Không khẳng định preflight cross-origin v4 đã pass. Đường tiền/OTP/idempotency/audit vẫn độc lập advisory.

## Kiểm chứng

- Docker PostgreSQL16 riêng `codex-docs-baseline-20261212-v40`, không publish port/volume; thực thi SQLV1–V40 dưới migrator sau bootstrap/grants: exit0. Catalog snapshot [schema.json](schema.json); bản V39 cũ giữ [schema-bea52f66.json](schema-bea52f66.json). Đây là psql catalog check, Flyway validation được suite migration kiểm riêng.
- Kết quả52test/run-01 chỉ cho baseline cũ; không gọi là kết quả cuối9c52b055. Đã chạy bộ chọn lọc mở rộng contract/architecture/migration/alert + advisory v4/controller/local HTTP adapter/threshold/trace/recipient/history PostgreSQL.
- Chưa gọi hosted SystemOne, không deploy/reseed/shared QA, không chạy browser/full product/load/cloud hoặc scan dependency mới.

Kết quả Gradle cuối: **exit0,20suites/207cases,205executed pass,0fail/0error,2skip**. Hai skip là hostedPrimaryDetailedOutcome/hostedConfiguredFallbackChainUsesSharedBudget, cần RUN_ADVISORY_HOSTED_QA=1; không bật/call hosted cho task docs. Local HTTP adapter/negative/timeout và PostgreSQL tests đã chạy. BUILD SUCCESSFUL1m32s, có deprecation warnings Jackson2 compatibility giữ theo source. Exact command/counts tại [summary](contract-advisory-v40-check.json), stdout nguyên nội dung trong [output JSON](contract-advisory-v40-output.json) kèm SHA256.

Generator4inventories --check và document_register --check exit0. Validator cuối phân loại1688file baseline, giữ1376file FE/evidence không đổi byte,40migration/37tables/5views/458columns/53operations/48codes, đủ42BR/34BRL/53FR/32NFR/34AC và kiểm local file links; [report](docs-validation.json). Không sửa contract test/source để làm pass. Scope exclude external URLs và mọi anchor lịch sử; các anchor Markdown trực tiếp tới phần đã thay được giữ alias.

Git: ba commit docs ban đầu được rebase lên9c52b055, bản cũ giữ nhánh codex/docs-alignment-bea52f66. Working tree chỉ docs diff trước commit cập nhật v4; untracked presentation/HTML/.DS_Store và stash ban đầu vẫn giữ. Không push/merge remote/deploy. Cleanup chỉ dừng container catalog thuộc task; không prune volume/container khác. [run-01](run-01.md) giữ lịch sử lần đầu, gồm lỗi catalog và sửa notice evidence.
