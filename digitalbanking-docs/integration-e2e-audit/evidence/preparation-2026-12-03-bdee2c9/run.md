# Chuẩn bị audit một tuần ngày 03/12/2026

## Bản chạy và phạm vi

- Yêu cầu: kéo nhánh `audit-E2E`, đọc hiện trạng và chuẩn bị phương án kiểm toàn bộ nghiệp vụ FE/BE trong một tuần; ưu tiên Transfer, Ledger, Limit. Người điều hành bổ sung quyền chọn chính sách và sửa tài liệu cho ngưỡng Fraud LARGE_VALUE và trần hạn mức OI-API-05.
- Baseline: FE/BE `bdee2c9d2a06868bf8ed817a38d4382f283d3a70`; worktree `/Users/dllv/Documents/GitHub/cloude-audit-E2E`, branch `audit-E2E` tracking `origin/audit-E2E`.
- Workspace gốc `dev2` có hai thay đổi tài liệu được giữ nguyên. Fetch SSH lỗi publickey; fetch HTTPS thành công. Không đổi URL origin.
- Đọc source và báo cáo nhóm 00–08; `git diff c1092cc..bdee2c9 -- digitalbanking-backend digitalbanking-frontend` không có thay đổi. Evidence 29–30/11 giữ nguyên revision và kết quả cũ.
- Mức kiểm chứng lượt này: chuẩn bị, đối chiếu source, toolchain và kiểm tra tự động chọn lọc. Chưa chạy browser E2E, QA Compose, D5 hoặc nghiệm thu triển khai.

## Kiểm tra toolchain

| Kiểm tra | Thực tế |
|---|---|
| Node | `v22.19.0`, trong khoảng engines Node 22; khác bản `.node-version` 22.14.0 của CI |
| Package manager | `corepack pnpm install --frozen-lockfile`: exit 0, pnpm 10.34.9, 398 packages; lockfile giữ nguyên |
| Java/Gradle | Shell mặc định Java 23; chọn Temurin 21.0.1 qua `JAVA_HOME`, `./gradlew --version` đạt với Gradle 8.14.3 |
| Docker | Engine 29.5.3 truy cập được; không dùng hoặc thay đổi stack ứng dụng khác đang chạy |

## Kiểm tra frontend

`corepack pnpm check` từ `digitalbanking-frontend`: **exit 0** trong lượt xác nhận cuối, bắt đầu 18:19:54 ngày 03/12/2026. Lint, typecheck, kiểm generated types v1/v2 và format đạt; Vitest **43 file, 252/252 test đạt**, 23,73 giây; Vite build đạt trong 3,83 giây. Có cảnh báo PURE annotation từ Zod và JS chunk lớn hơn 500 kB. [Tóm tắt đã lọc](frontend-summary.json).

Lượt này có tài liệu policy và comment generated v1 đã cập nhật; không đổi shape DTO hoặc hành vi FE. Đây là unit/component/contract/build gate, không chứng minh hai policy mới đã được thực thi trên BE, không thay browser E2E hoặc D5. Lượt trước gián đoạn sau Vitest/build output nên dùng lượt xác nhận cuối có exit code để kết luận.

## Kiểm tra backend

Đã chạy từ `digitalbanking-backend` với Temurin 21, PostgreSQL Testcontainers, một worker; không dùng init script bỏ architecture:

```sh
JAVA_HOME=/Library/Java/JavaVirtualMachines/temurin-21.jdk/Contents/Home ./gradlew --offline --no-daemon --max-workers=1 test --tests '*TransferApiContractTest' --tests '*TransferT2PostgreSqlIntegrationTest' --tests '*TransferLimitPostgreSqlIntegrationTest' --tests '*AdminMakerCheckerPostgreSqlIntegrationTest' --console=plain
```

**Exit 1, 133 ca: 103 đạt, 30 thất bại**, thời gian 1 phút 38 giây. [Kết quả từ JUnit XML](backend-summary.json).

| Suite | Đạt / tổng | Thực tế |
|---|---|---|
| TransferT2PostgreSqlIntegrationTest | 63/63 | Đạt trong lượt chọn lọc này |
| TransferLimitPostgreSqlIntegrationTest | 13/13 | Đạt trong lượt chọn lọc này |
| TransferApiContractTest | 5/5 | Đạt |
| AuditBoundaryArchTest + ModuleBoundaryArchTest | 22/22 | Đạt |
| AdminMakerCheckerPostgreSqlIntegrationTest | 0/30 | Mọi ca dừng ở `fixture()` dòng 93: `expected: 25, but was: 26`; chưa đi tới assertion nghiệp vụ |

Đã kiểm nguồn fixture và chain migration, khớp nguyên nhân ghi trong audit cũ. Chưa sửa fixture/code hoặc coi suite maker–checker đã đạt. Bộ chạy chọn lọc này không thay full BE regression; cũng không nghiệm thu policy Fraud/Limit mới vì hiện mới sửa tài liệu.

## Quyết định và bàn giao

- DEC-AUDIT-001/002 tại [DECISIONS](../../../../DECISIONS.md): Fraud mặc định ≥50M; Limit ceiling inclusive 50M/lệnh,100M/ngày; CUSTOMER default 5M/20M được provision bền vững. OTP giữ ngưỡng riêng ≥10M hoặc tổng dự kiến ngày >20M.
- Đã đồng bộ BRD/SRS/API/OpenAPI, Modules contract, Fraud/Limit/configuration, Test plan và checklist retest; generated types chỉ đổi comment. Dependency provisioning chưa có lifecycle contract và phương án QA/backfill ghi ở Modules contract §10. Không sửa migration hoặc source runtime, không sửa kết quả evidence lịch sử.
- [Kế hoạch bảy ngày](<../../vu phuong/WEEK-PLAN.md>) dùng lại TASKS/TRACEABILITY và phân công song song, có backlog và điều kiện nghiệm thu. Review độc lập đã rà các mức policy, biên vượt trần, bao phủ nhóm và giới hạn evidence; không thay phê duyệt phát hành.
- Các đầu việc còn lại là triển khai và chạy kiểm thử theo kế hoạch. Mọi thay đổi lượt này đang ở worktree riêng, chưa commit/push/merge.
