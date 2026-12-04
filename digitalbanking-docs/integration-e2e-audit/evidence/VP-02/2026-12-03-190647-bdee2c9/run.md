# VP-02 / 2026-12-03-190647-bdee2c9

- Trạng thái: **Fixture đã xử lý; VP-02 Bị chặn ở gate BE**, chưa đánh dấu Hoàn thành. Hai Fail production còn tái hiện và một timeout gián đoạn đã được bàn giao.
- Người thực hiện: Codex theo yêu cầu người điều hành trong chat, 03/12/2026.
- Revision: audit-E2E@bdee2c9d2a06868bf8ed817a38d4382f283d3a70; working tree có thay đổi tài liệu/QA từ trước.
- Phạm vi: fixture/migration expectations và regression BE; không sửa migration đã phát hành hoặc nghiệp vụ runtime.
- Nguồn: VP-02, VP-01 evidence, baseline03/12 và nhóm00, BE-ARCH-00§8.5/8.6/11, Modules contract§12/14, canonical Flyway V1–V26, hai suite được giao và test support hiện có.
- Browser: không áp dụng; test HTTP BE/PostgreSQL Testcontainers riêng. Không reset stack QA VP-01.

## Nguồn và nguyên nhân đã đối chiếu

Đọc VP-02, quy trình chung trong folder `vu phuong`, VP-01 và baseline chuẩn bị 03/12, báo cáo nhóm00; BE-ARCH-00 §8.5/8.6/11; Modules contract §6/12/14/16; DEC-INT-017/020/022; Flyway/build config, PostgreSqlIntegrationTestSupport, fixture hai suite chính và các test migration liên quan. Khi full check phát hiện thêm va chạm maker, đọc thêm Limit E4 spec và IntegratedLimitReferences/IdentityUserQuery. Không có quyết định nghiệp vụ mới hoặc dependency module mới trong lượt này.

- Canonical source có V1–V26. V25 tạo read projections và quyền FRAUD_READ cho Auditor, V26 tạo quota resolve theo DEC-INT-022. Mốc V25 trong hai suite không còn đúng với chain được Spring/Flyway áp dụng.
- Gate mở rộng phát hiện expectation cũ ở các test nâng cấp từ V1/V7/V17/V22, schema Customer thiếu cột consent của V22 và mapping Auditor chưa có FRAUD_READ từ V25. Các expectation này đối chiếu được với migration/contract đã có; không đổi chính sách để làm test xanh.
- Tạo `CanonicalMigrationAssertions` dùng danh sách resource canonical đầy đủ, yêu cầu history khớp, không pending/unknown/failed/out-of-order, current đúng và validate checksum. Các target lịch sử giữ nguyên. Ba ca PostgreSQL riêng kiểm incomplete V25, checksum mismatch và history future ngoài source.
- Admin giữ assertion runtime `banking_app`, thêm guard URL của Testcontainer được sở hữu. Suite Session/Customer/Account giữ datasource test owner sẵn có và guard isolation; không coi suite này riêng lẻ là chứng minh least-privilege banking_app. Các test privilege V18/V23/recipient và Admin kiểm role thật riêng.
- Assertion nghiệp vụ hai suite không đổi: maker/checker, step-up binding, replay/conflict, race, rollback/audit, session/customer binding, masking/ownership và fail-closed vẫn được chạy.

## Kết quả trước/sau đã có

Các lệnh đều dùng Java21, PostgreSQL16 Testcontainers mới, Gradle một worker và `--rerun-tasks`. Không init script bỏ architecture. [Runner](run-tests.py) giữ exact command/cwd/timestamp/exit/source hashes và JUnit riêng từng phase; chọn tên phase mới khi tái lập để tránh ghi đè.

| Phase | Kết quả | Bằng chứng |
|---|---|---|
| suites-before | Exit1; 60 ca,29 Pass,31 Fail,0 Skip/Error. Admin0/30 do fixture max25/actual26; read7/8, một ca danh sách version; ArchUnit22/22 | [summary](suites-before/summary.json), [JUnit](suites-before/junit/), [Gradle](suites-before/gradle.log) |
| migrations-before | Exit1; 121 ca,111 Pass,10 Fail,0 Skip/Error. Có lỗi count/delta/full-chain/schema/RBAC cũ; phân loại rõ theo testcase | [summary](migrations-before/summary.json), [JUnit](migrations-before/junit/), [Gradle](migrations-before/gradle.log) |
| suites-after | Exit0; **63/63 Pass**,0 Fail/Error/Skip: Admin30/30, read8/8, negative migration3/3, ArchUnit22/22 | [summary](suites-after/summary.json), [JUnit](suites-after/junit/), [Gradle](suites-after/gradle.log) |
| backend-check | Exit1; **2.434 ca:2.414 Pass,20 Fail,0 Error/Skip**,870,46s. Đã chạy toàn BE trước sửa maker/cô lập Common slice. Các fixture migration mới đã qua;20 Fail gồm maker1,Common17,OTP1,boundary1 | [summary](backend-check/summary.json), [JUnit](backend-check/junit/), [Gradle](backend-check/gradle.log), [root causes](full-check-findings.json) |
| final-fixture-gate | Exit1; **190 ca:189 Pass,1 timeout,0 Error/Skip**. Tất cả migration/Limit/recipient/read đã đạt; LimitAdmin28/28. Admin29/30 do timeoutHTTP20s lúc xin firstProof trước race, không còn lỗi migration | [summary](final-fixture-gate/summary.json), [JUnit](final-fixture-gate/junit/), [Gradle](final-fixture-gate/gradle.log), [HTTP metadata](final-fixture-gate/admin-http-log.json) |
| final-confirmation | Exit1; **98 ca:96 Pass,2 Fail,0 Error/Skip**,119,08s. Admin chạy lại nguyên suite30/30, Common17/17, ArchUnit22/22; DeviceMfa26/27 và TransferBoundary1/2 | [summary](final-confirmation/summary.json), [JUnit](final-confirmation/junit/), [Gradle](final-confirmation/gradle.log) |

`suites-after` kéo dài 152,61 giây. Không dùng kết quả historical làm lượt hiện tại. Sau phase này chỉ chỉnh thứ tự import trước khi chạy full check; runner lưu source hash từng phase.

Không cộng các phase để tính số test duy nhất vì chúng có phần trùng. Sau full check chỉ sửa fixture maker Limit và isolation Common WebMvc; không chạy lại full2.434 ca để giả kết luận xanh khi hai lỗi production đã biết còn tồn tại. Lượt xác nhận cuối chạy cả hai class lỗi production và giữ chúng Fail. Timeout Admin vẫn là phát hiện gián đoạn, không được coi đã sửa chỉ nhờ rerun xanh.

## Phạm vi thay đổi và bảo toàn

[Patch](changes.patch), [manifest trước sửa](baseline.json), [manifest source](source-manifest.json), [self-review](review.md). Các Java thay đổi nằm dưới src/test. Không đổi runtime src/main, API, build/dependency hoặc migration SQL; hash cả26 file SQL đối chiếu baseline. QA Compose VP-01 và workspace dev2 không bị reset hay thay code runtime.

## Fixture bổ sung và phần còn mở

- LimitAdminHttpIT từng dùng makerID1, trùng `__fraud_rule_bootstrap__` do V21 seed. Dùng maker90001/limit-fixture-maker riêng, assert username/ID và khác bootstrap; không sửa user hệ thống hoặc migration. Suite28/28 sau sửa.
- Common WebMvc slice nạp TransferRuntimeConfiguration qua BackendApplication, thiếu MeterRegistry và các provider không thuộc slice. Đặt `app.transfer.enabled=false` chỉ trong hai WebMvcTest; giữ integration Transfer thật và assertion Common. Context3/3,Error14/14 đạt trong xác nhận cuối; không thay runtime config chung.
- **VP02-F01:** TransferBoundaryTest vẫn bắt annotation dependency sang `ledger.config.LedgerPostingConfiguration`, cần Transfer/Ledger/composition-root xử lý theo VP-08. Không bỏ rule hoặc loại class khỏi gate.
- **VP02-F02:** DeviceMfaLoginHttpIntegrationTest vẫn expected503/actual409 ở proof gateway chưa giao, cần Identity/Notification điều tra theo VP-20. Không sửa expected hoặc lifecycle trong VP-02.
- **VP02-F03:** một Admin HTTP timeout20s trước barrier; ba lượt khác đạt30/30. Metadata request hoàn tất max1398ms không đủ chứng minh nguyên nhân request timeout. Lượt này còn có chênh134,71s giữa wall-clock và monotonic; chỉ ghi dữ kiện môi trường, chưa quy nguyên nhân. Giữ failure cho QA/Admin/Identity điều tra và lặp có telemetry.

[Chi tiết bàn giao và điều kiện đóng](open-findings.md). Phần sửa fixture được bàn giao đầy đủ; tiêu chí đóng gate cuối của task để mở. Không thực hiện FE/browser/D5/deployment acceptance hoặc thay runtime production trong VP-02. Thay đổi còn uncommitted; chưa có PR/review độc lập/merge/release approval. Kiểm diff/link/source/secret cuối lượt tại [verification](verification.json).

## Cập nhật sau phiên sửa blocker

Các kết quả trên giữ nguyên theo lượt fixture lịch sử. [Phiên sửa và full gate mới](../2026-12-03-195549-vp02-repair-bdee2c9/run.md)
đã đạt **2.439/2.439**,0 Fail/Error/Skip. F01/F02 đã sửa; F03 có power timeline, hardening transport/runner và các lượt kiểm không timeout,
không khẳng định nhân quả tuyệt đối khi thiếu trace client cũ. Dựng lại source khớp hash xác nhận stack line188 là **secondProof**,
trước barrier; chú thích firstProof ở phần lịch sử chưa chính xác. [Đối chiếu source](../2026-12-03-195549-vp02-repair-bdee2c9/admin-stack-source.json).
