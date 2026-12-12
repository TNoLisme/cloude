# Phiếu chạy task DOC-ROOT-README / run-08

## 1. Định danh và đầu vào

| Trường | Giá trị |
|---|---|
| Ngày / người thực hiện | 2026-12-11, Asia/Bangkok; Codex |
| Task cha / con | DOC-ROOT-README — `digitalbanking-docs/docs-frontend/management/03-work-tracker.md` |
| FE SHA / working tree | Commit nền theo phiếu run-07: `c250c9c49ef38952c053ae0c389488a5ef37e5bc`; working tree đã dirty trước lần chạy. README/tracker và phiếu run-05..07 đã có thay đổi trước đó; không quy nội dung đó cho run-08. |
| BE SHA / môi trường | Không sửa/chạy backend; không gọi API/AWS; chỉ đọc source/config. |
| Contract | OpenAPI v1 1.5.0; không sửa. Transfer controller/DTO được đọc là candidate chưa đăng ký runtime, theo `BE-TRF-03`. |
| Mức chứng minh | Đọc source và tĩnh; không chạy k6, không phát request ghi, không đo tài nguyên trên backend. |
| Nguồn đã đọc | `stress-test/plot_stress.py`, `stress_report_draft.md`, `scripts/seed_demo_aws.py`, auth/account/transaction/transfer controllers, `SessionAuthenticationFilter`, `SessionCsrfTokens`, `TransferCreateInput`, `BE-ID-TEST-03`, `BE-TRF-03`, `digitalbanking-backend/compose.yaml`, root README; FE README/tracker/roadmap/lifecycle/template; `docs-common/design/05. Modules contract.md`. |
| Phạm vi được phép | Yêu cầu trong chat ngày 2026-12-11: hoàn thiện stress tooling read/write, resource sampler local/SSH, notebook tiếng Việt. Cập nhật README mục 6 và tracker/evidence. Không chạy benchmark hay ghi database. |

## 2. Kiểm tra sẵn sàng

| Phụ thuộc / GAP / câu hỏi | Căn cứ và ảnh hưởng | Quyết định người dùng, ngày và nguồn | Có được tiếp tục? |
|---|---|---|---|
| Transfer runtime/provider | `TransferController` nằm ngoài banking scan root, candidate chưa đăng ký qua `TransferHttpConfiguration`; `BE-TRF-03` yêu cầu providers/migration/orchestrator sẵn sàng trước tích hợp. | Yêu cầu tooling của người dùng chat 2026-12-11; điều kiện BE chưa được owner xác nhận trong phiên. | Có thể viết tool bị khóa rõ; không phát request ghi cho tới khi xác nhận runtime, disposable accounts và test session/CSRF. |
| Step-up và idempotency | Candidate controller map `StepUpRequired` sang 428; 428 không chứng minh record terminal. Replay/conflict chỉ kiểm khi request đầu trả 201/422. | Hợp đồng/source hiện có. | Có, với kiểm tra mismatch rõ và không giả định 428 thành replay/conflict. |
| DB resource sampler | Compose dùng `postgres:16-alpine`, DB `digital_banking`, user superuser `postgres`; sampler đọc `pg_stat_activity` bằng local container exec/remote host. | Yêu cầu người dùng chat 2026-12-11; Compose đã đọc trực tiếp. | Có, không xuất password. |
| Readiness GET/profile | Các controller GET và session filter đã đọc; chưa chạy API thật/browser. | Yêu cầu người dùng chat 2026-12-11. | Có, công cụ giới hạn loopback mặc định; runtime readiness vẫn chưa được chứng minh. |

## 3. Thay đổi và kịch bản

- `stress-test/k6_read.js`: arrival rate ramp 1→4→8→12→16→20 request/s, 5 bậc × 12 giây × `DURATION_SCALE`; scale 1 = 60 giây, scale 10 = 10 phút. Ba GET endpoints. K6 summary ghi `stress-test/raw/k6_read_summary.json`; hỗ trợ stream qua `--out json=stress-test/raw/k6_read_stream.jsonl`. Session token nhận từ môi trường; remote target bị chặn mặc định.
- `stress-test/k6_write_contention.js`: counter 2xx/409/428/429/5xx/other; replay cùng key/payload, conflict cùng key khác payload, cùng source account 2 arrival/s trong 30s (tối đa 4 VU). Bị khóa nếu thiếu `ENABLE_WRITE_TESTS=1`, cookie/CSRF/account IDs; max duration 60s. Summary: `raw/k6_write_summary.json`.
- `stress-test/collect_resources.sh`: local hoặc SSH strict-host-key; CSV header theo alias của `plot_stress.py`, lấy tổng CPU/memory các container Docker, RAM% trên host và DB active/lock-waiting từ PostgreSQL 16. Mẫu cách nhau 2s. Khi Docker không khả dụng, CPU/RAM trống thay vì số 0 giả.
- `stress-test/stress_test_report.ipynb`: dùng `plot_stress.py` cho parser JSON/JSONL và resource series; tổng hợp metrics, bảng DataFrame và 5 biểu đồ inline + PNG.
- Root README mục 6 ghi cách chạy an toàn, output, giới hạn 428/provider và đúng tên PNG; tracker DOC-ROOT-README vẫn Chờ review.

## 4. Đối chiếu hoàn thành

| Đầu ra / AC | Expected | Actual | Trạng thái | Evidence / command |
|---|---|---|---|---|
| k6 GET | Ba endpoint, ramp 60s–10m, summary + stream | Có script/config; chưa chạy k6 vì binary không có trong PATH và không xác nhận runtime/API readiness | Chưa chạy | `stress-test/k6_read.js`; rà source |
| k6 POST | Case replay/conflict/contention; counter statuses; summary | Có script với opt-in gate; chưa phát request để tránh side effect tài chính và controller candidate chưa runtime-ready | Chưa chạy | `stress-test/k6_write_contention.js`; `BE-TRF-03` |
| Resource CSV | Schema đúng, local/SSH, 2s | Script được cập nhật; chưa chạy sampler thực tế để tránh ghi đè `raw/resources.csv` và không cần đo lúc này | Chưa chạy | `stress-test/collect_resources.sh` |
| Notebook/plots | Parser chung, DataFrame, 5 PNG inline + saved | Notebook và plotting cells được chuẩn bị; cần smoke-run với fixtures cô lập trước khi khẳng định đạt | Chưa chạy | `stress-test/stress_test_report.ipynb` |
| README/tracker | Tài liệu hướng dẫn + bằng chứng/task link | README mục 6 và tracker cập nhật; mục 7 tiếp tục mở, DOC-ROOT-README Chờ review | Pass — tài liệu | Root README §6; tracker row |

## 5. Tài liệu và review

| Hạng mục | Kết quả / liên kết |
|---|---|
| Feature / standards / design / local guide | Không thay đổi feature, API, OpenAPI hay backend; cập nhật root README theo yêu cầu. |
| Tracker / GAP | DOC-ROOT-README tiếp tục Chờ review; stress tool evidence tại phiếu run-08; mục 7 còn mở. Transfer runtime/provider readiness còn là điều kiện trước khi chạy write. |
| Review UI của người dùng | Không áp dụng; chưa có review task docs. |
| Review tích hợp / PR | Không có; không commit/merge. |
| Readiness / xác nhận merge | Không yêu cầu commit/merge. |

## 6. Kết quả lần chạy

Tooling/docs đã được soạn theo yêu cầu; không có lượt chạy tải, không có kết quả D5 và không có bằng chứng API/browser/DB invariant. Write load vẫn opt-in vì có thể chuyển tiền; chỉ dùng session/CSRF/account test synthetic trên môi trường cô lập khi BE xác nhận endpoint/provider đã sẵn sàng. Notebook cần chạy smoke bằng fixture không nhạy cảm; không coi việc tạo script/biểu đồ là kiểm thử thành công.
# Phiếu chạy task DOC-ROOT-README / run-09

## 1. Định danh và đầu vào

| Trường | Giá trị |
|---|---|
| Ngày / người thực hiện | 2026-12-11, Asia/Bangkok; Codex |
| Task cha / con | DOC-ROOT-README — `digitalbanking-docs/docs-frontend/management/03-work-tracker.md` |
| FE SHA / working tree | Commit nền theo run-08: `c250c9c49ef38952c053ae0c389488a5ef37e5bc`; working tree đã dirty trước lượt này; README/tracker và phiếu run-01..08 có thay đổi trước đó. Không gán thay đổi trước đó cho run-09. |
| BE SHA / môi trường | Không sửa/chạy backend; chỉ đọc source mapping, security/config. Không gọi API/AWS. |
| Contract | OpenAPI v1.5.0 (`digitalbanking-docs/openapi/digital-banking-v1.yaml`); không sửa. |
| Mức chứng minh | Đọc trực tiếp source và kiểm tra tĩnh inventory/Markdown; không khẳng định API runtime hoặc browser. |
| Nguồn đã đọc | Root `README.md` §§1–3, OpenAPI v1.5.0; toàn bộ `@RestController`/`@RequestMapping` và method mappings dưới `digitalbanking-backend/src/main/java/`; `BackendApplication`, `TransferCompositionConfiguration`, `TransferRuntimeConfiguration`, `TransferAdvisoryConfiguration`, `application.yml`, `SecurityFilterChainConfig`, `SessionAuthenticationFilter`, national-ID/transfer controllers; `docs-common/07. API contracts.md`, `docs-common/design/04. security.md`; FE README, tracker, roadmap, lifecycle, template và run-08. |
| Phạm vi được phép | Yêu cầu người dùng trong chat ngày 2026-12-11: nối Mục 4 vào README, giữ nguyên Mục 1–3; kiểm kê trực tiếp REST controllers và đối chiếu OpenAPI; tạo đúng bốn bảng với bốn cột và relative link tới OpenAPI. |

## 2. Kiểm tra sẵn sàng

| Phụ thuộc / GAP / câu hỏi | Căn cứ và ảnh hưởng | Quyết định người dùng, ngày và nguồn | Có được tiếp tục? |
|---|---|---|---|
| Hai mapping source chưa có OpenAPI operation | `POST /api/v1/customers/me/national-id` và `POST /api/v1/admin/retention/holds` có controller nhưng không có operation trong YAML. Theo yêu cầu, ghi nhận trong chú thích inventory; không sửa contract. | Chat người dùng 2026-12-11 yêu cầu chỉ liệt kê controller hiện tại và đối chiếu OpenAPI. | Có; mô tả trạng thái source-only, giữ OpenAPI nguyên trạng. |
| Operation OpenAPI thiếu mapping/controller | `POST /api/v1/auth/passcode/verify` được quảng bá trong OpenAPI nhưng grep trực tiếp không có handler; FIDO controller có `POST /api/v1/auth/fido/verify` riêng. | Yêu cầu người dùng 2026-12-11; nguồn mapping và YAML được đọc. | Có; không thêm operation/controller giả. |
| Transfer routes và advisory | `TransferCompositionConfiguration` import `TransferRuntimeConfiguration` khi `app.transfer.enabled` true/missing; Advisory config conditionally creates endpoint only when `app.transfer.advisory.enabled=true`, default false. | Source/config hiện tại; không phải quyết định runtime môi trường cụ thể. | Có; ghi rõ điều kiện trong README. |
| Mức kiểm chứng | Không khởi chạy BE; static source scan không xác nhận điều kiện bean/runtime ngoài source/config. | Giới hạn lượt chạy được ghi rõ. | Có, với nhãn source/config, không tuyên bố API runtime đã test. |

## 3. Thay đổi và kịch bản

- Nối `## 4. Đặc tả API chính` sau Mục 3; giữ nguyên Mục 1–3.
- Thêm đúng bốn bảng: Xác thực, Tài khoản, Chuyển khoản & Giao dịch, Quản trị & Phê duyệt Maker-Checker; mỗi bảng có bốn cột theo yêu cầu.
- Inventory lấy từ annotation controller/method trực tiếp; Springdoc bị loại khỏi API v1. Đối chiếu operation/mapping, ghi hai POST source-only và một alias OpenAPI không có controller ở phần chú thích, không ghi thành hàng endpoint.
- Ghi điều kiện default-off advisory và đăng ký transfer controller trong runtime composition; không khẳng định request đã chạy.
- Cập nhật dòng và nhật ký DOC-ROOT-README trong tracker; task vẫn Chờ review.
- Không sửa backend, OpenAPI, Mục 1–3; không chạy API/browser/AWS.

## 4. Đối chiếu hoàn thành

| Đầu ra / AC / FET | Expected | Actual | Pass/Fail/Blocked/Chưa chạy | Evidence / command / timestamp |
|---|---|---|---|---|
| Bốn nhóm và cấu trúc bảng | Đúng bốn nhóm; bốn cột chỉ định | README có đủ bốn heading và đúng header bốn cột ở mỗi bảng | Pass — kiểm tra tĩnh | Inline Bun validator sau lần sửa cuối, 2026-12-11 |
| Route controllers | Liệt kê controller routes hiện có, loại Springdoc; map source/OpenAPI | Kết quả inventory/parser của run-09 đã được đính chính trong run-11: 29 khai báo controller, 53 method mappings API v1 trên 28 lớp có mapping; README hoàn tất 53 hàng. | Được đối chiếu ở run-11 | Nguồn source + OpenAPI v1.5.0; validator Bun, 2026-12-11 |
| So khớp OpenAPI | Chỉ operation có controller; mismatch được phân biệt rõ | Không có mismatch sau chuẩn hóa prefix `/api/v1` và biến path: 53 mapping source tương ứng đủ 53 OpenAPI operations. | Pass — validator tĩnh run-11 | YAML v1.5.0; source toàn controller; inline Bun validator, 2026-12-11 |
| Link và bảo toàn phần trước | Relative OpenAPI URL đúng; Mục 1–3 không thay đổi | README link relative đến YAML; section được nối sau ERD | Pass — kiểm tra tĩnh | Root README sau chỉnh sửa, 2026-12-11 |
| API runtime/browser | Không tuyên bố runtime nếu chưa chạy | Không chạy backend/API/browser; quyền/status ghi từ security/controller/OpenAPI | Chưa chạy | Không có runtime evidence; 2026-12-11 |

## 5. Tài liệu và review

| Hạng mục | Kết quả / liên kết |
|---|---|
| Feature / standards / design / local guide cần đồng bộ | Root README §4; đối chiếu OpenAPI v1.5.0, `docs-common/07. API contracts.md`, `docs-common/design/04. security.md`; không đổi hành vi/contract. |
| Tracker / GAP | DOC-ROOT-README giữ Chờ review; tracker ghi run-09 và Mục 5, 7 còn mở. |
| Review UI của người dùng | Không áp dụng; chưa có review task docs. |
| Review tích hợp / PR | Chưa có; không commit/merge. |
| Readiness / xác nhận merge | Không yêu cầu commit/merge. |

## 6. Kết quả lần chạy

Mục 4 được nối vào README với bốn bảng và relative OpenAPI link. Kết quả inventory ở run-09 được ghi có giới hạn: 29 controller classes và source route count phụ thuộc parser annotation; cần sửa validator alias handling trước khi kết luận số route/tập sai khác. Không có API/browser/runtime evidence. Task DOC-ROOT-README giữ Chờ review; Mục 5 và Mục 7 tiếp tục mở.
