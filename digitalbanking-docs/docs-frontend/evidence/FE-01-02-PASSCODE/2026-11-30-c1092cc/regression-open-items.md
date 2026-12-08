# Regression còn mở sau lượt passcode

Ngày30/11/2026, source nền c1092cc có working tree nhiều task chưa commit. Full BE check chạy2446 tests,78 failures; snapshot tại [backend-full-check-summary.json](backend-full-check-summary.json). Không coi full check đạt từ subset.

Lượt acceptance sau sửa fixture/version/isolation đã chạy **745 tests,0 failures**: toàn Identity, các migration bị ảnh hưởng, MVC context/error, kiến trúc module chung và customer read. Trong đó đã kiểm lại nhóm từng lỗi: PasscodeHistory8, IdentityOpenAPI1, ContextHTTP3, ErrorHTTP14, LimitPersistence1, RoleLock migration1 và FreshMigration1 (tổng29 failures từ snapshot cũ). Các sửa này không đổi quyền hoặc nghiệp vụ production: quota cao chỉ ở credential-test, MVC slice tắt Transfer không thuộc phạm vi test, version/migration theo canonical mới.

**49 failures thuộc8 suites trong snapshot cũ chưa được sửa/chạy lại ở task passcode này:**

| Suite | Số lỗi ở snapshot | Dữ kiện và việc cần làm |
|---|---:|---|
| AdminHttpContractPostgreSqlIntegrationTest | 1 | Read spoof-scope trả danh sách rỗng thay vì maker approval. Kiểm fixture principal và scope SQL theo DEC-ADM-009; không nới quyền để khớp test. |
| LimitAdminHttpIT | 1 | DisplayName thực tế `__fraud_rule_bootstrap__`, test đòi `limit-fixture-1`. V21 seed bootstrap và fixture dùng ID1 đã có ở HEAD; cần tách fixture ID rõ ràng và kiểm lại. |
| AdminMakerCheckerPostgreSqlIntegrationTest | 30 | Lỗi setup/proposal tại helper line93, chưa có bằng chứng lỗi runtime passcode. Cần đối chiếu seed identity/role/privilege và contract maker/checker; không sửa permission ngầm. |
| TransferT0T1PostgreSqlIntegrationTest | 1 | HTTP authorization/ownership/TTL case không khớp assertion; cần phân tích seed/account owner và status thực tế. |
| TransferT2PostgreSqlIntegrationTest | 1 | Fraud explicit-block case thất bại. Cần kiểm fixture rules/threshold và phân biệt quyết định fraud tự động với Fraud Review read/write đã chốt. |
| NotificationTransactionalOutboxIT | 13 | Delivery metric/context/transaction assertions chưa đạt. Kiểm cấu hình worker và fixture wiring trước sửa production. |
| PackagedApplicationReadinessIntegrationTest | 1 | Packaged demo process thoát trước health; log tạm bị harness xóa khi close nên snapshot chưa cho root cause. Cần giữ log đã kiểm redaction và tái hiện riêng; không suy QA Docker đã chạy thành demo jar đạt. |
| TransferBoundaryTest | 1 | Vi phạm cụ thể: TransferRuntimeConfiguration import LedgerPostingConfiguration ngoài public api. Import này đã có ở HEADc1092cc. Cần đối chiếu composition root với Modules contract rồi sửa wiring/rule đúng phạm vi; không tắt architecture test. |

Đây là danh sách cần điều tra, không tự kết luận tất cả là lỗi baseline hoặc lỗi nghiệp vụ. Hai dữ kiện đối chiếu HEAD nêu trên đã đọc source bằng `git show`; các mục khác giữ trạng thái chưa rõ nguyên nhân. Giữ mở trước nghiệm thu/merge toàn repo; không gộp việc sửa các module khác vào passcode khi thiếu context/quyết định tương ứng.
