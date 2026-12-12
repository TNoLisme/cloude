# FE-MERGE-AUDIT / run-01

## 1. Định danh và đầu vào

08/12/2026, Codex, Asia/Bangkok. HEAD6b1ada9c; merge incoming b6f220f2 đang dở. User yêu cầu thực hiện merge, sau đó chốt chưa apply/pop stash AI và để user commit trước. Mức chứng minh: source/local automated checks, không browser/runtime acceptance. Nguồn: AGENTS, FE README/tracker/lifecycle/template/standards05, common Modules/API/security và history hai nhánh.

## 2. Kiểm tra sẵn sàng

Backup refs và index/working conflict được lưu trước sửa; xem [mapping migration](../../../../docs-backend/modules/fraud/archive/advisory-audit-merge-2026-12-08.md). Stash a1d0cc71 giữ nguyên. Không dùng DB QA cũ với chuỗi migration tích hợp; kiểm bằng Testcontainers cô lập. Không reset/deploy/đọc secret.

## 3. Thay đổi và kịch bản

Giữ nội dung audit và advisory baseline của HEAD: security endpoint permissions, staff route/panel, purpose test, docs appendix hai phía. Version migration audit V1–V33 giữ nguyên, AI baseline chuyển V34–V38. Stash scenarios-v3/OpenAPI1.8.0 chưa áp; contract lượt này1.5.0 giữ tương thích audit và advisory baseline. Regenerate types từ YAML, không sửa generated bằng tay. Giữ toàn bộ evidence audit, không dọn artifact.

## 4. Đối chiếu hoàn thành

| Kiểm tra | Kết quả thực tế |
|---|---|
| Conflict/index |0unmerged, không còn marker trong code và tài liệu nguồn đã kiểm |
| Migration |38file, không trùng version; toàn bộ blob migration audit incoming giữ nguyên;5file AI chỉ đổi tên, nội dung100% giữ nguyên |
| FE dependencies | Node22.14.0/pnpm10.34.9, frozen-lockfile install; giữ pin/lockfile incoming |
| FE tests |52file pass/1skip,301test pass/1skip;67.58s, Vitest4.1.12 |
| FE gates | Generate v1/v2, typecheck, lint, format:check, api:check và build exit0; build9.37s, vẫn có warning Zod annotation/chunk>500kB |
| Backend compile | Main compile đạt; test compile ban đầu lỗi2import AutoConfigureMockMvc cũ, đã đổi sang org.springframework.boot.webmvc.test.autoconfigure theo stack audit, compile test sau đó đạt |
| Backend regression | Lượt đầu158tests:150pass/7fail/1hosted-opt-in-skip. Cả7fail thuộc HTTP advisory do exclusion auto-config dùng package Boot cũ, vô tình khởi tạo Flyway/DB trong test HTTP không dùng DB. Đã sửa exclusion sang package Boot4 giống HttpSecurityTest của audit; rerun HTTP+architecture BUILD SUCCESSFUL1m15s. Không nới assertion/timeout. Theo từng class đã kiểm, kết quả cuối157pass/1skip,0failure/error; không cộng lặp22architecture của hai lượt |
| PostgreSQL/money | Canonical chain3, FraudV27 migration3, advisory threshold5, trace1, TransferT2 có71test đều pass trong lượt đầu trên container riêng. Không chạy toàn bộ backend suite hoặc runtime/browser |
| Diff hygiene | Source/docs ngoài artifact lịch sử:0whitespace error. Full staged check còn18dòng whitespace từ CSV/log/patch evidence incoming; giữ nguyên byte các artifact lịch sử, không normalize làm lệch hash |

Không có API/browser/provider hoặc giao dịch QA mới. Không chạy chuỗi migration mới trên QA cũ. Backend tests dùng container riêng do Testcontainers tạo.

## 5. Tài liệu và review

Quyền merge hiện tại có từ user; user giữ bước commit. Không push/merge remote, không nghiệm thu production. Tracker và migration mapping được cập nhật theo phạm vi thực hiện; evidence cũ giữ đúng revision.

## 6. Kết quả lần chạy

Đã resolve và stage phần merge hiện tại để user commit; không còn unmerged/marker trong phạm vi source/docs đã kiểm, migration không trùng version. Không apply/pop/drop stash hoặc tự commit. Stash vẫn a1d0cc712d90bf5c35cb6ae887034bdaf02c9265. User commit merge trước khi khôi phục stash AI; AI mới nhất chưa thuộc bản này. Khi khôi phục phải xử lý mapping V32 binding thành version còn trống (dự kiếnV39) và đối chiếu phần migration đã rename, không apply vào DB QA cũ. Kết quả merge local không là nghiệm thu browser/performance/production.

JUnit gốc và rerun được giữ riêng trong backend/build/merge-20261208/first-run và http-rerun (gitignored), không thay bằng chứng lượt lỗi thành pass. User nhận trạng thái Git đã stage; vẫn còn2file cache Python untracked, không đưa vào commit. Không dọn bằng chứng audit.
