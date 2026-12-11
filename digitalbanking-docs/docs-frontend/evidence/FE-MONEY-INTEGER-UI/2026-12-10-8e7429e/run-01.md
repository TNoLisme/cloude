# Phiếu chạy FE-MONEY-INTEGER-UI / run-01

## 1. Định danh và đầu vào

| Trường | Giá trị |
|---|---|
| Ngày / người thực hiện | 10/12/2026 Asia/Bangkok / Codex |
| Task cha / con | FE-FND-02 / FE-MONEY-INTEGER-UI; liên quan FE02/03/04/05 và staff lookup |
| FE SHA / working tree | Nền8e7429ebcb6baff0809710440c1277e829dce054, dirty từ các lượt UI/local-sync trước, có cache/tmp/backend/bin; giữ nguyên thay đổi đầu vào. Chưa commit. |
| BE / môi trường | Không sửa BE, API, schema hoặc dữ liệu; kiểm FE với synthetic fixtures/MSW |
| Contract | OpenAPI v1 1.9.0 Money decimal string 2digits, maximum17 whole digits; vẫn giữ payload DTO/API đúng contract |
| Nguồn | FE README/tracker/roadmap/lifecycle/template, API-DATA01/UI05/testing; feature02/03/04/05, shared foundations và CUST-HOME/ACCOUNT/HISTORY/TRANSFER/LIMITS, STAFF-LIMIT/STAFF-TX; common07/Money, SRS money/masking và security; YAML Money |
| Phạm vi | Chat10/12: “hiện số dư tài khoản hay các số tiền cần nhập là số tự nhiên không phải số thập phân có 2 chữ số đằng sau dấu phẩy, chỉ sửa ở fe” |

## 2. Kiểm tra sẵn sàng

Đã rõ: bỏ phần ,00 trong hiển thị; ô nhập tiền nhận số nguyên, chuyển thành Money .00 khi gọi API; không ép Number hoặc đổi chính sách BE. Đã hỏi người dùng cách hiển thị khi API thực sự trả phần lẻ khác00; chờ trả lời trước làm tròn/cắt phần lẻ. Phần độc lập .00 và input nguyên tiếp tục.

## 3. Thay đổi và kịch bản

Đã triển khai formatter dùng chung, tổng tài khoản, các ô chuyển tiền/lọc lịch sử/hạn mức; bảo toàn request body/retry/precision/validation/policy hiện có.

## 4. Đối chiếu hoàn thành

Ngày10/12/2026, Windows, Node22.14.0/pnpm10.34.9, cwd digitalbanking-frontend, bản dirty chưa commit.

| Kiểm tra | Actual |
|---|---|
| pnpm test --maxWorkers=2 --testTimeout=60000 src/shared/lib/money.test.ts src/features/accounts/v1/V1CustomerDashboard.test.tsx src/mocks/CustomerPreview.test.tsx src/features/approvals/v1/LimitApprovalActions.test.tsx src/features/approvals/v1/MakerCheckerWorkspace.test.tsx src/features/staff/v1/StaffLookup.test.tsx | PASS86/86,6files,80.74s, bắt đầu11:58:54. [Log](target-tests.log). Sau đó bổ sung assertion canonical payload limit, nằm trong full regression. |
| pnpm lint | PASS |
| pnpm typecheck | Lượt đầu fail vì dùng option exact của Playwright trong Testing Library test mới; đã bỏ option không hợp lệ và chạy lại PASS |
| pnpm api:check | PASS v1/v2 generated types không đổi |
| pnpm format:check | PASS; test chỉnh cuối đã prettier write |
| pnpm build | PASS cuối15.84s; lượt đầu bị chặn bởi type error test trên, đã sửa và chạy lại. Warning dependency Zod PURE annotation/chunk>500kB hiện có |
| node .tmp/integer-money-browser.cjs | PASS Chrome MSW account/limits1440+360, history/transfer1440. Bỏ ,00, hydrate min100000.00→100000, reject fractional input, query20000→20000.00/max50000.00; review2000→2.000 ₫, không submit chuyển tiền. |
| git diff --check | PASS; warning LF→CRLF docs |
| pnpm test --maxWorkers=2 --testTimeout=60000 | PASS452tests/65files;2tests/2files skipped;283.33s, bắt đầu12:01:02. [Log](full-tests.log). |

### Hiển thị số dư/số tiền

[Account desktop](account-1440.png), [mobile](account-360.png), [limits desktop](limits-1440.png), [mobile](limits-360.png). Đã xem ảnh account desktop/mobile và review. BigInt giữ nguyên giá trị vượt MAX_SAFE_INTEGER, tổng có thể vượt một field Money; nonzero cents giữ chính xác.

### Nhập tiền và contract

[History](history-1440.png), [transfer review](transfer-review-1440.png), [browser result](browser-result.json). Test hiện có được đổi dữ liệu nhập sang nguyên, vẫn kiểm request chuyển tiền .00, limit retry same-key/body/caps và filter query .00. Thêm16case unit cho bỏ zero fraction, precision aggregate và conversion/rejection whole input. Schema/DTO/parser API vẫn nhận Money gốc; không thay BE/DB/mocks để ngầm ép dữ liệu tiền. Không nghiệm thu API thật hoặc BE invariants trong lượt này.

## 5. Tài liệu và review

Đã cập nhật standards/shared design và feature/design các màn liên quan, DECISIONS/tracker/evidence. UI chưa được người dùng review, chưa PR/merge.

## 6. Kết quả lần chạy

Chờ review UI/mock. Người dùng đã chốt giữ nonzero fractions; không còn câu hỏi mở trong phạm vi này. Lint/typecheck/API/format/build, full452pass/2skip và Chrome MSW đạt; chưa nghiệm thu API thật/BE invariants, không đóng task cha hoặc merge/push. Source chưa commit trên nền8e7429e; giữ nguyên thay đổi có sẵn và preview5198.


Chốt người dùng trong chat10/12/2026: “Giữ chính xác phần lẻ khác 0; chỉ bỏ ‘,00’”. Không làm tròn/cắt tiền. Formatter hiện thực đúng quyết định; câu hỏi phần lẻ đã đóng.
