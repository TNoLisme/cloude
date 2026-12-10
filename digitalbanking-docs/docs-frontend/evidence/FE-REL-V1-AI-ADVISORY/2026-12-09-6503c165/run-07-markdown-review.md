# FE-REL-V1-AI-ADVISORY / run-07 — Rà soát Markdown

## 1. Định danh và đầu vào

| Trường | Giá trị |
|---|---|
| Ngày / người thực hiện | 09/12/2026 Asia/Bangkok / Codex |
| Nguồn yêu cầu | User trong chat yêu cầu đọc lại Markdown, kiểm mức clean và tính đúng với hướng dẫn dự án |
| Revision | HEAD 6503c165 + working tree; các thay đổi AI đã được stage trước lượt này |
| Phạm vi | Tài liệu AI đang thay đổi và các chỉ mục trực tiếp liên quan; sửa Markdown, không sửa code/runtime/index |
| Nguồn | AGENTS; root/common/design/backend/FE README; FE roadmap/lifecycle/template/standards; API/OpenAPI 1.9.0; design/module/database; source và scripts advisory đã triển khai |
| Mức chứng minh | Đọc source/docs, kiểm liên kết/cấu trúc/whitespace; không chạy lại test nghiệp vụ |

## 2. Kiểm tra sẵn sàng

User cho phép rà/sửa trong scope hiện có. Không quyết định lại semantics, không tự tạo owner approval. Không xóa report hoặc sửa FAILED thành PASS; staging trước lượt này phải giữ nguyên.

## 3. Phát hiện và xử lý

| Phát hiện | Căn cứ / ảnh hưởng | Xử lý |
|---|---|---|
| Notice v4 nhưng thân spec vẫn tự nhận v2/v3 hiện hành | design/06–07, FE-03, CUST-TRANSFER; dễ dùng OR/2.5s/hai POST sai v4 | Chuẩn hóa current spec/ma trận v4, bỏ nhật ký khỏi thân đặc tả và dẫn index evidence; không xóa report |
| API v4 mới chỉ có notice, thiếu mục capability đầy đủ | §8.3.3 chỉ có v1–v3; OpenAPI 1.9.0 đã có v4 | Thêm §8.3.3.4, đúng tên TransferScenarioV4AssessmentResponse, sáu field, matrix/fallback/versions/privacy; không đổi YAML/code |
| Worker binding V32 còn là contract đích | Modules contract mô tả bảng/link worker đã được thay | Thay bằng public API, recipient projection, V39 read-time exact reference và V40; không đổi tiền |
| Mô tả V40 default/backfill không đúng SQL | V40 cột mới nullable; không backfill | Nói rõ NULL trên record cũ, red nullable/range và dual reader từ chối thiếu/overlap |
| C3 thiếu nền và C4 kế thừa cửa sổ bị mô tả mơ hồ | AdvisoryScenarioPolicy bắt buộc nền C3; C4 không có cửa sổ 30m/lượt/tổng C3 | Sửa điều kiện trong design/acceptance/demo guide, không thay logic code |
| Nguồn common bị đảo với BE/status/report | Root README §2/§6, FE-DOC-01 | Common giữ nghiệp vụ/API/design; BE giữ hiện thực/checks; report theo revision; prompt chỉ giữ audit/E2E còn lại |
| Draft/metadata/index chưa theo chuẩn | Design README §5: metadata/status/changelog; common index design đặt nhầm bảng | Bổ sung metadata, Draft — chờ review và changelog; đưa design/06–07 về bảng design; approval baseline không thay Extension |
| Link/heading và template hygiene | FE ưu tiên wikilink; có link module/timeline cũ mất target, H1 phụ trong nhật ký | Chuẩn hóa AI FE links, sửa target thật, H1 phụ thành H2. Tài liệu tham khảo ngoài chưa có được ghi rõ, không giả link/approval |
| Snapshot cũ đứng ngoài lịch sử, prompt lặp phần đã đạt | Tracker/index/BE-AI-06 | Chỉ mốc run-06 làm trạng thái checks mới nhất; snapshot trước đó vào lịch sử; prompt đọc manifest và hướng tới audit/E2E |

## 4. Kiểm chứng

| Kiểm tra | Actual / kết quả |
|---|---|
| Git state | HEAD 6503c165; giữ staged source/docs có sẵn; lượt này chỉ sửa Markdown |
| Python read-only checker | PASS: 26 Markdown đang thay đổi; 540 local targets tại lượt cấu trúc, 542 local Markdown/wiki targets hợp lệ sau thêm link run-07; không code fence lẻ, mỗi file đúng một H1 |
| git diff --check | PASS; chỉ cảnh báo LF/CRLF, không whitespace error |
| Get-FileHash .git/index -Algorithm SHA256 | Trước/sau cùng 7BD4681C25B7A9D7C26F41480A799A2BB5618DFDF3F74F194E1F939D0BDC5E3A |
| Kiểm ngữ nghĩa | Đối chiếu V39/V40 SQL, threshold reader, controller/scenario policy, OpenAPI schema tên/field; không thay semantics đã duyệt |
| Code/API/browser tests | NOT RUN — docs-only; số test run-06 vẫn là kết quả run-06 |

Checker lấy danh sách từ git diff HEAD --name-only và git ls-files --others --exclude-standard, kiểm target tương đối và wikilink/basename qua danh mục rg --files, bỏ URL ngoài và fenced code. Đây là kiểm local file targets/cấu trúc; không tuyên bố mọi external URL hoặc anchor lịch sử đều được kiểm qua browser. Không đọc .env/secret hoặc thay runtime.

## 5. Review và kết quả

| Hạng mục | Kết quả |
|---|---|
| Nguồn chung | API/design/modules/database và hai README đồng bộ phần advisory; không đổi yêu cầu MVP |
| BE / FE | BE-AI-05/06/07/index; FE-03/06/screen/demo guide/tracker đồng bộ |
| Evidence | Report cũ giữ nguyên kết quả, không nhận cleanup thành test PASS mới |
| Reviewer / merge | Không có approval PO/BA/Security/merge mới; E2E/hiệu chuẩn/retention/load/production vẫn mở |
| Permalink cuối | Chưa có commit chứa lần clean này; cần gắn permalink/source manifest sau commit thật, không trỏ HEAD cũ cho code chưa commit |

## 6. Kết quả lần chạy

Docs AI đã được chuẩn hóa trong phạm vi 26 Markdown thay đổi: nguồn nghiệp vụ và snapshot lịch sử phân biệt rõ, không còn dùng worker/timing/provider policy cũ làm yêu cầu v4. Giữ các placeholder/baseline của tính năng khác theo design conventions, không xóa báo cáo audit ngoài task. Lượt này không stage/commit/push; user cần review và stage lại các bản Markdown mới trước commit.
