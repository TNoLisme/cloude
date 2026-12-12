# Phiếu chạy task DOC-ROOT-README / run-06

## 1. Định danh và đầu vào

| Trường | Giá trị |
|---|---|
| Ngày / người thực hiện | 2026-12-11, Asia/Bangkok; Codex |
| Task cha / con | DOC-ROOT-README — `management/03-work-tracker.md` |
| FE SHA / working tree | Commit nền quan sát trước chỉnh sửa: `c250c9c49ef38952c053ae0c389488a5ef37e5bc`, nhánh `main`. Working tree ban đầu đã dirty: `README.md`, tracker đã modified và `run-05.md` untracked; không quy các thay đổi có sẵn cho lượt này. |
| BE SHA / môi trường | Không chạy backend, AWS hoặc API; đọc workflow/config/source trong working tree. |
| Contract | OpenAPI v1 `1.5.0`; không sửa contract. |
| Mức chứng minh | Đọc source/configuration và kiểm tra tĩnh nội dung tài liệu. |
| Nguồn đã đọc | `.github/workflows/cd.yml`; `digitalbanking-backend/compose.yaml`, `compose.qa.yaml`, `application.yml`, `TransferRiskAssessmentController`, `TransferRiskAssessment`, `PreTransferAdvisoryService`, `TransferAdvisoryConfiguration`, `SystemOneAdvisoryClient`, `AppProperties`; `digitalbanking-frontend/package.json`, `PreTransferAdvisoryPanel.tsx`; `docs-common/design/05. Modules contract.md`, `design/06. transfer-advisory.md`, OpenAPI v1; backend architecture conventions; FE README, tracker, roadmap, lifecycle/template, FE-03, frontend architecture và local development guide. |
| Phạm vi được phép | Yêu cầu người dùng ngày 2026-12-11 trong chat: nối riêng Mục 2 vào `README.md`, giữ nguyên toàn bộ nội dung phía trên; mô tả kiến trúc triển khai AWS đã nêu, backend modular monolith và hai lượt advisory rule rồi SystemOne, biến cấu hình, và local dev. |

## 2. Kiểm tra sẵn sàng

| Phụ thuộc / GAP / câu hỏi | Căn cứ và ảnh hưởng | Quyết định người dùng, ngày và nguồn | Có được tiếp tục? |
|---|---|---|---|
| Nội dung kiến trúc triển khai và thành phần được phép nêu | User chỉ định rõ các node/luồng AWS và cấm Cloudflare DNS, Nginx, Let's Encrypt; `.github/workflows/cd.yml` xác nhận quy trình build/deploy SPA và image backend. Không thêm thành phần ngoài chỉ định. | Yêu cầu trong chat ngày 2026-12-11. | Có, trong đúng phạm vi mô tả/sơ đồ đã yêu cầu. |
| Ngữ nghĩa advisory và config | Source hiện tại cùng `design/06`, OpenAPI và BE code cho thấy rule-only trước, lượt classifier sau; không thay đổi contract hoặc hành vi. | Yêu cầu trong chat ngày 2026-12-11; đọc source làm căn cứ mô tả, không ghi nhận thay phê duyệt BE/BA/Security. | Có, chỉ tài liệu hóa trạng thái code/source. |

## 3. Thay đổi và kịch bản

- Nối các tiểu mục 2.1–2.3 sau Mục 1; không thay đổi phần README đã có trước đó.
- 2.1 có một `flowchart LR`: GitHub Actions CD → SPA build (`dist/`, mock false) → S3 → CloudFront; và build image → ECR → EC2/container `banking-backend` port 8080 → RDS PostgreSQL 16 private, cùng `sns-bridge` nhận OTP qua `APP_NOTIFICATION_SMS_ENDPOINT`.
- 2.2 mô tả modular monolith/Ports & Adapters, advisory-only và hai lượt rule-only rồi SystemOne; có một `sequenceDiagram`, không đặt dấu `;` trong nội dung nhãn mũi tên. Bảng liệt kê đủ các biến `APP_TRANSFER_ADVISORY_*` từ `application.yml`; ngưỡng/policy DB và quota transfer/customer được nêu đúng nguồn cấu hình.
- 2.3 có một `flowchart LR` cho lệnh `pnpm dev:api`, `pnpm dev:mock`, Vite, Docker Compose backend và PostgreSQL 16.
- Không sửa code, API, AWS config hoặc design UI; không tuyên bố triển khai/browser đã nghiệm thu.

## 4. Đối chiếu hoàn thành

| Đầu ra / AC / FET | Expected | Actual | Pass/Fail/Blocked/Chưa chạy | Evidence / command / timestamp |
|---|---|---|---|---|
| README Mục 2.1 | Một sơ đồ `flowchart LR` phản ánh chính xác topology được chỉ định, không thêm hạ tầng cấm | Đạt: topology các nhánh SPA/backend, RDS private và bridge có đủ; không có chuỗi `Cloudflare DNS`, `Nginx`, `Let's Encrypt` | Pass — kiểm tra tĩnh | Node inline validator; xem lệnh/kết quả tại §6, 2026-12-11 |
| README Mục 2.2 | Một `sequenceDiagram`, advisory rule-only rồi SystemOne, config table đầy đủ | Đạt: đúng một sequence diagram, không có dấu `;` trong dòng mũi tên; đủ 8 biến từ `application.yml` | Pass — kiểm tra tĩnh | Node inline validator; xem lệnh/kết quả tại §6, 2026-12-11 |
| README Mục 2.3 | Một `flowchart LR` Vite + Compose backend/PostgreSQL 16 | Đạt: dev:api/dev:mock, Vite, Compose backend và PostgreSQL 16 được thể hiện | Pass — kiểm tra tĩnh | Node inline validator; xem lệnh/kết quả tại §6, 2026-12-11 |
| Bảo toàn nội dung phía trên | Nội dung README trước Mục 2 không đổi | Đạt: patch chỉ append Mục 2 sau phần nội dung hiện có | Pass — kiểm tra thao tác tài liệu | Append-only edit; cấu trúc mục 1 đứng trước mục 2, Node inline validator, 2026-12-11 |

## 5. Tài liệu và review

| Hạng mục | Kết quả / liên kết |
|---|---|
| Feature / standards / design / local guide cần đồng bộ | Không đổi hành vi FE/API; README tổng quan mô tả theo source và docs hiện có. Không chỉnh sửa design vì không đổi UI. |
| Tracker / GAP | Cập nhật dòng `DOC-ROOT-README` trong `management/03-work-tracker.md`: mục 1–2 đã viết, mục 3–7 còn thiếu; trạng thái Chờ review. |
| Review UI của người dùng | Không áp dụng. |
| Review tích hợp / PR | Chưa có. |
| Readiness / xác nhận merge | Không yêu cầu commit/merge; không chạy deploy. |

## 6. Kết quả lần chạy

README đã được nối tiếp Mục 2.1–2.3 và tracker/evidence được đồng bộ. Trạng thái task vẫn Chờ review; mục 3–7 còn thiếu. Mức chứng minh là đọc source/configuration, không phải quan sát hạ tầng AWS đang chạy hoặc kiểm chứng runtime.

Kiểm tra cuối: `node --input-type=module` static assertions trên `README.md` và `application.yml` — **PASS**: đúng 3 Mermaid block; flowchart LR cho 2.1/2.3 và sequenceDiagram cho 2.2; đủ nhãn topology/local; không có dấu chấm phẩy trên dòng mũi tên; không có thành phần cấm; đủ 8 biến advisory; thứ tự mục đúng. Không chạy backend/frontend tests, browser hoặc deploy vì chỉ thay đổi tài liệu.
