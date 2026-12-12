# FE-07 — Audit và bằng chứng tra soát

> M4 v1 ngày 27/11/2026: khu vực staff đã nối GET audit list/detail chỉ đọc qua v1; export khóa. QA browser, masking và correlation đang kiểm chứng tại [[digitalbanking-docs/docs-frontend/evidence/FE-REL-V1-M4/2026-11-27-b368888/run-01.md]].

| Thuộc tính | Giá trị |
|---|---|
| Dự án / mã | Digital Banking MVP / FE-07 |
| Phiên bản / ngày | 1.2 / 09/11/2026 |
| Trạng thái tài liệu | Hoàn thành |
| Phê duyệt v1.2 | Người phụ trách Frontend chốt trong chat ngày 09/11/2026 |
| Baseline đã chốt | Nội dung trước phần bổ sung design được người phụ trách FE xác nhận ngày 09/11/2026 |
| Owner / reviewer | Frontend / Backend, QA |

## 1. Mục tiêu và phạm vi

Staff được quyền tra cứu/xem audit theo reference, correlation, actor, action, entity và thời gian. Auditor xuất bằng chứng theo permission đã chốt. UI trình bày dữ liệu read-only và phân loại theo response allowlist.

## 2. Nguồn và phụ thuộc

Yêu cầu tại [[digitalbanking-docs/docs-common/03. SRS.md]], API tại [[digitalbanking-docs/docs-common/07. API contracts.md]] và [[digitalbanking-docs/openapi/digital-banking-v1.yaml]].

FR-034–040/052–053, UC-012, AC-018–024/029. Contract 07 §8.6 và [[06-audit-and-traceability]], [[digitalbanking-docs/docs-common/design/01. audit-traceability.md]].

[[digitalbanking-docs/docs-frontend/standards/03-api-and-data.md#API-PAGE-01 — Filter và phân trang]], [[digitalbanking-docs/docs-frontend/standards/04-auth-and-security.md#FE-SEC-03 — Dữ liệu nhạy cảm và browser storage]].

## 3. Màn hình và điều hướng

STAFF-AUDIT với list/filter và detail panel theo auditId. Deep link chi tiết qua route state/query an toàn được FE-FND-03 chốt. Menu/action theo AUDIT_READ/AUDIT_EXPORT, matrix nguồn theo GAP-07.

### Design UI của màn hình

- [[digitalbanking-docs/docs-frontend/design/screens/STAFF-AUDIT.md]].

Trạng thái đã có code và các vùng chờ cập nhật được ghi trong từng file. Quy tắc cập nhật tại [[digitalbanking-docs/docs-frontend/design/README.md#UI-DOC-01 — Cập nhật theo màn hình]].

## 4. Luồng người dùng

1. Mở audit, apply khoảng thời gian/filter đã validate.
2. searchAudit trả page/asOf, hiển thị actor/action/outcome/time/correlation.
3. getAuditRecord theo auditId để đọc chi tiết đã mask.
4. Chọn export với quyền và filter hiện hành, review format/maxRows.
5. exportAudit trả stream/file, giữ trạng thái tải và correlation khi lỗi.
6. Copy reference/correlation đã cho phép để tra soát, link transaction theo quyền.

## 5. Trạng thái giao diện

Search loading/empty/filter-empty/error và detail loading/404/403. Export có trạng thái preparing/downloading/success/error, 413 yêu cầu thu hẹp filter hoặc maxRows. Có thể hủy chờ tải phía browser và giải phóng object URL sau sử dụng.

## 6. Thành phần và dữ liệu

AuditFilter/Table/DetailPanel/ExportDialog và shared download transport. Render detail theo allowlist có label nghiệp vụ. Query cache chỉ dữ liệu được phép trong phiên. File download nhạy cảm được xử lý theo quyền, dataset tổng hợp cho demo/evidence.

## 7. Tương tác API

| operationId | Method / path |
|---|---|
| searchAudit | GET /audit |
| getAuditRecord | GET /audit/{auditId} |
| exportAudit | GET /audit/export |

Export baseline có format CSV/JSONL, maxRows tối đa 10000, response text/csv hoặc application/x-ndjson. Search/filter query theo YAML, Content-Disposition qua transport an toàn.

## 8. Validation và thông báo

From/to và page theo API-PAGE-01, maxRows theo schema. Tên file được làm sạch khi lưu. Lỗi file có thể là Problem JSON, transport kiểm tra status/content-type trước download. Correlation ID hiển thị để hỗ trợ, nội dung raw nhạy cảm theo FE-SEC-03.

## 9. Trường hợp đặc biệt

Permission thay đổi trong lúc export xử lý theo 403. Mạng ngắt giữa tải file báo tải chưa hoàn tất. Range rộng/413 hướng dẫn thu hẹp. Hash-chain/tamper/retention/legal hold cần bằng chứng và công cụ BE, các hành động UI bổ sung theo GAP-10.

## 10. Tiêu chí nghiệm thu

FET-11 chứng minh search/detail/filter/time/page, masking, quyền export, định dạng/file header, lỗi 413 và download failure. AC-021 về append-only có UI read-only và BE tamper evidence đi kèm. AC-022 có correlation xuyên reference. FET-13 kiểm tra direct URL/role.

## 11. Liên kết triển khai

FE-07-01 trong tracker. Source ReadOnlyPages.tsx cũ chỉ là phần tham khảo layout. Evidence gồm sample export đã mask, browser kết quả và BE audit report theo FET-11.

## 12. Vấn đề cần chốt

GAP-07 quyền export và GAP-12 đã có quyết định cho lát M6 v1 tại DEC-INT-025. Người phụ trách FE chốt tải trực tiếp `exportAudit` cho Auditor theo filter đang áp dụng, CSV hoặc JSONL, mặc định và tối đa 10.000 dòng. FE dùng permission gate của BE, kiểm MIME/tên attachment và xử lý 413/403/429. File không đi qua cache ứng dụng. Job export/giới hạn khác thuộc `OI-API-11` và retention/legal hold thuộc GAP-10. [M6 run-02](../evidence/FE-REL-V1-M6/2026-11-29-b368888/run-02.md).

Chrome đã kiểm tải JSONL theo reference đang áp dụng và lỗi 413 với `maxRows=1`. Modal hướng dẫn thu hẹp bộ lọc và trình duyệt không phát sinh lượt tải mới ở ca 413. [M6 run-04](../evidence/FE-REL-V1-M6/2026-11-29-c1092cc/run-04.md).

### FE-07-01-MOCK ngày 21/11/2026

Preview staff độc lập tại `/staff/audit?auditPreview=v2` dùng dữ liệu tổng hợp và contract v2 Draft FE/mock để gọi `searchAudit`; route `/staff/audit/{auditId}?auditPreview=v2` gọi `getAuditRecord`. Bộ lọc mock gồm actor ID, action, outcome và khoảng thời gian; page 0-based; không gửi `sort` khi whitelist chưa xác nhận. Chi tiết chỉ render metadata có schema, không render `beforeState`/`afterState` object tự do hay `clientInfo`. Kịch bản default/empty/slow/error/forbidden dùng MSW rõ ràng trong dev/test. Nút export bị khóa vì GAP-12 và quyền GAP-07 chưa chốt cho runtime v2. Không nối session staff, không khẳng định audit chain hoặc export BE. Kết quả [[digitalbanking-docs/docs-frontend/evidence/FE-07-01-MOCK/2026-11-21-70eb0ea/run-01.md]].

Run-02 ngày 22/11/2026 đã xem list/detail trên Chrome mock và sửa lưới bộ lọc tại viewport hẹp. UI vẫn chờ review; GAP-07/12, export và tích hợp API thật không thay đổi. [[digitalbanking-docs/docs-frontend/evidence/FE-07-01-MOCK/2026-11-22-07ccdaf/result.md]].

### P1 — Audit search v1 / 03/12/2026

FE-07-01-AUDIT-SEARCH bổ sung correlationId/reference/actorUserId/actorType/action/entityType/entityId/outcome/from/to theo searchAudit v1. Form có label, validation theo YAML; thời gian nhập UTC, from bao gồm/to không bao gồm; không gửi sort, giữ mặc định thời gian BE khi bỏ trống. Nháp chỉ gửi khi Tra cứu; áp dụng/xóa lọc hoặc đổi size reset trang 0. Bộ lọc trong memory, không persist URL/storage. Export chụp bộ lọc đang áp dụng khi mở dialog, bỏ page/size, không lấy nháp chưa áp dụng.

List có actor/entity/correlation/asOf; detail thêm recordedAt, actor type/userId/role, requestId, recordHash/prevHash/hashVersion. Chỉ metadata allowlist, không render raw beforeState/afterState/clientInfo; không tự xác minh hash-chain từ UI. Lỗi 403/404 có thông báo an toàn, không retry tự động; 403 không giữ kết quả cũ. UI/mock và kiểm chứng ghi tại [Run-01](../evidence/FE-07-01-AUDIT-SEARCH/2026-12-03-c1092cc/run-01.md). Chưa duyệt UI hoặc nghiệm thu API/browser; GAP-07/12 và task cha giữ mở.


## FE-FND-03-UI-REFRESH — 05/12/2026

Audit list dùng bảng native với time/action/entity/actor/outcome và correlation được phép. Detail có navigation các kết quả đã tải nếu query còn data; không mở GET list khi direct detail. Export/403/allowlist và ngữ nghĩa filter UTC không đổi. Ảnh concept là hướng visual, chưa là browser evidence. Chi tiết source/phạm vi tại [[digitalbanking-docs/docs-frontend/management/25-banking-ui-refresh.md]]; kết quả thật tại [[digitalbanking-docs/docs-frontend/evidence/FE-FND-03-UI-REFRESH/2026-12-05-c1092cc/run-01.md]].


## UI staff — 10/12/2026

Thiết kế lại card/form/button/icon theo yêu cầu người dùng, chỉ trình bày. Hành vi nghiệp vụ và contract không đổi. Shared và screen design ghi phạm vi; [phiếu thực thi](../evidence/FE-STAFF-UI-REFINE/2026-12-10-8e7429e/run-01.md). Chờ review UI.


## FE-STAFF-RESPONSIBILITIES — 13/12/2026

Ưu tiên Nhật ký kiểm toán trong điều hướng Auditor. Hướng dẫn tra cứu/đọc và xuất theo quyền hiện có. Giữ kiểm tra canExportAudit và xử lý từ chối của server. [Phiếu và ảnh](../evidence/FE-STAFF-RESPONSIBILITIES/2026-12-13-31798035/run-01.md). Chờ người dùng review UI.

## Giao diện nhân viên bằng tiếng Việt · 13/12/2026

Tra cứu, chi tiết và xác nhận xuất cùng dùng nhãn tiếng Việt cho hành động, chủ thể, đối tượng và kết quả. Chi tiết giữ mã hành động gốc phục vụ đối chiếu. Truy vấn và tệp xuất giữ mã theo hợp đồng. [Phiếu kiểm tra](../evidence/FE-STAFF-VI/2026-12-13-31798035/run-01.md).
