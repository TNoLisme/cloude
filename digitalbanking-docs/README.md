# Digital Banking — tài liệu bản chốt

> Bản hiện hành theo main `bea52f66` · 12/12/2026 · [hồ sơ đồng bộ](reconciliation/README.md).

Tài liệu ngoài frontend đã được đồng bộ với source main `bea52f66` theo ủy quyền người điều hành ngày12/12/2026. Bản hiện hành mô tả code đã có; hồ sơ task/test/decision theo ngày vẫn là lịch sử, không phải status hiện tại. Không giả nghiệm thu BA/Security/Cloud từ quyền sửa tài liệu.

## Điểm vào

- [Hiện trạng và giới hạn](reconciliation/current-state.md).
- [BRD](docs-common/02.%20BRD.md), [SRS](docs-common/03.%20SRS.md): giữ42BR/34BRL,53FR/32NFR/34AC; NFR là mục tiêu, không số đo mặc định đạt.
- [Database](docs-common/04.%20Database%20design%20%26%20analysis.md): canonical V1–V39,37tables/5views; [data dictionary đầy đủ](reconciliation/database-inventory.md).
- [API](docs-common/07.%20API%20contracts.md): OpenAPI3.1.0/contract1.5.0,53operations/48codes; [inventory](reconciliation/api-inventory.md).
- [Kiến trúc](docs-common/06.%20System%20architecture.md), [module contracts](docs-common/design/05.%20Modules%20contract.md), [backend](docs-backend/README.md).
- [Bảo mật](docs-common/design/04.%20security.md), [audit](docs-common/design/01.%20audit-traceability.md), [concurrency/recovery](docs-common/design/02.%20consistency-concurrency.md), [fraud](docs-common/design/03.%20fraud-detection-rules.md), [advisory](docs-common/design/06.%20transfer-advisory.md).
- [Cấu hình](docs-backend/deployment/configuration.md), [runbook](docs-common/12.%20Cloud%20Deployment%20%26%20Runbook.md), [test plan](docs-common/09.%20Test%20plan.md).

## Quy tắc đọc

Source frozen main là căn cứ lượt đối chiếu as-built này. YAML canonical và Java/DDL phải được đọc cùng nhau: advertised success schema không bật legacy passcode hoặc optional route. Khi có khác biệt chưa chứng minh được ở môi trường triển khai, ghi giới hạn/evidence thay vì tự đoán cloud config hay phê duyệt.

Các tài liệu kế hoạch tuần/nhân sự, BE task, workofteam, integration-e2e-audit và DECISIONS có ngày/commit giữ hồ sơ quá trình. Bảng trạng thái trong đó không lấn át current-state/source. Evidence/raw/ảnh/hash cũ giữ nguyên để không làm giả lần kiểm. [Danh mục từng tài liệu](reconciliation/document-register.md) phân loại hiện hành/lịch sử/tham khảo/FE ngoài scope; [phiếu thực hiện](reconciliation/evidence/run-01.md) ghi kiểm tra mới.

docs-frontend và tài liệu dành riêng cho FE/mock v2 nằm ngoài lượt này, tiếp tục theo quy trình FE riêng. Không ghi nghiệm thu frontend hoặc chạy lại browser FE từ việc sửa tài liệu backend.
