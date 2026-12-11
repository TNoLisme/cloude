# Phiếu chạy task DOC-ROOT-README / run-07

## 1. Định danh và đầu vào

| Trường | Giá trị |
|---|---|
| Ngày / người thực hiện | 2026-12-11, Asia/Bangkok; Codex |
| Task cha / con | DOC-ROOT-README — `digitalbanking-docs/docs-frontend/management/03-work-tracker.md` |
| FE SHA / working tree | Commit nền: `c250c9c49ef38952c053ae0c389488a5ef37e5bc`, nhánh `main`. Tree dirty trước/sau lượt này; README/tracker và các phiếu run-05, run-06 đã có thay đổi từ lượt trước; run-07 được cập nhật cho ERD và validator. Không gán các thay đổi khác cho lượt này. |
| BE SHA / môi trường | Không xác định BE SHA; chỉ đọc SQL migration trong working tree. Không chạy database/backend/runtime. |
| Contract | Không áp dụng; không sửa API/OpenAPI. Schema căn cứ migration Flyway V1–V39. |
| Mức chứng minh | Đọc source SQL và kiểm tra tĩnh tài liệu; không introspect schema runtime. |
| Nguồn đã đọc | `digitalbanking-backend/src/main/resources/db/migration/V1__init_schema.sql` đến `V39__transfer_advisory_reference.sql` (toàn bộ 39 file theo thứ tự version); `digitalbanking-docs/docs-common/04. Database design & analysis.md` chỉ để đối chiếu thuật ngữ; `docs-common/06. System architecture.md`; `docs-common/design/04. security.md`; `docs-common/design/05. Modules contract.md`; `docs-backend/README.md`; FE README/tracker/roadmap/lifecycle/template/evidence conventions; README gốc. Schema và tên FK lấy từ DDL, không chép ERD docs cũ. |
| Phạm vi được phép | Yêu cầu người dùng trong chat ngày 2026-12-11: “Nối tiếp Mục 3. Thiết kế Cơ sở dữ liệu (ERD) vào README.md (giữ nguyên Mục 1–2).” Đọc toàn bộ migrations, biểu diễn đúng PK/FK/kiểu/cardinality và liệt kê vai trò các bảng thật trong `banking`; không suy đoán, không vẽ FK cho mã tham chiếu mềm. |

## 2. Kiểm tra sẵn sàng

| Phụ thuộc / GAP / câu hỏi | Căn cứ và ảnh hưởng | Quyết định người dùng, ngày và nguồn | Có được tiếp tục? |
|---|---|---|---|
| Schema hiện hành | Đã đọc toàn bộ V1–V39 theo version. DDL tạo 37 bảng; migrations cũng tạo 5 view đọc, không coi là bảng lưu trữ. Dùng state cuối sau các ALTER/constraint/index. | Yêu cầu trong chat ngày 2026-12-11; migration là nguồn trực tiếp. | Có; README mô tả schema nguồn. |
| Cardinality / tham chiếu mềm | FK nullable/non-null, PK/UNIQUE xác định optionality và cardinality. `audit_log.entity_type/entity_id` không có FK. V20 reservation có FK ghép sang transfer. | Yêu cầu trong chat ngày 2026-12-11. | Có; chỉ biểu diễn quan hệ DDL thực tế. |
| Runtime schema | Không truy cập/đối chiếu DB đang chạy trong phạm vi tài liệu này. | Không có yêu cầu runtime introspection; giới hạn được nêu rõ. | Có, với mức chứng minh chỉ đọc source migration. |

## 3. Thay đổi và kịch bản

- Nối riêng `## 3. Thiết kế Cơ sở dữ liệu (ERD)` sau Mục 2; giữ nguyên nội dung Mục 1–2.
- Một Mermaid `erDiagram` bao quát các bảng lưu trữ trong schema `banking`, chỉ liệt kê field PK/FK với kiểu SQL; quan hệ Crow's Foot phản ánh nullable FK, unique FK và FK thường. FK ghép của `limit_transfer_reservation` được nêu rõ; không dựng quan hệ từ `audit_log.entity_id`.
- Bảng vai trò liệt kê 37 tên bảng `banking` có trong migration; các view được loại khỏi danh sách bảng.
- Cập nhật dòng task DOC-ROOT-README trong tracker, giữ trạng thái Chờ review; tạo phiếu run-07.
- Không sửa backend, OpenAPI, API, code hay cấu hình.

## 4. Đối chiếu hoàn thành

| Đầu ra / AC / FET | Expected | Actual | Pass/Fail/Blocked/Chưa chạy | Evidence / command / timestamp |
|---|---|---|---|---|
| Nguồn migration | Đọc đủ V1 đến phiên bản mới nhất theo thứ tự | Đọc toàn bộ V1–V39; tổng hợp DDL sau ALTER, có 37 bảng và 5 view | Pass — đọc source | SQL migrations trong `digitalbanking-backend/src/main/resources/db/migration/`, 2026-12-11 |
| ERD | Một `erDiagram`; tên/kiểu PK-FK đúng; cardinality đúng unique/nullability; không FK mềm | Đã đối chiếu 37 bảng và 109 cột PK/FK/UK trong diagram với DDL; 70 FK constraint (bao gồm FK ghép) khớp 70 cạnh theo optionality/uniqueness; bảng vai trò đủ 37 tên; `audit_log.entity_id` không là FK | Pass — kiểm tra tĩnh inline Node.js | Migration V1–V39 và validator chạy sau chỉnh sửa, 2026-12-11 |
| Danh mục bảng | Tên thực tế và vai trò | Liệt kê 37 bảng lưu trữ; không liệt kê các view như bảng | Pass — kiểm tra tĩnh | Validator đếm tập `CREATE TABLE`, entity và hàng bảng vai trò, 2026-12-11 |
| Bảo toàn Mục 1–2 | Nội dung trước đó không đổi | Mục lục và các mục 1–2 giữ nguyên; mục 3 nằm sau mục 2 | Pass — kiểm tra tĩnh | Đối chiếu README sau nối mục 3, 2026-12-11 |

## 5. Tài liệu và review

| Hạng mục | Kết quả / liên kết |
|---|---|
| Feature / standards / design / local guide cần đồng bộ | README tổng quan, nội dung schema trích trực tiếp migration. Không đổi hành vi FE/API; không sửa schema docs nguồn vì ngoài phạm vi và nguồn DB triển khai là DDL. |
| Tracker / GAP | Cập nhật dòng `DOC-ROOT-README`: mục 1–3 đã viết, mục 4–7 chưa viết; task vẫn Chờ review. |
| Review UI của người dùng | Không áp dụng. |
| Review tích hợp / PR | Chưa có; chỉ thay đổi tài liệu. |
| Readiness / xác nhận merge | Không yêu cầu commit/merge. |

## 6. Kết quả lần chạy

Mục 3 nối tiếp Mục 2 với một ERD theo DDL V1–V39, 109 cột PK/FK/UK trên 37 bảng và bảng vai trò của 37 bảng. 70 FK constraint (có FK ghép) được thể hiện đúng tính bắt buộc và uniqueness; không vẽ FK mềm `audit_log.entity_id`. Giới hạn: chưa xác nhận schema trên database runtime; kết quả là đọc migration và kiểm tra tĩnh README. Task DOC-ROOT-README giữ Chờ review, mục 4–7 còn mở.

Kiểm tra sau chỉnh sửa: validator `node --input-type=module` — **PASS**: đủ 39 migration V1–V39; 37 bảng khớp entity; toàn bộ 109 field ERD khớp cột và kiểu SQL; PK/FK/UK marker được migration xác nhận; 70 FK khớp 70 relationship và cardinality nullable/unique; 37 dòng vai trò khớp tên bảng; các mục 1–2 đứng trước mục 3; không có cạnh FK `audit_log.entity_id`. Không chạy backend/frontend tests, browser hoặc deploy vì thay đổi tài liệu.
