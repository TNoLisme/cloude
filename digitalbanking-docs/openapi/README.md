# OpenAPI — contract hiện hành

> Bản hiện hành theo main `9c52b055` · 12/12/2026 · [hồ sơ đồng bộ](../reconciliation/README.md).

Canonical [digital-banking-v1.yaml](digital-banking-v1.yaml): OpenAPI3.1.0, info.version1.9.0,53operations,48ErrorCode, base/api/v1. Không mô tả30/31/32 operations hoặcv1.1.0 như baseline hiện tại. Không tăng version chỉ vì sửa prose.

Backend processResources copy YAML vào JAR. Profile local công bố `/v3/api-docs` (JSON) và `.yaml` từ bản canonical; `/v3/runtime-api-docs` là generated mapping đối chiếu, Swagger đọc canonical. Demo tắt tài liệu mặc định. Server demo.local trong YAML là URL minh họa, không địa chỉ cloud được repo xác nhận đang chạy.

[API semantic](../docs-common/07.%20API%20contracts.md) ghi session/CSRF/permissions/idempotency/step-up/error và giới hạn. [Inventory](../reconciliation/api-inventory.md) có mọi operation/request/response/status. Success schema advertised không chứng minh positive flow legacy passcode; WebAuthn alias/native PIN dùng assertion, không PIN server. Enrollment/activation/backfill/status/retention/national-ID đã có trong source, không chỉ8admin operations cũ.

Advisory endpoint tùy chọn, purpose binding, two-phaseRule+SystemOne, trace/read V38–V39; customer response không score, staff detail có score kỹ thuật khi classifier SUCCESS. Không thay quyết định tiền hoặc phê duyệt privacy.

v2 YAML và07a là **FE/mock draft**, chưa có backend/api/v2; không sửa trong lượt này. Chúng không phải contract runtime supersedingv1. Generated frontend types và FE checks thuộc phạm vi riêng khi thay contract; lượt này không đổi YAML/types.

Kiểm backend bằng IdentityOpenApiContractTest/AdminOpenApiContractTest/TransferApiContractTest/ErrorContractTest; kết quả mới tại [run-01](../reconciliation/evidence/run-02.md). Không copy PASS18/11 hoặc blocker owner cũ thành kết quả hiện hành.
