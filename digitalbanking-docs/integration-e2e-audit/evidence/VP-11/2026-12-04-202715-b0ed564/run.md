# VP-11 — Điều kiện cấp hạn mức CUSTOMER lần đầu

| Trường | Giá trị |
|---|---|
| Thời gian | 04/12/2026, bắt đầu 20:27 +07:00 |
| Baseline | `audit-E2E@b0ed564088f39d6c561a8561a3ba67c145f9bcc0`, working tree sạch sau commit VP-10 |
| Contract | OpenAPI v1 1.2.0, SHA-256 `1deb775bfe5f107ba0d749eb67c8148ff2d94765a91a744fd756aa0d1ca66002` |
| Truy vết | DEC-AUDIT-002, BRD BP-005/§6.7 và SRS FR-016/031–033/051/UC-011, E2E-CUST-03B, FET-09, FR-016/031–033, AC-017, `getLimits`, `createLimitChange`, `approveLimitChange` |
| Nguồn | AGENTS, checklist VP-11/18, Modules §6.5/§10, DB §4.5.1, API §8.5, Audit design §C2, Security §5.3, Limit README, E2E nhóm 02, FE-05 và CUST-LIMITS |

## Sẵn sàng

VP-10 đã được commit theo yêu cầu “Commit rồi chạy tiếp!” trong chat. Chuyển sang VP-11. Default 5M/lệnh, 20M/ngày đã chốt. Customer hiện có contract đọc. Cách kích hoạt, provenance và quyền backfill production còn chờ chốt theo checklist. Audit C2 trước mở money path còn phụ thuộc VP-18. Phần độc lập là QA synthetic trên các API và quyền hiện có.

## Đề xuất chờ chốt

Xem [đề xuất contract](contract-proposal.md). Người dùng trả lời ngày 04/12/2026 “tuân theo SRS, BRD” và “tuân theo SRS BRD”. Áp dụng BP-005/UC-011 và catalog C2 hiện hữu cho phần QA. Nguồn chưa xác định caller/sự kiện activation hoặc quyền backfill production.

## Kiểm chứng QA

Java 21, Gradle 8.14.3, Testcontainers PostgreSQL 16 và HTTP loopback. Fixture tạo customer/session tổng hợp, giữ Identity step-up và Audit writer thật; OTP transport thu nhận mã trong process test.

| Tình huống | Kết quả |
|---|---|
| Chưa có row hoặc mới PENDING | GET 200 với items rỗng và hai giá trị hiệu lực null. Không có fallback. |
| Checker khác maker duyệt đúng 5M/20M | GET 200 có CUSTOMER limit ID thật, version 1 và 5M/20M. Đối chiếu creator/checker, approval và audit C2 REQUESTED/APPROVED đúng một lần. GET không tạo counter usage. |
| Audit thất bại lúc APPLY | Suite xác nhận approval vẫn PENDING, config chưa ACTIVE và retry hợp lệ chỉ áp dụng một lần. |
| Transfer Limit thiếu CUSTOMER config | Test provider xác nhận dừng tạo reservation/transfer; kiểm đối chiếu min, usage, cutover và quyền đọc trong suite cùng lượt. |

```sh
GRADLE_USER_HOME=/tmp/vp10-gradle ./gradlew --offline --no-daemon --max-workers=2 test \
  --tests '*LimitApprovalHttpPostgreSqlIntegrationTest.customerDefaultFixtureIsVisibleOnlyAfterAuditedApproval' \
  --tests '*LimitApprovalHttpPostgreSqlIntegrationTest.auditFailureRollsBackAndRetryAppliesOnce' \
  --tests '*TransferLimitPostgreSqlIntegrationTest'
```

Exit 0, **37/37 Pass**, gồm 2 HTTP Approval, 13 TransferLimit và 22 architecture. [JUnit đã lọc](junit-summary.json) · [Snapshot GET đã lọc](limits-http-snapshots.json).

## Bàn giao

Fixture và hợp đồng hiện có đã được kiểm bằng HTTP/PostgreSQL. Chưa chạy browser hay ghi backfill. Tích hợp lifecycle và tự động backfill giữ Bị chặn đến khi chốt caller/sự kiện kích hoạt, authority và điều kiện tạo lần đầu. Nghiệm thu activation vẫn cần VP-18. Bản QA thêm test và tài liệu trên nền commit VP-10, chưa commit VP-11.
