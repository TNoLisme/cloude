# DOC-MAIN-ALIGNMENT — run-01

- Ngày: 12/12/2026 (Asia/Ho_Chi_Minh).
- Nguồn: yêu cầu người điều hành trong chat hiện tại; toàn quyền đồng bộ docs ngoài frontend theo code main.
- Baseline ban đầu: `c250c9c4`, main chậm remote 8 commit.
- Baseline đối chiếu: `bea52f66` (`origin/main` sau fetch HTTPS).
- Quyết định: source main là căn cứ mô tả sản phẩm đã chốt; không thay đổi nghiệp vụ/code để làm khớp thiết kế cũ. Giữ hồ sơ lịch sử đúng ngày/commit; không ghi thay phê duyệt BA/Security/Cloud.
- Bảo toàn local: nhánh `codex/backup-main-before-docs-20261212`; tracked edits được giữ bằng stash có nhãn `codex: preserve tracked local edits before docs alignment 2026-12-12`. File thiết kế consistency và `.DS_Store` chưa được nhập vào bản chốt. Các file thuyết trình, HTML chưa tracked giữ nguyên tại workspace.
- `git fetch origin`: exit 128, SSH `Permission denied (publickey)`.
- `git -c credential.interactive=false fetch https://github.com/TNoLisme/cloude.git main:refs/remotes/origin/main`: exit 0.
- `git merge --ff-only origin/main`: exit 0, cập nhật c250c9c4 → bea52f66; không reset cưỡng bức, không push.
- Đọc OpenAPI bằng PyYAML: 3.1.0, info.version 1.5.0, 53 operations, 48 ErrorCode.
- Dựng PostgreSQL 16 riêng trong container `codex-docs-baseline-20261212`, không publish port/volume. Lượt đầu thiếu GRANT CREATE cho migrator (exit 3); bổ sung đúng quyền tương ứng bootstrap repo rồi chạy lại V1–V39 thành công. Đây là thực thi SQL theo thứ tự, không phải chạy Flyway validator. Kết quả: 37 bảng, 5 view, 454 cột kể cả cột view; không tính flyway_schema_history vì lượt này chạy psql.

## Kiểm tra cuối

### Thay đổi

-78 trang hiện hành được soạn/cập nhật, gồm nguồn nghiệp vụ/thiết kế, hướng dẫn backend/module/deploy, các index và README/progress; bổ sung Recipient đã có code nhưng chưa có mục tài liệu riêng. Generated API/DB/module/config inventories giữ chữ ký và data dictionary thay pseudo-interface/DDL cũ.
- Giữ42BR/34BRL/53FR/32NFR/34AC, sửa các hành vi password/OTP/passcode/WebAuthn, limit/step-up, T1/T2/recovery, audit/hold/archive, rule+SystemOne/trace V39 theo source. NFR/AC là mục tiêu/oracle, không tự coi pass.
-215 tài liệu task/kế hoạch/tham khảo được thêm chỉ dẫn lịch sử, cùng hai kế hoạch timeline/staffing và integration index. Body hồ sơ cũ giữ ngữ cảnh gốc; evidence con giữ nguyên byte.
- Bảng stress summary647request/342samples cũ không khớp notebook757request/62samples. Đồng bộ summary/readme theo output đã lưu và ghi provenance; không có raw k6/resources trong checkout tracked, không chạy lại tải, không tái tạo ảnh. Bỏ kết luận unsupported về latency transfer2xx/invariant/PENDING/CPU toàn EC2. CSV summary là bảng docs dẫn nguồn, không raw run mới.
- Tài liệu FE, FE/mock v2, code Java/tests/migrations, workflow và YAML contract giữ nguyên. Không sửa ảnh/notebook/raw evidence để làm khớp main.

### Lệnh và kết quả

| Kiểm tra | Kết quả thực tế |
|---|---|
| PostgreSQL16 disposable: psql canonical V1–V39 sau cấp CREATE đúng bootstrap | Exit0,37tables/5views/454columns (kể cả view); catalog snapshot tại schema-bea52f66.json. Không phải Flyway validator. |
| Targeted Gradle lần đầu (8suites) | Exit1,48tests/1fail; ErrorContractTest đọc heading4.3.1→4.3.7 của prose API. Giữ lại formal error catalog48codes/thứ tự thay vì sửa test. Log contract-check-red.json. |
| Targeted Gradle cuối, Java21,9suites | Exit0,52tests/0failure/0error/0skip; BUILD SUCCESSFUL27s. Exact command/suite counts tại contract-check.json; output contract-check-final.json. |
| generate_inventories.py | Exit0,4inventories; một lần gọi từ cwd backend sai path (exit2), chạy lại root thành công. |
| generate_inventories.py --check | Exit0, không drift API/DDL hash/module/config source. |
| document_register.py --check | Exit0;1477file baseline được phân loại (gồm artifact/ảnh và FE ngoài scope). |
| verify_docs.py lần đầu | Bắt17Markdown evidence con đã bị gắn notice. Đã bỏ notice/khôi phục nguyên byte từ baseline, giữ report docs-validation-red.json. |
| verify_docs.py cuối | PASS;1178file FE/evidence được kiểm byte không đổi;2592local file links tồn tại; đủ mã yêu cầu,39migration,53operations/48codes. Xem docs-validation.json. |
| Markdown tables của78current docs |0mismatch số cột; giữ10anchor đang được hồ sơ cũ dẫn tới phần tương ứng mới. |
| git diff --check | Exit0 trước commit. |
| Cleanup | docker stop codex-docs-baseline-20261212 exit0; container --rm không publish port/volume được dừng, không prune tài nguyên khác. |

Gradle cuối: từ digitalbanking-backend, `JAVA_HOME=/Library/Java/JavaVirtualMachines/temurin-21.jdk/Contents/Home bash ./gradlew --no-daemon --max-workers=1 test --tests '*IdentityOpenApiContractTest' --tests '*AdminOpenApiContractTest' --tests '*TransferApiContractTest' --tests '*ErrorContractTest' --tests '*CanonicalMigrationChainPostgreSqlIntegrationTest' --tests '*ModuleBoundaryArchTest' --tests '*AuditBoundaryArchTest' --tests '*TransferBoundaryTest' --tests '*AdminAlertRulesTest' --console=plain`.

### Giới hạn và Git

Chỉ chạy các suite phù hợp docs/contract/migration/architecture/alerts; không chạy full product suite/perf/browser/load/cloud hoặc scan dependency mới. Local links kiểm file tồn tại, không chứng minh external URL/anchor lịch sử mọi nơi; các anchor đang được Markdown dẫn trực tiếp tới trang sửa đã giữ tương thích. Evidence GO-LIVE05/12 không được áp sang current revision, thiếu raw stress không được lấp bằng dữ liệu mới giả.

Working tree trước thay đổi đã được ghi đầu phiếu; các untracked presentation/HTML/.DS_Store của người dùng giữ nguyên. Bản soạn dựa bea52f66, kiểm khi đang có docs diff trên main. Commit local tách hồ sơ đối chiếu, đặc tả hiện hành và chỉ dẫn lịch sử; không push/merge/deploy. Stash local ban đầu giữ để người dùng phục hồi riêng, không áp lại file thiết kế cũ lên tài liệu vừa đồng bộ.

> Mốc này là lịch sử bea52f66. Remote đã lên9c52b055 khi kiểm cuối; xem run-02.md cho source/schema/contract và test cuối sau rebase.
