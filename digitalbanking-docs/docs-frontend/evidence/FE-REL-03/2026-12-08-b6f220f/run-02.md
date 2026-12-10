# Phiếu chạy task FE-REL-03 / run-02

## 1. Định danh và đầu vào

| Trường | Giá trị |
|---|---|
| Ngày / người thực hiện | 2026-12-08 / Codex |
| Task cha / con | FE-REL-03 — chuẩn bị dữ liệu demo cho các màn Admin; không đóng task |
| FE SHA / working tree | Baseline `b6f220f2`; working tree vốn có sửa `DECISIONS.md`, `management/03-work-tracker.md`, evidence untracked; không ghi đè/xóa các thay đổi này |
| BE SHA / môi trường | EC2 `i-0e9c67fd8effbd988` running; RDS `digitalbanking-demo-postgres` available; image/source SHA chưa xác minh trong lần chạy này |
| Contract | OpenAPI v1.4.0; không khai báo path advisory. Previous run records image literal `/api/v1/admin/advisory-assessments`, but authenticated handler/contract remains unverified |
| Mức chứng minh | Đọc source/docs và AWS resource metadata; chưa đọc RDS records, chưa gọi API nghiệp vụ |
| Nguồn đã đọc | FE tracker §2.1/FE-REL-03 và GAP-01/03/07/11/12; demo handover §§1–4; task lifecycle; evidence guide; audit traceability design; fraud detection rules §§3–7; V2/V5/V8/V21/V27 migrations; `LocalQaSeed`; OpenAPI v1 |
| Phạm vi được phép | Kiểm kê read-only, xây kế hoạch; không thay đổi RDS hoặc gọi mutation API trước khi người dùng duyệt kế hoạch |

## 2. Kiểm tra sẵn sàng

| Phụ thuộc / GAP / câu hỏi | Căn cứ và ảnh hưởng | Quyết định người dùng, ngày và nguồn | Có được tiếp tục? |
|---|---|---|---|
| Nhánh | `audit-E2E...origin/audit-E2E`, ahead/behind `0/0`; working tree có thay đổi sẵn trước task | Người dùng yêu cầu chỉ đọc/đối chiếu nếu nhánh lệch | Có; không fetch/checkout/merge |
| Seed runtime phù hợp | `LocalQaSeed` chỉ chạy profile chính xác `local`, cần `APP_QA_SEED=true`, password >=16 ký tự và DB rỗng hoặc đúng trọn bộ fixture; QA seed gồm cả staff, account, limit. `compose.qa.yaml` bật seed cho test profile. Không phù hợp DB demo đang có dữ liệu. Flyway seed V2 (role/permissions), V21/V27 (fraud rules), không phải khách hàng; V28 provision limit mặc định. Không tìm thấy seed demo incremental chạy trên profile `demo`. | Chưa có quyết định cho phép seed trực tiếp; chờ duyệt kế hoạch | Chỉ tiếp tục đọc |
| Bảo toàn `demo_admin` và danh sách hiện hữu | Chưa truy vấn RDS do chưa nạp được skill vận hành RDS cần thiết; chưa có username/role/count nào được đọc. Vì vậy chưa thể tránh collision hoặc khẳng định trạng thái `demo_admin`. | Chưa có | Chưa thể chọn username/tạo danh sách credential cuối |
| Customer provisioning / GAP-01 | Tracker ghi không có customer-create contract; các migrations/entity chỉ định rõ bảng và ràng buộc, account do module account sở hữu. Local QA seed không thể tái sử dụng trong môi trường demo. Ghi DB trực tiếp cần logic mã hóa PII (AES-GCM), HMAC account lookup, Argon2 password, role assignment, limit config, và invariant account/ledger. | Chưa có chốt ngoại lệ API/direct insert cho demo | Chưa được ghi dữ liệu |
| Fraud / approval | Rule mặc định mới `LARGE_VALUE >= 50,000,000 VND`, trong khi customer limit mặc định 20M/transfer và 50M/daily; chỉ giao dịch hợp lệ qua T2 mới tạo flag, kèm audit C2. `HIGH_FREQUENCY` kích hoạt từ intent thứ 6 trong 600s. Approval cần maker/checker riêng; không được suy diễn trạng thái hoặc insert approval trực tiếp. | Chưa có | Lập kịch bản sau khi xác nhận role/quyền/runtime |
| Advisory Rule + SystemOne | Code/runtime class path advisory từng thấy trong image, nhưng local repo/OpenAPI không có route/schema/auth hợp đồng; chưa tìm được bằng chứng về adapter `SystemOne` hoặc dữ liệu Rule hợp lệ cho assessment. Không được tạo payload/row suy đoán. | Chưa có | Bị chặn phần này tới khi contract/runtime được kiểm chứng |
| AWS database operation skill | `aws-database` định tuyến RDS PostgreSQL sang service skill `rds-oss`; skill này không khả dụng local và không có AWS MCP server. Chưa cài đặt skill và chưa thực hiện kết nối/query DB. | Cần người dùng cho phép cài/nạp skill trước thao tác đọc RDS | Chưa |

## 3. Thay đổi và kịch bản

Không thay code, cấu hình AWS hoặc dữ liệu. Kiểm tra AWS read-only xác nhận EC2 đang `running`, instance profile `digitalbanking-demo-ec2`; RDS `digitalbanking-demo-postgres` đang `available`, PostgreSQL, `us-east-1`. Không đọc/ghi secret hay connection string.

Tìm thấy:
- `LocalQaSeed` (profile local, opt-in, non-empty DB bị từ chối), không thể dùng cho DB demo hiện tại.
- Flyway V2 seed danh mục role/permission; V21/V27 tạo/đổi phiên bản fraud rule; không tạo khách hàng demo.
- Script `qa-api-smoke.py`, `qa-m5-contract.mjs`, `qa-m6-audit-export.mjs` là QA smoke/contract scripts; chưa có căn cứ chúng chạy an toàn trên demo EC2/RDS.
- Advisory API không nằm trong OpenAPI local; prior run-01 xác nhận chỉ unauthenticated 401, chưa xác nhận handler/authenticated operation.

Kịch bản API đề xuất chưa được bật/chạy: hai customer account nội bộ, chuyển tiền thông thường dưới ngưỡng Step-up; chuỗi 6 giao dịch nhỏ từ cùng sender trong 10 phút để sinh HIGH_FREQUENCY flag và audit; thêm một limit/role approval chỉ nếu maker/checker runtime và API create được xác minh. Không đề xuất Large Value khi chưa chứng minh ngưỡng/runtime và hạn mức thực tế. Advisory/SystemOne chưa thể lập kịch bản hợp lệ.

## 4. Đối chiếu hoàn thành

| Đầu ra / AC / FET | Expected | Actual | Pass/Fail/Blocked/Chưa chạy | Evidence / command / timestamp |
|---|---|---|---|---|
| Branch sync | Local branch bằng remote | `audit-E2E`, ahead/behind `0/0` | Pass | `git status --short --branch`; `git rev-list --left-right --count audit-E2E...origin/audit-E2E` |
| Seed inventory | Phân biệt seed phù hợp demo | QA seed chỉ local/fresh DB; Flyway seeds chỉ RBAC/rules; không tìm thấy demo customer seed | Pass — repo review | Grep/glob `digitalbanking-backend/src/main/resources/db`, `scripts`, `src/main` |
| RDS current counts/user roles | SELECT COUNT(*) và username/roles; bảo vệ `demo_admin` | Không chạy; service skill `rds-oss` unavailable | Blocked | AWS CLI identity/resource metadata đã đọc; không đọc DB credentials |
| Demo account/scenario proposal | Danh sách không va chạm và kế hoạch bám schema/runtime | Chưa thể hoàn thiện khi chưa biết usernames/roles hiện hữu; advisory contract/SystemOne chưa rõ | Blocked | V2/V5/V8/V21/V27, LocalQaSeed, OpenAPI v1, tracker GAP-01/07 |
| RDS/API mutation | Chỉ sau user approval | Không có mutation nào | Chưa chạy — chờ duyệt | User yêu cầu duyệt kế hoạch trước khi ghi |

## 5. Tài liệu và review

| Hạng mục | Kết quả / liên kết |
|---|---|
| Feature / standards / design / local guide | Demo handover, fraud design, audit design, OpenAPI v1 đã đối chiếu; chưa cập nhật contract hoặc quyết định nghiệp vụ vì còn thiếu owner/runtime evidence |
| Tracker / GAP | FE-REL-03 tiếp tục mở; các GAP-01/07/11 không tự đóng |
| Review UI của người dùng | Chưa duyệt dữ liệu/kịch bản |
| Review tích hợp / PR | Chưa có; chưa gọi API |
| Readiness / xác nhận merge | Không áp dụng; không merge/push |

## 6. Kết quả lần chạy

Kiểm kê repo và metadata cloud đã xong; không ghi RDS. Chưa thể trình một danh sách credential/account an toàn vì chưa biết username/role hiện hữu và chưa chứng minh provisioning flow/API. `demo_admin` chưa bị đụng đến; trạng thái của nó chưa được đọc/xác nhận. Advisory/SystemOne bị chặn do contract/adapter chưa xác định. Bước kế tiếp: người dùng cho phép nạp service skill RDS PostgreSQL; chạy đúng SELECT count và danh sách username/role, sau đó hoàn thiện plan accounts/passwords/scenarios và trình duyệt. Chỉ sau phê duyệt tách biệt mới thực hiện insert/API mutations.