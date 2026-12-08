# Phiếu chạy task FE-FND-03-UIUX-REVIEW / run-01

## 1. Định danh và đầu vào

| Trường | Giá trị |
|---|---|
| Ngày / người thực hiện | 04/12/2026, Asia/Bangkok / Codex |
| Task cha / con | FE-FND-03, FE-REL-02 / FE-FND-03-UIUX-REVIEW; [[digitalbanking-docs/docs-frontend/management/03-work-tracker.md]] |
| FE SHA / working tree | Nền `c1092cc9a42cec2896980ddcb3c55aacc10a8280`, nhánh `codex/fe-be-v1-integration`; dirty trước review, 192 dòng `git status --porcelain` gồm code/docs FE/BE và untracked. Kết luận áp dụng working tree đã đọc, không gán cho commit nền |
| BE SHA / môi trường | Không chạy BE; review source FE, không kiểm chứng tích hợp |
| Contract | OpenAPI v1 `info.version: 1.3.0`; SHA256 `40530CBF8933A46EAF112FE3A0B0B7EF1650AF9BE56F998A818501A90A5D010D` |
| Mức chứng minh | Đọc source/CSS/docs và tính contrast từ cặp màu khai báo; chưa browser/mock/API mới |
| Nguồn đã đọc | FE README; tracker FE-FND-03/FE-REL-02/M7; roadmap; lifecycle; template; ADR-001; FE-UI-01..06; API-DATA-01/API-ERR-01; FE-AUTH/FE-SEC-03; FE-TEST-01..03; FE-01/FE-03; shared foundation/layout; AUTH-LOGIN/CUST-HOME/CUST-TRANSFER và cập nhật gần nhất; common SRS NFR-028/029, security và API semantics/passcode; YAML v1 |
| Skill | `skill-fe/ui-ux-pro-max-skill-main/.claude/skills/ui-ux-pro-max/SKILL.md`, `references/quick-reference.md`; stack xác định từ package: React 19 + AntD 5 + RHF/Zod + Vite 7 |
| Phạm vi được phép | User chat 04/12/2026: “hãy xem xét tham khảo các gợi ý từ skill xem dự án có thể cần thay đổi những gì cho fe”. Chỉ review/đề xuất và evidence/tracker, chưa triển khai thiết kế hoặc thay contract |

## 2. Kiểm tra sẵn sàng

| Phụ thuộc / GAP / câu hỏi | Căn cứ và ảnh hưởng | Quyết định người dùng, ngày và nguồn | Có được tiếp tục? |
|---|---|---|---|
| FE-FND-03 / FE-REL-02 | Task nền tảng chưa bắt đầu; accessibility đầy đủ còn mở theo tracker | Yêu cầu review trong chat 04/12/2026 như trên | Có, review độc lập; không đóng task cha |
| UI cuối / thư viện / icon / contract | ADR-001 giữ AntD; design có các chỉnh sửa user đã chốt; v2 là lịch sử mock | Không có quyết định mới thay bảng màu, font, thư viện, quyền hoặc API | Chỉ đề xuất, không áp mặc định skill thành quyết định dự án |
| Python CLI skill | `python --version` và `python3 --version` không khởi chạy được WindowsApps alias; `Get-Command py` không tìm thấy launcher | Không có yêu cầu cài môi trường | Dùng checklist tĩnh của skill; không có kết quả search catalog hoặc design-system sinh tự động |
| Runtime/browser | Chưa chạy app và browser trong lần review này | Không ghi nhận UI đã được duyệt từ yêu cầu review | Không kết luận lỗi computed style, viewport hoặc screen reader đã tái hiện |

## 3. Thay đổi và kịch bản

- Thêm [bản đề xuất](review.md) và phiếu này; thêm mục liên kết ở cuối tracker.
- Không sửa code, fixture, contract, quyết định nghiệp vụ hoặc trạng thái task cha.
- Rà host thực `main.tsx → AuthApiApp/AuthFlow → customer/staff`, form transfer/passcode, dashboard và shared CSS. Legacy chỉ là đối chiếu tái sử dụng, không là nguồn nghiệp vụ đích.

## 4. Đối chiếu hoàn thành

| Đầu ra / AC / FET | Expected | Actual | Kết quả | Evidence / command / timestamp |
|---|---|---|---|---|
| Baseline thật | Ghi SHA, branch, dirty | Nền/branch/192 status entries như mục 1 | Pass — định danh | `git rev-parse HEAD`, `git branch --show-current`, `git status --short`, `git status --porcelain \| Measure-Object -Line`; 04/12/2026 |
| Trace đề xuất | Mỗi đề xuất có source, FE-UI và kiểm chứng cần làm | review.md, UXR-01..08 | Pass — đọc source | `Get-Content`, `rg -n` trên các file được dẫn; 04/12/2026 |
| Skill catalog | Search phù hợp stack nếu Python chạy được | Cả hai Python alias lỗi “A specified logon session does not exist”; py không có | Blocked — CLI, không chặn review checklist | `python --version`, `python3 --version`, `Get-Command py,python3,node,pnpm -ErrorAction SilentlyContinue`; 04/12/2026 |
| Contrast/static CSS | Đo từ giá trị khai báo, không giả runtime | #2868b2/#173b5e = 2.04:1; #8cb4e4/white = 2.15:1; #65768a/white = 4.65:1; 14 CSS files, 183 hex occurrences, 5 var(-- usages, 0 file prefers-reduced-motion | Pass — phép tính tĩnh, chưa đạt/không đạt UI | `node -e` dùng fs/path, công thức sRGB relative luminance và `(Lmax+.05)/(Lmin+.05)`; source snippets trong review.md; 04/12/2026, sau mốc giờ shell 14:39 +07 |
| FET-01/02/04/08/10/11/14 và FE-UI-04 | Browser/keyboard/screen reader/zoom/viewport thực tế | Chưa chạy mới; không tái sử dụng kết quả cũ thành kết quả lần này | Chưa chạy | Đây là review source, chưa triển khai |
| lint/typecheck/tests/build | Chạy khi sửa implementation | Không sửa implementation; chưa chạy bộ gates | Chưa chạy — không phải nghiệm thu | Không tuyên bố regression đạt |
| Kiểm tra tài liệu | Không lỗi whitespace trong diff tracker, liên kết tương đối của hai file mới tồn tại, đủ UXR-01..08 | Đạt; Git có cảnh báo LF sẽ chuyển CRLF khi chạm file, không có lỗi whitespace | Pass — tài liệu | `git diff --check -- digitalbanking-docs/docs-frontend/management/03-work-tracker.md`; `node -e` đọc hai Markdown, kiểm local links bằng fs.existsSync và đủ tám heading; 04/12/2026 |

## 5. Tài liệu và review

| Hạng mục | Kết quả / liên kết |
|---|---|
| Feature / standards / design / local guide | Giữ hành vi hiện có; đề xuất nằm trong evidence, chưa sửa baseline design |
| Tracker / GAP | Thêm mục FE-FND-03-UIUX-REVIEW cuối tracker; không đóng GAP |
| Review UI của người dùng | Chưa duyệt các đề xuất |
| Review tích hợp / PR | Chưa có |
| Readiness / xác nhận merge | Chưa có; không commit/push/merge |

## 6. Kết quả lần chạy

Chờ review đề xuất — mức đọc source. Ưu tiên UXR-01..03 (form, navigation/contrast, focus), rồi UXR-04..07 (tokens, dashboard, state feedback/mobile); UXR-08 cần đo trước khi tối ưu. Browser và catalog CLI chưa có bằng chứng mới. Không ghi quyết định BE/BA/Security được duyệt và không thay trạng thái nghiệm thu FE-TEST-03. Khi triển khai cần phiếu riêng, đồng bộ design và kiểm chứng các hành vi liên quan.

## 7. Lệnh tính contrast và quét CSS đã chạy

Chạy từ `C:\project\cloude` bằng PowerShell; không tải mạng hoặc thay file:

```powershell
node -e 'const fs=require("fs"),p=require("path");const root="digitalbanking-frontend/src";const files=[];function walk(d){for(const e of fs.readdirSync(d,{withFileTypes:true})){const f=p.join(d,e.name);if(e.isDirectory())walk(f);else if(/\.(css|tsx)$/.test(f))files.push(f)}}walk(root);const css=files.filter(f=>f.endsWith(".css"));const all=css.map(f=>fs.readFileSync(f,"utf8")).join("\n");const c=h=>{const a=h.match(/../g).map(v=>parseInt(v,16)/255).map(v=>v<=.04045?v/12.92:((v+.055)/1.055)**2.4);return a[0]*.2126+a[1]*.7152+a[2]*.0722};for(const [fg,bg]of[["2868b2","173b5e"],["8cb4e4","ffffff"],["65768a","ffffff"]]){const a=c(fg),b=c(bg);console.log(fg+" on "+bg+": "+((Math.max(a,b)+.05)/(Math.min(a,b)+.05)).toFixed(2)+":1")}console.log(JSON.stringify({cssFiles:css.length,hexOccurrences:(all.match(/#[0-9a-f]{3,8}\b/gi)||[]).length,cssVariableUses:(all.match(/var\(--/g)||[]).length,reducedMotionFiles:css.filter(f=>fs.readFileSync(f,"utf8").includes("prefers-reduced-motion"))},null,2));'
```
