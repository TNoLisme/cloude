# Phiếu chạy task FE-REL-V1-M7 / run-01

## 1. Định danh và đầu vào

| Trường | Giá trị |
|---|---|
| Ngày / người thực hiện | 06/12/2026, Asia/Bangkok, Codex |
| Task cha / con | [FE-REL-V1-M7, FE-REL-02 và FE-FND-01](../../../management/03-work-tracker.md) |
| FE SHA / working tree | Đích đánh giá `origin/frontend@a463b7170c1ef83f4a7ffd81816b290708bd2994`. Worktree `frontend` có file untracked. Worktree chính `codex/fe-be-v1-integration@c1092cc9` có thay đổi tracked và untracked. Đối chiếu từ Git refs và cài/check ứng viên dependency trong bản trích xuất tạm sạch từ `a463b717`. |
| BE SHA / môi trường | So sánh source với `origin/audit-E2E@18f7d8fc832006125d726ba0e6c052912cf0449b`. Báo cáo GO-LIVE ghim ứng dụng FE/BE `f06c50ae510aad124726a3ae4a17a073dea84f38`. Lần rà này không khởi chạy BE/QA. |
| Contract | OpenAPI v1 `info.version` 1.3.0 trên `a463b717`, 1.4.0 trên `18f7d8fc`. |
| Mức chứng minh | Đọc source, mô phỏng merge Git, kiểm dependency trên bản FE trích xuất. |
| Nguồn đã đọc | [README FE](../../../README.md), tracker, mock-first roadmap, lifecycle/template, FE-01/02/05/06/07/08, STAFF-AUDIT, Banking Essential, FE-TEST-03/FET-09–14, standards API/auth, docs-common API/security/Modules contract và OpenAPI của hai ref. |
| Phạm vi được phép | Chat 06/12/2026: “đọc các commit mới trên nhánh audit e2e xem có thể merge gì với fe”. Đánh giá `origin/frontend` là nhánh nhận thay đổi. |

## 2. Kiểm tra sẵn sàng

| Phụ thuộc / GAP / câu hỏi | Căn cứ và ảnh hưởng | Quyết định người dùng, ngày và nguồn | Có được tiếp tục? |
|---|---|---|---|
| FE-FND-01 / GAP-06 | Bốn commit nâng dependency và phần thay đổi `ws` của `7e0c94d1` áp sạch trên manifest/lockfile FE. | Chưa có xác nhận merge. | Có thể kiểm tra ứng viên độc lập. |
| FE-03-01 / M5 | `e1251f6a` chỉ thêm ca unit test về giới hạn thời gian retry và số lần retry còn lại sau OTP, áp sạch trên test FE. | Chưa có xác nhận merge. | Có thể chuyển riêng phần test; không đóng M5. |
| FE-REL-02 / FET-14 | Contrast và focus ở `28582030`/`c606c527` dùng theme và approval dialog khác Banking Essential. | Chưa chốt mốc chuyển sửa đổi. | Có thể đánh giá source, cần chuyển từng thay đổi vào theme và component FE rồi kiểm browser. |
| FE-07-01 / GAP-12 | `205aa95c` đồng bộ filter search/export, URL và phân trang. Adapter target có thêm `actorType`, `entityType`, `entityId` và `outcome`. | Chưa chốt thay đổi hành vi hay bộ lọc. | Có thể lấy ý tưởng kiểm thử, cần giữ bộ lọc và đối chiếu hợp đồng trước khi sửa. |
| FE-01/02/05/06/08, GAP-03/04/05/07/08 | Audit đưa OpenAPI 1.4.0 cùng staff directory, CCCD, account status, WebAuthn/maintenance. Năm operation passcode/step-up chỉ có trên đích FE. | Cần FE, BE và Security chốt nhánh BE giao FE, hợp đồng passcode/step-up và các quyền theo từng luồng. | Chỉ rà source; giữ phần tích hợp mở. |

## 3. Thay đổi và kịch bản

Rà 54 commit trong `bdee2c9d..18f7d8fc`. Phạm vi có thể chuyển riêng là React Router (`b14d8d9a`), Vitest (`29d1ba42`), ESLint (`33ecf99e`), TypeScript ESLint (`185cedf8`) và thay đổi lockfile `ws` của `7e0c94d1`. Dùng `git archive` trích FE/OpenAPI đích và `git apply --check` trước khi áp từng diff giới hạn ở hai file dependency. Bản trích xuất giữ toàn bộ UI và contract của FE đích. Không thay source, generated types, design hay tracker trong worktree dự án.

Các lát phụ thuộc BE cần đối chiếu riêng: staff directory/role `1b623212` + `5323a4e1`; WebAuthn/default-limit/retention `7cfcd1c3` + `f4fa1370`; CCCD `10d68180` + `7e0c94d1`; account status `b15528ba` + `26a3d112`; limit/role/fraud `428562b1`, `1dd27fae`, `f698ddcc`. CSP của `8c4f8b0d` phụ thuộc cấu hình nonce trên môi trường phục vụ production.

Đối chiếu `operationId` cho thấy audit thêm 19 operation. Các operation chỉ còn trên FE là `beginPasscodeOperation`, `completePasscodeOperation`, `changeStepUpMethod`, `getPasscodeDevice` và `listPasscodeDevices`. Diff hai tip cũng bỏ file `MakerCheckerWorkspace.tsx`, `AuditSearch.tsx`, `StaffLookup.tsx`, các màn passcode và theme Banking Essential. Các ứng viên nghiệp vụ cần thích nghi vào cấu trúc FE đích.

## 4. Đối chiếu hoàn thành

| Đầu ra / AC / FET | Expected | Actual | Kết quả | Evidence / command |
|---|---|---|---|---|
| Đọc refs và xác định xung đột | Biết chính xác SHA và phạm vi merge | Base chung `5a1f3102`, FE có 2 commit riêng, audit có 161 commit riêng. Merge toàn ref báo 76 file xung đột, 33 dưới `digitalbanking-frontend/`. | Có xung đột | `git fetch --no-tags origin ...`, `git rev-list --left-right --count origin/frontend...origin/audit-E2E`, `git merge-tree --write-tree --name-only --no-messages origin/frontend origin/audit-E2E` exit 1. |
| Kiểm patch độc lập | Patch dependency áp sạch mà không mang UI/BE | Cả năm diff giới hạn áp sạch. `git hash-object` ra `056b0a0da82b0fd8a068878ad6c0d3854cbbefe0` cho package và `12f3cf4bda7d53c1ce684a84d09bd86932fa53ba` cho lockfile, khớp audit tip. | Pass về áp patch | `git apply --check`, `git apply`, `git hash-object`. |
| Cài theo lockfile | Bản FE trích xuất cài được đúng pnpm của repo | Lần thử pnpm mặc định 11 offline thiếu cache metadata. Lần chạy lại bằng pnpm 10.34.9 và Node 22.14.0 cài 391 package. | Pass khi dùng toolchain ghim | `corepack pnpm@10.34.9 install --frozen-lockfile --ignore-scripts --fetch-retries=0 --fetch-timeout=15000` exit 0. |
| Gate ứng viên dependency | Kiểm tra đủ sáu gate trên source FE với lockfile đã vá | Lint, typecheck, API codegen v1/v2, test 383/383 trên 55 file và production build đạt. Format lượt đầu báo CRLF chỉ ở `package.json` sau `git apply` trên Windows; chuẩn hóa LF trong bản trích xuất, blob vẫn khớp audit, và format chạy lại đạt. Build còn cảnh báo annotation Zod và chunk AuthApiApp 602,25 kB. | 6/6 gate lần lượt đạt | `corepack pnpm@10.34.9 run` với `lint`, `typecheck`, `api:check`, `format:check` (rerun), `test --maxWorkers=1`, `build`. Test bắt đầu 04:18:14 +07:00, 344,85s. |
| Test patch VP-07 | Chạy hai ca bổ sung trên transfer controller FE hiện có | Áp riêng `e1251f6a` sau full test dependency. File test có 12/12 ca đạt, gồm hai ca mới. | Pass unit, chưa có runtime evidence mới | `corepack pnpm@10.34.9 run test --maxWorkers=1 src/features/transfers/v1/transfer-controller.test.ts` exit 0, 04:24:21 +07:00. |
| Phân biệt báo cáo audit | Xác định revision và phạm vi từng báo cáo | `f199ff43` công bố 286/286 FE test và 16/16 E2E trên `f06c50ae`; `18f7d8fc` chỉ thêm 416 file RECHECK của lần chạy cũ trên `4e56c679` (15 pass, 1 fail). | Đối chiếu source đạt | [GO-LIVE](https://github.com/TNoLisme/cloude/blob/f199ff43/digitalbanking-docs/integration-e2e-audit/evidence/GO-LIVE/2026-12-05-163222/run.md), [RECHECK](https://github.com/TNoLisme/cloude/blob/18f7d8fc/digitalbanking-docs/integration-e2e-audit/evidence/RECHECK/2026-12-05-120002-4e56c67/run.md). |
| API/Browser/FET-09–14 | Critical flow trên ứng viên ghép phải có FE/BE phù hợp | Không có bản ghép nghiệp vụ hoặc browser test trong lần rà. | Chưa chạy | FE-TEST-03/04. |

## 5. Tài liệu và review

| Hạng mục | Kết quả |
|---|---|
| Feature / standards / design / local guide | Chưa có thay đổi hành vi. Khi thực hiện patch dependency, đồng bộ local guide theo phiên bản được chọn. |
| Tracker / GAP | FE-REL-V1-M7, FE-REL-02, FE-FND-01 và các GAP liên quan giữ trạng thái hiện hành. |
| Review UI của người dùng | Chưa có review UI cho lát ghép từ audit. |
| Review tích hợp / PR | Chưa có PR hay kiểm chứng tích hợp cho FE đích. |
| Readiness / xác nhận merge | Chưa có xác nhận cho mốc merge này. |

## 6. Kết quả lần chạy

Patch dependency đạt sáu gate local và test patch VP-07 đạt kiểm tra tập trung. Có thể đưa hai phần vào review theo commit riêng. Tiếp theo chuyển sửa contrast/focus vào theme và component hiện có, rồi kiểm browser theo FET-14. Tái sử dụng kịch bản audit filter/export theo contract và UI đang có. Các luồng thêm quyền hoặc endpoint và thay đổi lifecycle chỉ tích hợp theo lát, sau khi chốt nguồn BE/contract và có kết quả QA cho chính bản FE ghép.
