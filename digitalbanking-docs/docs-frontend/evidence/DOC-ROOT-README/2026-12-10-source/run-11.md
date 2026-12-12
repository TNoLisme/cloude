# Phiếu chạy task DOC-ROOT-README / run-11

## 1. Định danh và đầu vào

| Trường | Giá trị |
|---|---|
| Ngày / người thực hiện | 2026-12-11, Asia/Bangkok; Codex |
| Task cha / con | DOC-ROOT-README — `digitalbanking-docs/docs-frontend/management/03-work-tracker.md` |
| FE SHA / working tree | Commit nền theo run-10 chưa xác minh trong lượt này; working tree dirty từ các lượt trước. README, tracker và evidence có thay đổi trước run-11; không quy các thay đổi đó cho run-11. |
| BE SHA / môi trường | Không sửa/chạy backend; chỉ quét source mappings và đọc config/security. Không gọi API/AWS. |
| Contract | OpenAPI v1.5.0 (`digitalbanking-docs/openapi/digital-banking-v1.yaml`); không sửa. |
| Mức chứng minh | Source review và validator tĩnh Bun cho controller/YAML/README; không chạy API/browser. |
| Nguồn đã đọc | Root README §§1–4; các khai báo Java `@RestController`, `@RequestMapping` và `@*Mapping` dưới backend `src/main/java`; OpenAPI v1.5.0; security chain, controller/service authorization; FE README/tracker/roadmap/lifecycle/template; run-10. |
| Phạm vi được phép | Yêu cầu chat ngày 2026-12-11: nối Mục 4, giữ nguyên Mục 1–3, liệt kê endpoint có controller thành bốn bảng/bốn cột, đối chiếu OpenAPI và dùng relative link. |

## 2. Kiểm tra sẵn sàng

| Phụ thuộc / GAP / câu hỏi | Căn cứ và ảnh hưởng | Quyết định người dùng, ngày và nguồn | Có được tiếp tục? |
|---|---|---|---|
| Kết quả route run-09 | Parser inventory run-09 cho kết quả lệch vì xử lý annotation/path chưa đầy đủ; không dùng kết luận source/OpenAPI-only trước đó. Quét hiện tại xác định 53 method mappings và đối chiếu YAML. | Chat người dùng ngày 2026-12-11 yêu cầu quét trực tiếp controllers và đối chiếu OpenAPI. | Có; xác nhận lại toàn bộ mappings và hàng README trước kết luận. |
| Runtime availability | Bean có property conditions; backend không được khởi chạy. | Không có quyết định runtime/môi trường từ owner trong phạm vi task docs. | Có; chỉ ghi điều kiện từ source, không tuyên bố API đã chạy. |

## 3. Thay đổi và kịch bản

- README §4: tách hai mapping FIDO/passcode; thêm maker `POST /admin/accounts/{accountId}/status`; giữ checker account-status approval.
- Chuẩn hóa mô tả header maker-checker và chú thích inventory; giữ bốn bảng/relative OpenAPI link.
- Không thay nội dung Mục 1–3, backend source, YAML; không gọi API/browser/AWS.

## 4. Đối chiếu hoàn thành

| Đầu ra / AC / FET | Expected | Actual | Pass/Fail/Blocked/Chưa chạy | Evidence / command / timestamp |
|---|---|---|---|---|
| Controller inventory vs OpenAPI | Mọi API v1 mapping source được liệt kê và đối chiếu operation; không thêm operation không có controller | 29 khai báo `@RestController`, trong đó 28 lớp có method mapping API v1; 53 mappings khớp 53 OpenAPI operations sau chuẩn hóa path variables; không có source-only/OpenAPI-only. README liệt kê đủ 53 mappings. | Pass — validator tĩnh | Inline Bun validator trên source, YAML và README, 2026-12-11 |
| Bốn bảng / cấu trúc | Đúng bốn nhóm, bốn cột như yêu cầu | Bốn heading đúng; mỗi bảng có header bốn cột; 53 endpoint rows duy nhất khớp source mappings. | Pass — validator tĩnh | Inline Bun validator, 2026-12-11 |
| Relative OpenAPI link | Dẫn đúng `digitalbanking-docs/openapi/digital-banking-v1.yaml` | Link tương đối hiện diện trong Mục 4. | Pass — validator tĩnh | Inline Bun validator, 2026-12-11 |
| Giữ Mục 1–3 | Không đổi nội dung đã có | Chỉnh sửa README trong run-11 chỉ thuộc Mục 4; Mục 1–3 được giữ nguyên. | Pass — phạm vi edit | Các thay đổi README trong lượt này chỉ nằm ở Mục 4, 2026-12-11 |
| API/browser runtime | Không khẳng định chưa kiểm thử | Không khởi chạy backend, không gửi request API/browser. | Chưa chạy | Không có runtime evidence; 2026-12-11 |

## 5. Tài liệu và review

| Hạng mục | Kết quả / liên kết |
|---|---|
| Feature / standards / design / local guide cần đồng bộ | Root README §4; đối chiếu OpenAPI v1.5.0 và `docs-common/07. API contracts.md`; không đổi API/contract. |
| Tracker / GAP | DOC-ROOT-README vẫn Chờ review; tracker ghi run-11, Mục 7 còn mở. |
| Review UI / tích hợp / PR | Không áp dụng; chưa có review docs/PR, không commit/merge. |

## 6. Kết quả lần chạy

README §4 liệt kê toàn bộ 53 method mappings API v1 có controller thuộc 28 lớp, chia bốn bảng; 53 mapping khớp đủ 53 OpenAPI operations. Validator Bun cuối cùng xác nhận 29 khai báo `@RestController`, 53 mappings, 53 hàng endpoint duy nhất, bốn bảng đúng cấu trúc bốn cột và relative link; không có mapping/operation thừa hoặc thiếu. Evidence run-11 và tracker link hiện diện. Không có API/browser/runtime evidence. Task DOC-ROOT-README giữ Chờ review.
