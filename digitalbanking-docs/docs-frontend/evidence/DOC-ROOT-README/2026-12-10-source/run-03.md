# Phiếu chạy task DOC-ROOT-README / run-03

## 1. Định danh và đầu vào

| Trường | Giá trị |
|---|---|
| Ngày / người thực hiện | 10/12/2026, Asia/Bangkok; Codex |
| Task cha / con | DOC-ROOT-README; tracker `management/03-work-tracker.md` |
| FE SHA / working tree | Baseline tham chiếu run-01 `4ff35bc9`; có README/evidence/tracker edits trong working tree; không xác nhận commit SHA mới |
| BE SHA / môi trường | Không đổi BE source; đọc source hiện tại tĩnh, không chạy service |
| Contract | OpenAPI v1 `1.5.0` theo README/AI docs; không đổi contract |
| Mức chứng minh | Đọc source/tài liệu; checks README tĩnh sẽ được ghi ở run-03 sau khi chạy |
| Nguồn đã đọc | Root `README.md`; `.github/workflows/cd.yml`; backend `application.yml`, `.env.example`, `AppProperties`, `SystemOneAdvisoryClient`, `PreTransferAdvisoryService`, advisory composition/rate-limit; FE `PreTransferAdvisoryPanel`, transfer API; AI design `docs-common/design/06`, BE-AI-03 verification; docs AWS `docs-common/12`, backend cloud deployment plan/runbook/network/TLS/database/release; cloud smoke evidence FE-REL-03; FE README, tracker, roadmap, FE-03, architecture/API standards, lifecycle/template, prior DOC-ROOT-README run-01/02 |
| Phạm vi được phép | Yêu cầu người dùng trong chat 10/12/2026: đọc source/tài liệu hiện repository và làm rõ AI transfer advisory cùng kiến trúc AWS Cloud trong root `README.md`; tách cloud/local sơ đồ, kiểm link/Mermaid, không tiết lộ secrets |

## 2. Kiểm tra sẵn sàng

| Phụ thuộc / GAP / câu hỏi | Căn cứ và ảnh hưởng | Quyết định người dùng, ngày và nguồn | Có được tiếp tục? |
|---|---|---|---|
| Cloud topology còn khác biệt giữa actual workflow/evidence và target docs | Workflow deploy FE S3/CloudFront; BE ECR và EC2 SSH conditional. Smoke evidence ghi manual SSM update/health 200, CD run SSH skipped. RDS/Nginx/TLS/Cloudflare target docs còn `Proposed`, chưa có runtime evidence; không mô tả như đã triển khai | Người dùng yêu cầu chỉ ghi điều có bằng chứng; chat 10/12/2026 | Có, ghi riêng phần observed và proposal, không khẳng định RDS/proxy/SSL/API routing runtime |
| SMS bridge ngoài repo | Cloud smoke ghi nhận `sns-bridge` và `/tmp/otp-to-ntfy.py` còn chạy, nhưng không ghi cấu hình kết nối hoặc end-to-end path; source backend chỉ cho thấy HTTP adapter tùy chọn và không có SNS SDK | Người dùng yêu cầu trình bày theo tài liệu/code; chat 10/12/2026 | Có, ghi rõ ngoài repo và giới hạn chứng minh |
| Advisory source / review | Rule + SystemOne source đang có; default-off; FE panel/timeout và server budget có cấu hình. Owner review Privacy/Security và nghiệm thu browser/load còn mở ở nguồn AI | Người dùng yêu cầu mô tả đúng code/config; chat 10/12/2026 | Có, mô tả cơ chế và trạng thái chưa nghiệm thu, không tuyên bố hiệu quả fraud |

## 3. Thay đổi và kịch bản

- Cập nhật `README.md` §2 với tiểu mục Transfer Risk Assessment/Advisory AI: frontend hai request rule-first/combined, backend aggregate/rule + SystemOne tùy chọn, fail-open/timeout/quota, cấu hình bật tắt và ranh giới advisory-only.
- Thay sơ đồ kiến trúc gộp bằng ba sơ đồ tách biệt: sequence advisory; AWS workflow/runtime evidence với RDS/Nginx/Cloudflare thể hiện là proposal; local Vite/Compose/MSW.
- Mô tả pipeline CD đúng theo source: FE S3 + CloudFront; backend ECR; EC2 SSH conditional; ghi chú lần cập nhật EC2 qua SSM và health từ evidence; Cloud target chưa nghiệm thu.
- Bổ sung nguồn tham chiếu tới AI, AWS deployment và cloud smoke evidence; cập nhật dòng tracker, giữ `Chờ review`.
- Không sửa application code, OpenAPI, migration hoặc infrastructure; không ghi giá trị secret/IP/account/digest.

## 4. Đối chiếu hoàn thành

| Đầu ra / AC / FET | Expected | Actual | Pass/Fail/Blocked/Chưa chạy | Evidence / command / timestamp |
|---|---|---|---|---|
| Mô tả AI | advisory-only, FE→BE→rule/provider, fallback/timeout/quota/env | Nội dung README đối chiếu code/config và design hiện hành; endpoint/transfer boundary, hai request FE, backend budget/provider, timeout/fallback và default-off được mô tả | Pass — đọc source | Đối chiếu tĩnh 10/12/2026 |
| AWS và local | Mô tả/sơ đồ riêng, phân biệt deployed evidence với proposal | Hai sơ đồ riêng; workflow S3/CloudFront + ECR, EC2 SSH conditional, SSM smoke evidence; RDS/proxy/TLS target chưa xác minh runtime; OTP bridge ghi là ngoài repo | Pass — đọc workflow/evidence | `.github/workflows/cd.yml`; cloud smoke FE-REL-03; cloud runbooks; đối chiếu 10/12/2026 |
| Relative links và Mermaid | Relative README links hợp lệ, Mermaid fenced blocks cân bằng và cấu trúc sơ đồ đúng | 28 relative links ngoài code/placeholders, 0 đích thiếu; 4 Mermaid blocks (sequenceDiagram, 2 flowchart LR, erDiagram), fences chẵn. `mmdc` không có; chưa render bằng Mermaid CLI. Lượt validator đầu tính nhầm 5 placeholder trong inline code; validator lọc inline/fenced code sau đó đạt | Pass — static; render CLI chưa chạy | `functions.eval` JS link/structure validator; 10/12/2026 |
| Markdown formatter | Chạy formatter nếu binary repository có sẵn | `digitalbanking-frontend/node_modules/.bin/prettier` không tồn tại; không cài dependency | Blocked — tooling vắng | Bash conditional kiểm tra `prettier --check ../README.md`; exit 3, 10/12/2026 |

## 5. Tài liệu và review

| Hạng mục | Kết quả / liên kết |
|---|---|
| Feature / standards / design / local guide cần đồng bộ | Không đổi hành vi FE/API; README tổng quan được đồng bộ theo `docs-common/design/06`, `FE-03` và cloud deployment docs. |
| Tracker / GAP | Dòng `DOC-ROOT-README` cập nhật run-03; task còn Chờ review, không đóng GAP. |
| Review UI của người dùng | Không áp dụng. |
| Review tích hợp / PR | Chưa có; đây là thay đổi tài liệu, không chạy runtime integration. |
| Readiness / xác nhận merge | Chưa có; không yêu cầu commit/merge. |

## 6. Kết quả lần chạy

README được cập nhật theo yêu cầu. Kiểm tra static xác nhận 28/28 liên kết Markdown tương đối resolve và bốn khối Mermaid có fence cân bằng, đúng loại sơ đồ; Mermaid CLI và Prettier không có sẵn nên chưa render/format CLI. Giới hạn: CD tự động hóa FE publish S3/CloudFront và BE image ECR; workflow EC2 SSH conditional, cloud evidence nêu cập nhật thủ công qua SSM. RDS, Nginx/TLS, Cloudflare và route API frontend chưa được xác minh runtime. AI default-off; SystemOne runtime code có nhưng hosted quality/latency, browser critical flow và owner review không được xác nhận trong lượt này. Task giữ Chờ review.
