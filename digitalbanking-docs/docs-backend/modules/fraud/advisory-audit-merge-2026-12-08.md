# Hợp nhất audit và Transfer Advisory ngày 08/12/2026

> **Hồ sơ theo ngày/commit.** Kết quả, blocker, rollout và chữ ký bên dưới chỉ theo mốc được ghi. Xem [hiện trạng main](../../../reconciliation/current-state.md) và [phiếu cuối](../../../reconciliation/evidence/run-02.md); không suy status cũ cho release mới.

User yêu cầu giữ thay đổi audit-E2E, sau đó chỉ đạo “thực hiện merge đi”. Trong lúc thực hiện, user chốt: “phần stash của AI chưa stash pop vội ... xử lý xong hết merge rồi tôi commit đã mới stash pop”. Vì vậy lượt này chỉ resolve/kiểm merge hiện tại, không apply/pop stash, không tự commit/push hoặc nghiệm thu production.

Nguồn: HEAD6b1ada9c, incoming b6f220f2, stash a1d0cc71. Các backup refs codex/backup-merge-head-20261208, codex/backup-audit-incoming-20261208 và codex/backup-advisory-stash-20261208 giữ các mốc gốc. Index và nội dung conflict trước sửa được giữ trong .git/merge-backup-20261208. Không xóa stash.

## Lịch sử migration tích hợp

Audit V1–V33 giữ nguyên. Các migration AI dùng version mới, giữ thứ tự dependency:

| Version AI cũ | Version tích hợp | Nội dung |
|---|---|---|
| V27 | V34 | Advisory classifier config |
| V28 | V35 | Advisory completed-activity indexes |
| V29 | V36 | Transfer purpose |
| V30 | V37 | Advisory rule policy |
| V31 | V38 | Advisory assessment trace |
| V32 | V39 | Trace-transfer binding, sau V38 |

Đây là chuỗi tích hợp dành cho DB mới hoặc DB đã đi đúng chuỗi audit. DB QA advisory cũ đã áp version AI cũ không được dùng chuỗi mới trực tiếp. Không sửa Flyway history, không repair hoặc reset DB/volume. Các mốc V27–V32 trong evidence cũ vẫn mô tả đúng lịch sử của lượt kiểm đó; mapping bảng này không sửa lại kết quả cũ.

## Trạng thái lịch sử trước stash pop

Phần dưới mô tả lượt merge trước khi tích hợp stash, không phải trạng thái hiện hành. Sau stash pop, các thay đổi AI đang được hợp nhất trên HEAD `a79025eb`; V39 thay V32 binding cũ. Kết quả checks bản mới sẽ được ghi tại evidence tiếp nối; không kế thừa kết quả cũ làm bằng chứng mới.

Đã resolve và stage để user commit, không còn conflict index/marker source hoặc trùng version migration. Giữ code/test/evidence audit; ghép security routes và staff advisory baseline của HEAD, bảo toàn appendix nghiệp vụ hai nhánh. Regenerate types từ contract1.5.0 đã hợp nhất, không apply stash1.8.0.

Node22.14.0:301FEtest pass/1skip, typecheck/lint/format/API-check/build đạt. Backend compile đạt sau sửa2import MockMvc sang Boot4; nhóm regression đầu150pass/7HTTP-fail/1skip, sửa package auto-config exclusions trong HTTP test rồi rerun HTTP+architecture đạt. Kết quả theo class cuối157pass/1skip/0fail, gồm71TransferT2 và các test canonical/migration/threshold/trace/security. Không gọi đó là full backend gate. [Phiếu kiểm](../../../docs-frontend/evidence/FE-MERGE-AUDIT/2026-12-08-6b1ada9c/run-01.md) ghi lượt lỗi/rerun và giới hạn.

Source/docs whitespace check đạt ngoài artifact lịch sử;18dòng whitespace trong incoming CSV/log/patch evidence được giữ nguyên byte. Chưa commit/push, không apply/pop/drop stash. AI scenarios-v3/OpenAPI1.8.0 vẫn nằm trong stash, chưa thuộc bản này. Không đổi DB/volume QA hoặc chạy runtime/browser/provider mới.
