# Phiếu chạy FE-FND-03-UI-REFRESH / run-01

## 1. Định danh và đầu vào

| Trường | Giá trị |
|---|---|
| Ngày / thực hiện | 05/12/2026 Asia/Bangkok / Codex |
| Task | FE-FND-03-UI-REFRESH, con FE-FND-03 |
| FE SHA/tree | c1092cc9a42cec2896980ddcb3c55aacc10a8280, working tree dirty từ trước; không ghi công việc mới vào SHA nền |
| Contract | OpenAPI v1.3.0; SHA25640530cbf8933a46eaf112fe3a0b0b7ef1650af9be56f998a818501a90a5d010d, không đổi |
| Chỉ đạo | Chat05/12: “giờ hãy thiết kế UI dự án theo figma đã chỉnh sửa và giữ nguyên màn đăng nhập tôi sẽ chốt sau” |
| Phạm vi | Áp bộ Banking Essential SVG/PNG đã chỉnh04–05/12 vào khu vực sau đăng nhập; login/password/passcode login và auth challenge login giữ nguyên |
| Nguồn | README/tracker/roadmap/lifecycle/template; management23/24; proposal và Screen IDs; FE-01/02/03/04/07; FE-UI/security/API standards; SRS NFR-028/029, Modules05, OpenAPI v1.3.0 |
| Mức chứng minh | Triển khai FE, sẽ kiểm source/component/MSW/build/browser subset; không tự ghi API/BE invariant hoặc nghiệm thu |

## 2. Sẵn sàng và ranh giới

- Người dùng đã cho triển khai giao diện, thay yêu cầu chỉ thiết kế ở các lượt trước. Login được loại khỏi lần triển khai này.
- Chưa có native Figma file/frame/link xác nhận; nguồn hình thực tế là bộ SVG/PNG/scene đã được chỉnh trong chat. Không gọi artifact local là Figma native.
- Giữ contract, capability, Money/masking, cooldown/TTL, secret clearing, idempotency/retry và session/cache. Hạn mức trên form chuyển tiền vẫn không đưa trở lại theo quyết định30/11; UI lấy số liệu thật khi cần từ adapter đã có, không hardcode số minh họa.
- Theme/CSS mới chỉ nằm trong authenticated workspace, không thay global theme/login CSS.

## 3. Thay đổi / kịch bản

Đã triển khai shell/tokens sau login, home, transfer nhập/review/challenge/receipt/unknown, history và staff screens theo capability hiện có, security/passcode. Màn không có frame riêng dùng cùng shared visual system; không thêm nghiệp vụ. [Truy vết chi tiết source/data/layout và khác biệt có chủ đích so với ảnh](../../../management/25-banking-ui-refresh.md).

- `BankingAppearance.tsx` + CSS `.banking-refresh` chỉ trong renderAuthenticated; ConfigProvider con dùng type/control/radius/palette mới. Main/global theme/login source không đổi. `SecurityWorkspaceShell` giữ menu theo policy hiện có; settings chỉ dùng sau login.
- Home có card navy riêng, số dư che, CTA và summary limits qua adapter thật/query scope user-account; account/recent/quota có state độc lập. Không hardcode dữ liệu ảnh.
- Form một card, recipient box read-only và status chữ/icon; input đổi xóa tên cũ. Review/card/Money/stepper/focus và receipt/unknown theo controller. Editor hidden khi review để không lặp vùng thao tác trong accessibility tree; giữ state để sửa/focus amount.
- History/audit native table trong scroll region có tên, column headers và badges có chữ. Audit detail sidebar chỉ hiện khi detail đọc thành công và còn kết quả list; lỗi/403 không hiện metadata list cũ. Không thêm GET list ở direct detail.
- Security thiết bị trước setup; khối lưu ý2cột desktop; cảnh báo reset/OTP/canManage/busy/cooldown/xóa secret còn nguyên. Login/password/passcode/login OTP chưa redesign.

Các sửa test hợp lệ: recipient không còn readonly input nên chờ text/group và kiểm tên stale không xuất hiện; home thêm GET limits scope accountId, kiểm số dư/GET/mask; bảo toàn boundary Money, review focus và double submit. Thêm một case audit list→detail403 không còn navigation/data cũ. Không nâng timeout hoặc xóa kiểm tra nghiệp vụ.

## 4. Kiểm chứng

Lượt targeted đầu4file36test có34pass/2fail: review render Money trùng ở header và description; test stale-recipient còn query input cũ. Đã bỏ dòng Money lặp và cập nhật kiểm box/group + tên stale. [targeted-first.log](targeted-first.log) giữ lỗi; không lấy kết quả cũ thay bản cuối. Audit/passcode đạt trong targeted đầu. Typecheck trước đăng ký icon mới đã phát hiện tên icon chưa có trong catalog; đã bổ sung4SVG theo hệ hiện hữu, không thay icon login.

### Kết quả bản cuối

| Check | Expected / actual | Kết quả / evidence |
|---|---|---|
| Full regression | **383/383 test,55/55file**,377,05s; bắt đầu01:55:16 Asia/Bangkok05/12, một worker, không nâng timeout | Pass — [test.log](test.log) |
| Lint | node node_modules/eslint/bin/eslint.js . --max-warnings=0, exit0 | [lint.log](lint.log) |
| Typecheck | node node_modules/typescript/bin/tsc -b, exit0 | [typecheck.log](typecheck.log) |
| Generated API | node scripts/check-api.mjs, exit0; v1/v2 types khớp contract | [api.log](api.log) |
| Format | Prettier check src/scripts/config/package/index, exit0 | [format.log](format.log) |
| Production build | node node_modules/vite/bin/vite.js build, exit0 | [build.log](build.log) |
| Artifact JS | Entry+AuthApiApp+static imports900.594bytes/gzip288.705bytes; customer/staff vẫn deferred | [bundle.log](bundle.log); không phải đo network/CWV |
| Production mock guard | Child env VITE_ENABLE_MOCKS=true: build trả exit1 + Production build cannot enable mocks, đúng expected rejection; marker UIUX preview không có trong production JS | Pass — [artifact-check.json](artifact-check.json), [production-mock-guard.log](production-mock-guard.log) |
| Source/login/CSS/docs | 9file protected không đổi; wrapper chỉ authenticated; CSS scoped;33docs có file targets hợp lệ | Pass subset — [source-and-doc-review.json](source-and-doc-review.json) |
| Frozen source / whitespace | 200file source/scripts cuối khớp manifest đã giữ,0file đổi; git diff --check exit0 | [frozen-source-verification.json](frozen-source-verification.json), [diff-check.log](diff-check.log) |
| HTTP preview | GET document uiuxPreview customer tại5191 trả200 sau checks | Pass HTTP only; không là render/browser evidence |
| Browser | Chưa kiểm được desktop/mobile/keyboard/zoom/critical flow mới | Blocked — [browser.md](browser.md), không có screenshot runtime giả |

Command/exit code/start-end UTC timestamps ở [gate-results.json](gate-results.json), Node22.14.0. Đã dùng direct local tools; không chạy pnpm shim/cài package. Trong test có cảnh báo JSDOM getComputedStyle pseudo-element từ AntD modal, không coi là browser console sạch. Build còn cảnh báo auth chunk lớn hơn500kB; không nâng warning limit hoặc tuyên bố đạt ngân sách hiệu năng.

Lint, typecheck, API generated check và format đã exit0 trên lượt gate đầu. Khi rà source sau đó thêm guard audit sidebar/403 và test có giá trị; lượt full đầu vẫn được giữ là lịch sử, sẽ chạy lại tất cả gates trên source cuối. Các lệnh metadata/UTC timestamps trong gate-results JSON, nguồn cuối sẽ gắn manifest. Không gọi log của source trước guard là regression bản cuối.

[source-and-doc-review.json](source-and-doc-review.json):9file login/auth layout/global main/styles/theme khớp hash trước task; BankingAppearance chỉ ở renderAuthenticated; CSS không có selector ngoài .banking-refresh;33docs mới/section mới có file targets hợp lệ. Checker CSS lượt đầu báo nhầm selector do Prettier xuống dòng; đã sửa checker ghép selector multiline, source không thay vì lỗi checker. PasscodeSettings.module.css dùng chung giữ các rule .login hiện hành; chỉ .page/setup/devices/securityNote đổi.

Lượt full trước: **382/382 test,55/55file đạt**,442,69s, bắt đầu01:47:05 Asia/Bangkok. Lint/typecheck/API/format/build/bundle exit0; log `*-first-pass.log` và [gate-results-first-pass.json](gate-results-first-pass.json) được giữ. Lượt này không chứa test guard audit mới, không dùng làm kết quả bản cuối. Source hiện cuối đã ổn định trước khi lượt gate cuối bắt đầu; [source-frozen.json](source-frozen.json) giữ manifest200file source/scripts và9file protected để đối chiếu kết thúc.

Browser: [browser.md](browser.md). Công cụ đã dừng vì URL Windows không đủ tin cậy để enforce policy; không vượt chặn. Chưa có screenshot/runtime visual/360–768–1440/keyboard/zoom mới. HTTP preview200 chỉ chứng minh server trả document.

Giữ snapshot/source inventory để phân biệt working tree cũ và task mới. Không cài dependency, không đổi lockfile/backend/OpenAPI. Không commit/push/merge.

## 5. Docs/review

Đã đồng bộ source design16màn, shared foundation/layout/iconography, FE-01/02/03/04/07, standards02, local guide, README, concept proposal/index, management24/25, tracker và DECISIONS theo phạm vi. Tài liệu screen ghi phần riêng thay đổi và data/permission giữ nguyên, không mô tả generic cả dự án là đã có API. User review UI cuối, API/browser critical flow và FE-TEST-03/task cha còn riêng. Login chờ chốt ở lượt sau, không tự sửa hoặc ghi duyệt.

## 6. Kết quả

**Đã triển khai visual sau login, các gate kỹ thuật đạt; chờ user review và kiểm browser còn bị chặn.** Login giữ nguyên để người dùng chốt riêng. Không ghi FE-TEST-03/task cha/GAP/API thật/BE invariants hoặc merge đã nghiệm thu từ mock/unit/build.

[status-before.txt](status-before.txt)/[status-after.txt](status-after.txt) là inventory working tree dirty (untracked-files=normal), không là danh sách mọi thay đổi do task này tạo. Snapshot source được lấy sau khi tạo2file appearance mới, trước khi sửa các source hiện hữu; vì vậy các file appearance mới không được tính là pre-existing source bị đổi trong bảng hash. [source-and-doc-review.json](source-and-doc-review.json) ghi22file hiện hữu thay đổi so snapshot, manifest cuối200file và hash9file login/global protected. Các source/API/security controller cũ trong tree dirty không được quy là thay đổi của task này.

Không commit/push/merge. Preview server5191 giữ để review; không confirm transfer trên uiuxPreview host không có POST handler. Native Figma vẫn chưa có file/frame xác nhận; nguồn visual dùng SVG/PNG đã chỉnh trong chat, không giả file Figma.
