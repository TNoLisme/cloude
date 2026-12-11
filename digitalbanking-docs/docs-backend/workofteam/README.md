# Backend Team Work

> **Hồ sơ lịch sử — không dùng làm trạng thái main hiện hành.** Giữ quyết định, kế hoạch, blocker và kết quả theo ngày/commit của lần gốc; các phần đã được code mới thay thế không còn là yêu cầu/chờ triển khai hiện tại. Từ12/12/2026 đọc [bản hiện hành](../../reconciliation/current-state.md) và [danh mục đối chiếu](../../reconciliation/document-register.md).

> **Dự án:** Digital Banking MVP
> **Phạm vi:** Công việc chung của Backend, không thuộc phạm vi module riêng
> **Trạng thái:** Work log và report index

## Mục đích

Ghi nhận task nền tảng, tích hợp, review và công việc khác của Backend team. Mỗi task có task report và verification report; module-specific work được ghi trong thư mục module tương ứng.

## Report index

| Task ID / Mã tài liệu | Công việc | Tài liệu chính | Verification report | Trạng thái |
|---|---|---|---|---|
| `BE-FND-01` | Dựng Backend base project theo `00. architecture & conventions.md` và `deployment/configuration.md` | [BE-FND-01-backend-base-project.md](BE-FND-01-backend-base-project.md) | [BE-FND-01-verification-report.md](BE-FND-01-verification-report.md) | Verified (Spring Data JPA, Security, Validation, MapStruct/Lombok, ArchUnit, Flyway V1, Compose & Testcontainers) |
| `BE-WORK-THINH-01` | Quy trình làm việc, phân rã gate kiểm chứng và thứ tự triển khai nhóm module `audit`, `notification`, `fraud` và phối hợp `admin` | [thinh-backend-workflow.md](thinh-backend-workflow.md) | Xem verification report trong từng thư mục module (`audit/`, `notification/`, `fraud/`, `admin/`) | Đã chuẩn hóa v1.1 (Component Verified trên cả 4 nhóm task) |
| `BE-INT-PLAN-01` | Timeline W6 và backlog ghép phụ thuộc giữa 11 module Backend | [integration modules/README.md](integration%20modules/README.md) | Tạo theo từng `BE-INT-*` khi bắt đầu thực thi | Đề xuất; chưa có bằng chứng tích hợp từ kế hoạch |

## Quy ước report

Mỗi task ghi trong `workofteam/` cần có:

1. Task ID, mục tiêu, phạm vi và nguồn tài liệu.
2. Các file đã tạo/sửa.
3. Quyết định và giá trị chưa chốt.
4. Lệnh đã chạy, expected result và actual result.
5. Verification report liên kết rõ với task report.
6. Evidence status: `Verified`, `Blocked`, hoặc `Not verified`.
7. Lỗi, hạn chế, handoff và next step.

Không ghi `Pass`/`Verified` khi chưa chạy đúng kiểm tra. Không ghi secret hoặc PII vào report. Module owner ghi module implementation trong `modules/<module>/`; task nhóm ghi tại đây.
