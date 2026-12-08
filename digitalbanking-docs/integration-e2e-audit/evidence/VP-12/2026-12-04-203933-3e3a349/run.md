# VP-12 — Usage, ngày nghiệp vụ và cutover Limit

| Hạng mục | Giá trị |
|---|---|
| Bản chạy | `audit-E2E@3e3a3497a37063f2989316f0ce5518ded8520c09`, working tree sạch lúc bắt đầu 04/12/2026 20:39 +07:00. Bản kiểm cuối thêm assertion và runner QA VP-12 trên working tree. |
| Đầu vào | VP-08 (race/atomicity), VP-10 (trần policy), VP-11 (fixture mặc định). Customer lifecycle/backfill production của VP-11 còn mở. |
| Nguồn | DEC-INT-011/DEC-AUDIT-002, Modules §10.1–10.2, API §8.5, consistency §9.2, BE-INT-04, nhóm 02/05, FE-05. E2E-CUST-03, E2E-ADM-01B/C, E2E-TRF-05, AC-009/017/028. |
| Hợp đồng | OpenAPI v1 1.2.0, SHA-256 `1deb775bfe5f107ba0d749eb67c8148ff2d94765a91a744fd756aa0d1ca66002`. |
| Môi trường | Java 21, Gradle 8.14.3, PostgreSQL 16, Flyway V1–V26. Testcontainers cho suites, Compose synthetic riêng cho Chrome. Hệ điều hành giữ nguyên đồng hồ. |

## PostgreSQL

Lượt baseline đạt **140/140**. [JUnit](baseline-junit-summary.json). Lượt cuối bổ sung vector lệch 0,01, marker đồng hồ/connection và snapshot tiền cho race multi-account. **141/141 Pass, 0 Fail/Error/Skip**, exit 0 trong 2m34s. [JUnit cuối](final-junit-summary.json) · [Timeline clock và connection](limit-observations.txt) · [Snapshot race và ledger](shared-daily-budget.json).

| Ca kiểm | Hậu điều kiện |
|---|---|
| CUSTOMER/ACCOUNT | CUSTOMER bắt buộc. ACCOUNT trước activation đầu tiên có thể vắng, bắt đầu tính từ cutover. T2 giữ snapshot ID/version/giá trị và áp trần chặt ở từng scope. Mất coverage, partial/mismatch và lỗi đọc theo đường fail closed/manual tương ứng. |
| Cents và daily budget | Biên per-transaction 99,99/100,00/100,01. Sau usage 199,99, remaining ACCOUNT 50,01. Ca 50,00 được tính, 0,02 bị từ chối khi remaining còn 0,01, ca 0,01 được tính. Counter CUSTOMER và ACCOUNT đều 250,00 qua 4 transfer, đối chiếu với từng effect. |
| Midnight | Clock test chụp 23:59:59.999999 và 00:00:00 Asia/Ho_Chi_Minh. Hậu điều kiện log UTC cùng business date. Pending ngày trước vẫn vào projected amount; clock lùi bị chặn. |
| Approval / Transfer | Hai connection có barrier điều khiển thứ tự. Admin chờ customer guard của T2, T2 dùng version cũ và GET sau duyệt thấy version mới. Kiểm stale, bản đang chờ cutover và giới hạn áp dụng ở đúng mốc. |
| Concurrent / replay | Hai source tranh daily budget, một terminal 201 và một 422 trong ca test. So balance hai cột và ledger pair bên thắng, không movement/effect bên thua. Suite T2 đồng thời chạy ca duplicate/replay và recovery không ghi effect lần hai. |

```sh
GRADLE_USER_HOME=/tmp/vp10-gradle ./gradlew --offline --no-daemon --max-workers=2 test \\
  --tests '*TransferLimitPostgreSqlIntegrationTest' \\
  --tests '*LimitConfigMutationPostgreSqlIntegrationTest' \\
  --tests '*LimitBusinessDateIT' \\
  --tests '*LimitApprovalHttpPostgreSqlIntegrationTest' \\
  --tests '*TransferT2PostgreSqlIntegrationTest'
```

Lượt kiểm cuối thêm `VP08_EVIDENCE_DIR=/tmp/vp12-money` để tái sử dụng probe snapshot hiện có. Lượt biên tập đầu dừng khi compile test do thiếu import `List`; đã sửa import trước lượt này.

## Chrome và API thật

Chrome 152.0.7977.82, 1440×900, Asia/Ho_Chi_Minh, Vite API mode và MSW tắt. JAR và metadata stack trong [kết quả](browser-02/result.json). Maker nhận 201 và checker khác actor nhận 200 APPLIED qua API thật sau step-up OTP; UI Chrome kiểm GET customer. Runner kiểm phiên và không xuất token/OTP/raw key.

| Mốc theo primary | Quan sát |
|---|---|
| 20:45:22.022 +07:00, đã duyệt và trước cutover | GET 200 và Chrome hiển thị version 1, 20M/lệnh, 50M/ngày. [Ảnh trước cutover](browser-02/02-approved-before-cutover.png). |
| 20:46:05.090 +07:00 | `effective_to` cũ bằng `effective_from` mới. Hai C2 REQUESTED/APPROVED bền vững; `usedToday` giữ 0,00. [Snapshot DB](browser-02/db-cutover.json). |
| 20:46:06.642 +07:00, sau cutover | GET 200 và Chrome hiển thị version 2, 5M/lệnh, 20M/ngày. [Ảnh sau cutover](browser-02/03-after-cutover.png). |

[Lượt browser đầu](browser-01/result.json) dừng ở kiểm chuỗi correlation lặp khi response step-up qua proxy. Runner đã sửa để so từng giá trị trùng request rồi chạy lại; lượt đầu chưa gửi proposal với proof. Runner dừng Vite và gỡ container/network riêng sau khi thu snapshot, giữ volume synthetic. [Cách chạy lại](<../../../vu phuong/qa/vp12/README.md>).

## Trạng thái

Đạt kiểm chứng kỹ thuật PostgreSQL/HTTP/Chrome trên fixture tổng hợp, **Chờ review**. Phần provisioning/lifecycle và backfill production tiếp tục theo VP-11, cùng evidence activation của VP-18. Ca browser chứng minh đọc hạn mức sau duyệt qua API thật, chưa nghiệm thu giao diện staff maker–checker của VP-13.
