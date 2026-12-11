# BE-AI-04 — Dữ liệu lịch sử để kiểm browser C3/C4

> **Hồ sơ theo ngày/commit.** Kết quả, blocker, rollout và chữ ký bên dưới chỉ theo mốc được ghi. Xem [hiện trạng main](../../../reconciliation/current-state.md) và [phiếu cuối](../../../reconciliation/evidence/run-02.md); không suy status cũ cho release mới.

Ngày07/12/2026. User đã duyệt đề xuất và cho phép build/restart BE/SMS, giữ DB/volume/credentials. Mã fixture đã bổ sung; chưa coi quyết định hoặc test là bằng chứng seed trên QA runtime. Audit synthetic ghi thời điểm seed thực tế, còn thời điểm giao dịch lịch sử nằm riêng trong state.

## Vì sao cần

C3/C4 hiện cần ít nhất ba giao dịch nền ở ba ngày UTC khác nhau, trước24h gần nhất, và đo được median khoảng cách. DB QA mới vừa seed trong ngày07/12; các transfer thật vừa tạo đều cùng ngày. Không thể tạo nền ba ngày bằng cách chỉ gửi thêm lệnh ở thời điểm hiện tại.

TransferSettlementAdapter.primaryClockTimestamp lấy store.primaryTime, SQL SELECT clock_timestamp() trên PostgreSQL primary. Không đổi đồng hồ, thêm request cho client chọn thời gian, sửa timestamp transfer đã có hoặc hạ minimum baseline để làm xanh test. Ba test SQL→policy trên Testcontainers đã kiểm C3/C4 với nền kiểm soát; chúng chưa thay browser trên QA runtime.

## Bộ fixture đã triển khai

- Nhóm actor riêng: `qa-history-sender`/`qa-history-receiver`, nguồn `000000000016`, đích `000000000017` và `000000000018`. Hai đích cùng thuộc một customer theo quyết định simulator. Whitelist actor/ID/fixture set và collision guards áp dụng trước khi thêm dữ liệu.
- Sáu khoản nền100.000 VND ở ba ngày UTC khác nhau; hai khoản escalated1.000.000 VND cho C3; một khoản gần100.000 VND cho C4. Tổng chín transfer kèm ledger, movement, reservation, usage effect và audit.
- Audit `occurred_at`/clock lấy giờ seed thật; `createdAt`/`completedAt` lịch sử ghi riêng trong state. Không giả audit đã tồn tại từ quá khứ.
- Seed chỉ chạy profile local; flag `app.qa.advisory-history-fixture`; references cố định; seed lặp không duplicate và partial set bị từ chối. Tắt flag không xóa dữ liệu. Không sửa timestamp để gia hạn cửa sổ.
- C3 deadline phải là thời điểm transfer escalated cũ nhất rời burst 30 phút, vì còn cần cả hai khoản cũ và nháp trong burst. C4 còn phụ thuộc điều kiện nhịp (2× median gap); deadline theo khoản gần nhất + nửa gap baseline. Log phải xuất deadline từ timestamp đã lưu, không tính lại từ thời điểm restart.

## Tác động và kiểm chứng

**Runtime run-03 đã áp dụng:** image history004c43f9… khớp913class source; chín transfer fixture kèm audit writer thật đã được seed vào DB QA hiện tại. Full runtime audit chain PASS, ledger18legs cân bằng; API C3/C4 tại1M WARNING/questionnull và999.999 NO_WARNING. Seed13:47:29.556511 ngày07/12/2026; với QA defaults/draft1M, C3 hết14:03:29.556512 cùng ngày, C4 hết01:37:29.556512 ngày08/12 (Asia/Bangkok). Không restart để gia hạn. Browser C3/C4 positive/đối chứng đã kiểm13:54–13:55 trước deadline, không câu hỏi/confirm enabled; không gửi transfer. [run-03](../../../docs-frontend/evidence/FE-REL-V1-AI-ADVISORY/2026-12-07-6b1ada9c/run-03.md) ghi giới hạn.

Snapshot giả lập không phải giao dịch thực sự đã xảy ra trước thời điểm seed. Deployment được user cho phép qua build và recreate backend/SMS, giữ nguyên DB/volume/credentials; không recreate PostgreSQL/xóa dữ liệu.

PostgreSQL integration tests cover actor/customer ownership, idempotency, guard partial/foreign/extra, chín transfer, ledger, movement, reservation, usage, balances và audit time. Kết quả unit/component/PostgreSQL không thay C3/C4 runtime/browser acceptance. Sau deploy cần ghi deadline ngay từ log seed, kiểm C3/C4 positive/negative bằng API/browser và audit chain. Nếu muốn chạy dài hạn, tạo workflow thêm fixture set mới nhất quán và giữ bộ cũ; không refresh timestamp.
