# VP-08 · Đồng thời và tính nguyên tử trên PostgreSQL

Chạy từ root worktree `cloude-audit-E2E`, Java21, Gradle wrapper và Docker sẵn sàng. Runner dựng nguồn hiện tại với `--rerun-tasks`; Testcontainers PostgreSQL16 tạo DB riêng cho từng JVM. Không dùng Compose QA, không reset DB dùng chung, không đổi timeout, pool hoặc ngưỡng ứng dụng. macOS `caffeinate -i` giữ máy thức trong từng lệnh Gradle, giống guard VP-02.

Tạo folder evidence mới và chạy baseline **trước khi thêm/sửa test**:

```sh
VP08_EVIDENCE="$PWD/digitalbanking-docs/integration-e2e-audit/evidence/VP-08/<run-id>"
python3 'digitalbanking-docs/integration-e2e-audit/vu phuong/qa/vp08/run.py' baseline "$VP08_EVIDENCE"
python3 'digitalbanking-docs/integration-e2e-audit/vu phuong/qa/vp08/run.py' final "$VP08_EVIDENCE"
python3 'digitalbanking-docs/integration-e2e-audit/vu phuong/qa/vp08/run.py' stress "$VP08_EVIDENCE" --rounds 5
```

`baseline` chọn T2, TransferLimit, LedgerPosting và ba suite boundary. `final` thêm contract Ledger và migration candidate và bootstrap composition thật. `stress` chạy 5–10 vòng mới với hai biên funded10/20, hai chiều/cặp độc lập, tranh daily budget nhiều nguồn, 10 duplicate HTTP và duplicate executor; ba suite architecture vẫn bật. Runner dừng tại vòng Fail/Skipped/không có testcase và giữ bằng chứng vòng đó. Không chọn vòng xanh để thay một vòng đỏ. Thư mục lượt đã có sẽ bị từ chối ghi đè.

`JAVA_HOME` mặc định trỏ Temurin21 trên máy hiện tại; `DOCKER_HOST` mặc định socket Docker Desktop của operator. Có thể truyền hai biến chuẩn cho toolchain ở máy khác. Private raw log tạo tại `/tmp/cloude-vp08-*`, đường dẫn được in ra cho operator điều tra, không đưa vào Git. Evidence lưu log Gradle đã lọc và JUnit loại system-out/system-err/properties/message lỗi có thể chứa credential hoặc MVC dump; failure type/stack, tên ca, thời gian và SHA-256 XML gốc được giữ. Không coi redacted summary là thay thế raw log khi cần chẩn đoán lỗi.

`TransferAtomicityProbe` chỉ trong test: đọc PostgreSQL từ observer connection riêng, lấy snapshot trước/sau; kiểm đầy đủ seq/type/account/amount/currency/correlation và balanceAfter đối chiếu immutable Account movement. Các worker vẫn dùng transaction/connection ứng dụng độc lập. Trong race, một connection riêng của superuser Testcontainers chỉ thực hiện truy vấn đọc lấy `pg_stat_activity` mỗi50ms, giữ tối đa100 mẫu không chứa SQL text; ghi pool active/waiter peak và latency/SQLSTATE của worker. Đây là lấy mẫu theo chu kỳ, không phải trace chính xác từng lock acquire/release hoặc benchmark D5. Không dùng probe để nới deadline.

Snapshot fault bao gồm lỗi sau debit, sau credit trước movement witness, sau từng insert ledger, duplicate/readback/usage/outbox/terminal/C1. Các ca savepoint credit, C2 và commit không rõ được kiểm trong suite T2 hiện có. Ledger component suite dùng candidate schema và fault adapter/projection theo contract; T2 ghép provider thật trên Flyway canonical đếnV26 để chứng minh nguyên tử liên module. Mức chứng minh hai nhóm được ghi riêng trong báo cáo.

Có thể chạy thêm đúng một lượt chẩn đoán với `run.py diagnostic "$VP08_EVIDENCE/profiling-validation"`; bộ final cũng có thể chạy vào subfolder mới khi cần xác nhận thay đổi. Trong lượt VP-08 đầu, năm vòng stress dùng observer migrator chưa thấy được state/xact_start của banking_app. Bằng chứng và hạn chế được giữ nguyên ở pre-profile-source.json; helper hiện tại kiểm quyền pg_read_all_stats và dùng connection chẩn đoán riêng, không cấp thêm quyền cho banking_app/migrator hoặc đổi transaction tiền.
