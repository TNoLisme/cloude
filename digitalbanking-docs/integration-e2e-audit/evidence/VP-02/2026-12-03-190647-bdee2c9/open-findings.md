# Gate BE còn mở sau sửa fixture VP-02

Kết quả hiện tại dựa trên [full check](backend-check/summary.json), [lượt xác nhận cuối](final-confirmation/summary.json) và [lượt có timeout](final-fixture-gate/summary.json). Không đổi expected, sửa runtime hoặc đánh dấu các ca này Pass trong VP-02.

| ID | Thực tế và mức chứng minh | Nơi xử lý / điều kiện đóng |
|---|---|---|
| VP02-F01 | `TransferBoundaryTest.productionTransferDependsOnlyOnProviderPublicApis`: `TransferRuntimeConfiguration` có annotation member trỏ `ledger.config.LedgerPostingConfiguration`, vi phạm rule chỉ dùng public API. Fail trong full check và xác nhận cuối; hai class ArchUnit khác vẫn22/22 nhưng không thay thế rule này | [VP-08](<../../../vu phuong/tasks/VP-08.md>), Transfer/Ledger/bootstrap owner. Đọc Modules contract §9 và composition root; sửa wiring đúng boundary rồi chạy lại toàn bộ architecture + integration liên quan. Không nới rule hoặc bỏ class khỏi scan |
| VP02-F02 | `DeviceMfaLoginHttpIntegrationTest.gatewayFailureCannotIssueSessionOrAuthorizeCapturedUndeliveredProof`: expected503, actual409. Fail ở full check và xác nhận cuối; class26/27. Cần điều tra nhánh verify proof đã bị gateway từ chối, không đổi expected theo runtime chỉ để xanh | [VP-20](<../../../vu phuong/tasks/VP-20.md>), Identity/Notification. Đối chiếu lifecycle/error catalog, giữ fail-closed/no-session/no-authorized-proof, chạy lại nguyên suite và delivery integration |
| VP02-F03 | Lượt final-fixture-gate: `AdminMakerCheckerPostgreSqlIntegrationTest.twoCheckersApplyOnlyOnce(roles)` timeoutHTTP20s lúc xin `firstProof` (trước barrier/race). Class29/30 trong lượt đó; đạt30/30 trong suites-after, full check và final-confirmation với cùng timeout/assertion. Chưa xác định root cause hoặc chứng minh hết gián đoạn | QA/Admin/Identity kiểm tài nguyên, HTTP/SMS timeline và lặp vector trên môi trường có telemetry. [Metadata HTTP đã lọc](final-fixture-gate/admin-http-log.json) chỉ có các request hoàn tất, max1398ms; không chứng minh request timeout đã tới/chạy xong BE. Giữ failure và không tuyên bố đã sửa flaky |

Lượt final-fixture-gate ghi wall-clock từ19:29:39 đến19:35:58, trong khi elapsed monotonic của runner là243,93s. Chênh lệch đồng hồ được giữ như dữ kiện môi trường, chưa dùng làm kết luận nguyên nhân timeout.

## Fixture đã xử lý, không còn là blocker cũ

- V25/V26 và các count/delta/history expectation cũ: so đầy đủ canonical resource + history + checksum. Ba negative PostgreSQL cases đạt.
- Schema consent Customer V22 và Auditor FRAUD_READ V25: expectation cập nhật theo nguồn; không mở thêm permission profile.
- Maker ID1 va bootstrap V21 trong LimitAdminHttpIT: maker riêng90001, username và user ID được assert; bootstrap được giữ. Suite đạt28/28 sau sửa.
- Hai Common WebMvc slice nạp cả Transfer qua application bootstrap: đặt `app.transfer.enabled=false` chỉ trong hai annotation WebMvcTest, không tắt Transfer ở bài tích hợp thực. ContextHttpTest3/3, ErrorHttpTest14/14 trong xác nhận cuối; giữ toàn bộ assertion HTTP/trace/error.

VP-02 đã bàn giao sửa fixture, nhưng **gate BE chưa phục hồi hoàn toàn**. Task giữ Bị chặn ở gate; phần điều tra/sửa production thuộc task tương ứng, không tạo vòng phụ thuộc mới trong bảng task. Các phần đã rõ của VP-08/20 có thể bắt đầu độc lập; full release gate phải chạy lại trên revision đã sửa các blocker. PR/review/merge/release chưa được phê duyệt trong lượt này.

## Cập nhật sau phiên sửa blocker

Các kết quả trên giữ nguyên theo lượt fixture lịch sử. [Phiên sửa và full gate mới](../2026-12-03-195549-vp02-repair-bdee2c9/run.md)
đã đạt **2.439/2.439**,0 Fail/Error/Skip. F01/F02 đã sửa; F03 có power timeline, hardening transport/runner và các lượt kiểm không timeout,
không khẳng định nhân quả tuyệt đối khi thiếu trace client cũ. Dựng lại source khớp hash xác nhận stack line188 là **secondProof**,
trước barrier; chú thích firstProof ở phần lịch sử chưa chính xác. [Đối chiếu source](../2026-12-03-195549-vp02-repair-bdee2c9/admin-stack-source.json).
