# Digital Banking MVP

## 1. Tổng quan & công nghệ sử dụng

Ứng dụng Digital Banking là một modular monolith phục vụ xác thực, hồ sơ và tài khoản khách hàng, chuyển khoản nội bộ, sổ cái, hạn mức, kiểm toán và thao tác quản trị. Backend Spring Boot cung cấp REST API; frontend là React SPA. PostgreSQL trong schema `banking` lưu trạng thái người dùng, tài khoản, giao dịch, ledger, approval và audit. Hạ tầng local/demo dùng Docker Compose; workflow CD hiện có build và publish frontend tới S3/CloudFront, backend tới ECR và có nhánh triển khai EC2 qua SSH khi được cấu hình. Đây là phạm vi MVP/demo, không phải kết nối CBS hay thanh toán liên ngân hàng.

| Lớp | Stack hiện có trong cấu hình mã nguồn |
|---|---|
| Backend | Java 21; Spring Boot 4.1.3; Spring MVC; Spring Data JPA/Hibernate; Spring Security; Jakarta Validation; Gradle Kotlin DSL 8.14.3; MapStruct 1.6.3; Lombok 1.18.36 |
| Dữ liệu / API | PostgreSQL 16; Flyway; OpenAPI 3.1; springdoc-openapi 3.1.1; tiền VND `NUMERIC(19,2)` trong schema; Jackson 2 cho HTTP serialization theo cấu hình backend |
| Bảo mật | Spring Security; session opaque server-side; Argon2id; AES-256-GCM cho PII; HMAC-SHA-256 blind index; WebAuthn Yubico 2.10.1; CSRF; RBAC và quyền sở hữu tài nguyên |
| Frontend | TypeScript 5.8.3; React 19.1; Vite 7.3.8; React Router DOM 7.18.5; TanStack Query 5.80.7; Ant Design 5.26.7; React Hook Form 7.92; Zod 4.6; Zustand 5.0; pnpm 10.34.9; Node 22.14.0 |
| Kiểm thử / chất lượng | Backend: JUnit 5, Spring Test, Testcontainers PostgreSQL, ArchUnit, Awaitility, WireMock, JaCoCo. Frontend: Vitest 4.1, React Testing Library, MSW, ESLint, Prettier, TypeScript. Kiểm thử tải được mô tả trong TEST-09; `stress-test/` hiện có script tổng hợp kết quả/biểu đồ, không chứa k6 scenario script. |
| Đóng gói / vận hành | Docker multi-stage image dùng Eclipse Temurin JDK/JRE 21 Alpine; Docker Compose; GitHub Actions. CD dùng AWS credentials action, ECR cho image backend, S3 + CloudFront cho frontend, tùy chọn deploy backend lên EC2. |

Nguồn version: `digitalbanking-backend/gradle/libs.versions.toml`, `digitalbanking-backend/build.gradle.kts`, `digitalbanking-frontend/package.json`, `.node-version`, Dockerfile và workflows. CI chạy backend `./gradlew clean check` và build image; frontend chạy `pnpm check`. Workflow CD hiện không triển khai PostgreSQL, migration release hay Nginx; kiểm soát cấu hình/hạ tầng nằm ngoài workflow này.

## 2. Kiến trúc hệ thống

Backend là modular monolith, tổ chức theo module nghiệp vụ và phân lớp `api`, `adapter/in`, `application`, `domain`, `adapter/out`. Controller là inbound adapter; use case/transaction boundary ở application; model/quy tắc ở domain; persistence và gateway ở outbound adapter. `common` cung cấp cấu hình, security, request context, crypto và error handling. Transfer HTTP hiện ở `transfercandidate/web`; đây là candidate boundary được đăng ký tường minh, không suy ra toàn bộ transfer runtime đã bật chỉ từ sự hiện diện của controller.

### 2.1. Transfer Risk Assessment / Advisory AI

Advisory là cảnh báo rủi ro bất thường trước khi khách hàng xác nhận chuyển khoản. Đây là **advisory-only**: không tự chặn transfer, không quyết định thanh toán và không ghi ledger. `POST /api/v1/transfer-risk-assessment` là endpoint riêng; `POST /api/v1/transfers` không đọc kết quả advisory. Người dùng vẫn có thể xác nhận khi đánh giá đang chạy hoặc không khả dụng. Cảnh báo không phải kết luận gian lận hay xác suất đã hiệu chuẩn.

Frontend đặt `PreTransferAdvisoryPanel` trong màn hình review phía trên nút xác nhận. Với bản nháp hợp lệ, FE gửi tuần tự hai request advisory: lượt đầu chỉ chạy rule (`includeClassifier=false`) để hiện kết quả sớm; lượt sau yêu cầu kết hợp classifier (`includeClassifier=true`). FE hủy và bỏ kết quả cũ khi bản nháp/phiên đổi, hoặc hết 2.500 ms; lỗi/quá hạn chỉ hiện trạng thái chưa đánh giá được, không khóa form hay nút xác nhận.

Backend xác thực quyền/ownership, lấy aggregate lịch sử và áp rule đã version hóa trong PostgreSQL. Khi classifier được bật và có đủ lịch sử/ngân sách, backend gửi các feature đã giảm thiểu cùng kết quả rule đến SystemOne qua HTTP; provider chỉ trả score, backend quyết định WARNING theo OR: rule cảnh báo **hoặc** score vượt ngưỡng versioned trong `banking.advisory_config`. Không gửi tên, số tài khoản, ID khách hàng/tài khoản, OTP, token, mô tả tự do hay raw history tới SystemOne. Dữ liệu/trace được lưu tách khỏi luồng ghi tiền; trace staff là read-only.

```mermaid
sequenceDiagram
    actor U as Khách hàng
    participant F as Frontend review
    participant B as Backend advisory API
    participant R as Rule + PostgreSQL aggregates
    participant S as SystemOne classifier
    U->>F: Mở review bản nháp
    F->>B: POST risk-assessment, includeClassifier=false
    B->>R: Kiểm quyền/ownership, tính rule
    R-->>B: Rule status + reasons
    B-->>F: Kết quả rule-only
    F->>B: POST risk-assessment, includeClassifier=true
    B->>R: Đọc feature và rule cho lượt này
    B->>S: Feature tối thiểu + rule context, trong budget
    S-->>B: Score hoặc lỗi/timeout
    B-->>F: Rule OR classifier - warning / trạng thái
    U->>F: Xác nhận độc lập với advisory
    F->>B: POST /transfers theo flow hiện hành
    Note over F,B: Transfer không đọc kết quả advisory
```

| Cấu hình backend (không chứa giá trị bí mật) | Vai trò / mặc định trong source |
|---|---|
| `APP_TRANSFER_ADVISORY_ENABLED` | Bật endpoint advisory; mặc định `false` |
| `APP_TRANSFER_ADVISORY_BUDGET_MILLIS` | Budget tổng backend; mặc định `2000` ms |
| `APP_TRANSFER_ADVISORY_SYSTEM_ONE_ENABLED` | Bật classifier ngoài; mặc định `false`, chỉ dùng khi advisory bật |
| `APP_TRANSFER_ADVISORY_SYSTEM_ONE_BASE_URL`, `APP_TRANSFER_ADVISORY_SYSTEM_ONE_API_KEY`, `APP_TRANSFER_ADVISORY_SYSTEM_ONE_MODEL` | Endpoint, credential và model; bật SystemOne mà thiếu cấu hình bắt buộc thì ứng dụng fail-fast |
| `APP_TRANSFER_ADVISORY_SYSTEM_ONE_FALLBACK_MODELS` | Danh sách model fallback theo thứ tự khi model trước không trả score hợp lệ |
| `APP_TRANSFER_ADVISORY_SYSTEM_ONE_TIMEOUT_SECONDS` | Timeout cấu hình cho SystemOne; mặc định `2` giây và bị giới hạn thêm bởi budget còn lại |
| `APP_TRANSFER_RATE_LIMIT_PER_CUSTOMER_PER_MINUTE` | Giới hạn request advisory theo customer dùng bucket riêng, giá trị mặc định `30`/phút; bucket có cùng kho trạng thái limiter |

SystemOne có timeout theo budget, fallback model trong cùng budget, giới hạn response 8 KiB và không theo redirect. Lỗi/quá hạn/response không hợp lệ không thành score 0: tín hiệu classifier bị bỏ qua, rule vẫn quyết định `WARNING`/`NO_WARNING`; thiếu policy/dữ liệu/công suất có thể trả `UNAVAILABLE`. Backend có semaphore 2 request/instance; FE timeout là 2.500 ms. Không có số đo p95/p99 tải thực tế được dùng ở đây. Ngưỡng classifier và policy rule được version trong DB, không phải biến môi trường. Chức năng mặc định tắt; việc bật với dữ liệu thật còn phụ thuộc review Privacy/Security và cổng nghiệm thu.

### 2.2. AWS Cloud — pipeline và trạng thái triển khai

Workflow [CD](.github/workflows/cd.yml) build frontend với mock tắt, đồng bộ `dist/` lên S3 và invalidates CloudFront. Backend được build thành Docker image và đẩy lên ECR với tag commit cùng `latest`; workflow triển khai tiếp đến EC2 qua SSH **chỉ khi cấu hình khóa SSH**, không thì chỉ build/push. Evidence hiện ghi backend image đã được cập nhật thủ công qua SSM Run Command trên EC2 và health `/actuator/health` trả 200; workflow CD trước đó ghi bước EC2 SSH bị skip. Đây không phải bằng chứng rằng mọi phần của cloud target đã sẵn sàng hoặc nghiệm thu.

```mermaid
flowchart LR
    G[GitHub Actions CD] -->|build dist, mock=false| S3[(S3 frontend bucket)]
    U[Browser] -->|static site| CF[CloudFront]
    CF --> S3
    G -->|build/push image| ECR[Amazon ECR]
    ECR -->|conditional workflow SSH| EC2[EC2 Docker backend]
    SSM[Systems Manager] -->|manual deploy in cloud evidence| EC2
    EC2 -.->|RDS PostgreSQL 16 là target Proposed, chưa xác minh runtime| RDS[(Amazon RDS private)]
    DNS[Cloud docs: Cloudflare DNS] -.->|đề xuất TLS/reverse proxy| NG[Nginx + Let's Encrypt trên EC2]
    NG -.->|định tuyến API theo target docs| EC2
```

Sơ đồ phân biệt phần được xác nhận bởi workflow/evidence với thành phần chỉ nằm trong target/runbook **Proposed**. AWS docs đề xuất Cloudflare DNS → Nginx/Let's Encrypt trên EC2, Nginx phục vụ SPA và proxy `/api/v1`, Backend container truy cập RDS PostgreSQL 16 private; nhưng RDS, DNS, Nginx/TLS, đường API từ CloudFront/S3 và các gate mạng/backup chưa được chứng minh là cấu hình runtime hiện hành. Workflow CD không provision RDS/Nginx, không cấu hình reverse proxy/SSL và không chạy migration/release smoke. Không gộp target này với kiến trúc local.

OTP/SMS trong backend đi qua HTTP adapter tùy chọn `APP_NOTIFICATION_SMS_ENDPOINT`; code không chứa AWS SNS client. Cloud smoke ngày 08/12/2026 ghi nhận container `sns-bridge` và worker `/tmp/otp-to-ntfy.py` đang chạy ngoài repository, không ghi nhận cấu hình kết nối hoặc chứng minh đường đi end-to-end giữa backend và bridge. Không xem bridge là thành phần do repo/CD dựng.

### 2.3. Môi trường phát triển local

Local frontend chạy Vite riêng, ngoài Docker Compose backend/PostgreSQL. `pnpm dev:api` dùng dev proxy tới API cấu hình; `pnpm dev:mock` bật MSW rõ ràng để test/demo và không gọi backend cho API đã mock. Compose backend publish API/PostgreSQL trên loopback; Nginx, CloudFront và RDS không thuộc Compose local.

```mermaid
flowchart LR
    B[Browser] --> V[Vite React dev server]
    V -->|pnpm dev:api, proxy API| API[Backend Docker Compose :18080]
    API --> DB[(PostgreSQL Docker Compose :15432)]
    B -.->|pnpm dev:mock, MSW intercept| M[Mock handlers]
```

Với giao dịch tiền, luồng thiết kế tách step-up, tạo ý định/transfer và xử lý tiền trong transaction. Khi transfer runtime được đăng ký: request được xác thực/kiểm tra quyền và đầu vào; challenge step-up có thể trả `428`; lệnh hợp lệ qua idempotency; xử lý tiền phối hợp khóa tài khoản, kiểm tra số dư/hạn mức, ghi debit/credit ledger, audit và trạng thái. PostgreSQL là system of record. Notification/OTP đi qua port/adapter; schema có bảng notification/outbox. Các route `partial`/`blocked` hoặc controller chưa được kích hoạt phải được đánh giá theo trạng thái runtime trong OpenAPI/backend docs, không suy từ contract sang production readiness.

Sơ đồ schema rút gọn dựa trên migration Flyway hiện tại, không phải kiến trúc triển khai; quan hệ thể hiện qua FK. `audit_log.entity_id` là mã thực thể dạng chuỗi, không phải FK trực tiếp tới transfer.

## 3. Thiết kế cơ sở dữ liệu & đặc tả API

### 3.1. Các thực thể cốt lõi

Sơ đồ rút gọn dựa trên migration Flyway hiện tại. Quan hệ thể hiện qua FK; `audit_log.entity_id` là mã thực thể dạng chuỗi, không phải FK trực tiếp tới transfer.

```mermaid
erDiagram
    APP_USER ||--o| CUSTOMER : maps_to
    CUSTOMER ||--o{ ACCOUNT : owns
    CUSTOMER ||--o{ TRANSFER : initiates
    APP_USER ||--o{ TRANSFER : initiated_by
    ACCOUNT ||--o{ TRANSFER : source
    ACCOUNT ||--o{ TRANSFER : destination
    TRANSFER ||--o{ LEDGER_ENTRY : posts
    ACCOUNT ||--o{ LEDGER_ENTRY : records
    TRANSFER o|--o| AUTH_CHALLENGE : step_up
    APP_USER ||--o{ AUTH_CHALLENGE : owns
    APP_USER ||--o{ APPROVAL_REQUEST : maker
    APP_USER o|--o{ APPROVAL_REQUEST : checker
    APP_USER o|--o{ AUDIT_LOG : actor

    APP_USER {
        bigint user_id PK
        varchar username
        varchar status
    }
    CUSTOMER {
        bigint customer_id PK
        bigint user_id FK
        bytea full_name_enc
        bytea phone_enc
        bytea email_enc
    }
    ACCOUNT {
        bigint account_id PK
        bigint customer_id FK
        bytea account_no_enc
        char account_no_hash
        numeric available_balance
        numeric ledger_balance
        varchar status
    }
    TRANSFER {
        bigint transfer_id PK
        bigint customer_id FK
        bigint source_account_id FK
        bigint destination_account_id FK
        numeric amount
        varchar status
        varchar reference_no
    }
    LEDGER_ENTRY {
        bigint entry_id PK
        bigint transfer_id FK
        bigint account_id FK
        varchar entry_type
        numeric amount
    }
    APPROVAL_REQUEST {
        bigint approval_id PK
        varchar request_type
        varchar target_type
        varchar status
        bigint maker_id FK
        bigint checker_id FK
    }
    AUDIT_LOG {
        bigint audit_id PK
        bigint actor_user_id FK
        varchar entity_type
        varchar entity_id
        char prev_hash
        char record_hash
    }
    AUTH_CHALLENGE {
        bigint challenge_id PK
        bigint user_id FK
        varchar purpose
        varchar method
        varchar status
        char request_hash
        varchar idempotency_key
    }
```

Nguồn schema chính: `V2__create_identity_and_rbac_tables.sql`, V5 customer, V6 approval, V8 account, V10 audit, V13 transfer/idempotency và V14 ledger trong `digitalbanking-backend/src/main/resources/db/migration/`. Có các migration tiếp theo đến V39; thay đổi schema áp dụng theo migration tiến về trước. Thư mục `db/transfer-candidate/` là nguồn candidate riêng, không đồng nhất với Flyway migration location đang chạy.

### 3.2. Danh mục API v1

Contract chuẩn là [`digital-banking-v1.yaml`](digitalbanking-docs/openapi/digital-banking-v1.yaml), version 1.5.0. Các API dưới đây dùng prefix `/api/v1`; mã thành công/lỗi là các trạng thái chính trong OpenAPI. Protected route dùng session cookie `DB_SESSION`; mutation qua cookie yêu cầu `X-CSRF-Token`. `X-Correlation-ID` được trả về; transfer và mutation có yêu cầu riêng về `Idempotency-Key`. Quyền cuối cùng do backend kiểm tra; tên quyền ghi theo contract và controller. Các route được đánh dấu partial/blocked không đồng nghĩa runtime đã hoàn chỉnh.

#### Xác thực

| Phương thức | Endpoint | Quyền hạn / Header bắt buộc | Mô tả & Mã trạng thái chính |
|---|---|---|---|
| POST | `/auth/login` | Public; `X-CSRF-Token` khi active cookie | Password login; OTP challenge `202`; lỗi `400/401/403/423/429/503`. Contract/runtime ghi MFA/dispatch dependency; session không được cấp ở nhánh `202`. |
| POST | `/auth/otp/verify` | Public proof challenge; `X-CSRF-Token` khi active cookie | Xác minh OTP login mới; `200`, `400/401/404/409/410/423/503`. |
| POST | `/auth/challenges/{challengeId}/resend` | Public challenge; `X-CSRF-Token` khi active cookie | Gửi lại challenge; API contract có `200`, lỗi `400/404/409/410/423/429/503`; runtime phụ thuộc SMS gateway. |
| GET | `/auth/session` | Session cookie hoặc bearer theo Security chain | Bootstrap/renew CSRF/session metadata; `200`, `401`. |
| POST | `/auth/logout` | Session + `X-CSRF-Token` với cookie | Thu hồi phiên; `204`, `401/403`. |
| POST | `/auth/step-up/verify` | Session + `X-CSRF-Token` với cookie | Xác minh challenge OTP cho thao tác nhạy cảm; `200`, `400/401/403/404/409/410/423/429/503`. |

#### Tài khoản

| Phương thức | Endpoint | Quyền hạn / Header bắt buộc | Mô tả & Mã trạng thái chính |
|---|---|---|---|
| GET | `/customers/me` | `ACCOUNT_READ_SELF` + session | Hồ sơ của chủ phiên, PII được che/mask; `200`, `401/403`. |
| GET | `/accounts` | `ACCOUNT_READ_SELF` + session | Danh sách tài khoản của customer trong phiên; `200`, `401/403`. |
| GET | `/accounts/{accountId}` | `ACCOUNT_READ_SELF` (owner) hoặc `ACCOUNT_READ` (staff) + session | Chi tiết tài khoản; `200`, `400/401/403/404`. |
| GET | `/admin/customers/{customerId}` | `CUSTOMER_READ` + role/scope staff theo policy | Tra cứu customer theo ID; `200`, `401/403/404`. |
| GET | `/admin/customers/{customerId}/accounts` | `ACCOUNT_READ` + role/scope staff | Danh sách tài khoản customer; `200`, `401/403/404`. |

#### Chuyển khoản & giao dịch

| Phương thức | Endpoint | Quyền hạn / Header bắt buộc | Mô tả & Mã trạng thái chính |
|---|---|---|---|
| POST | `/transfer-recipients/resolve` | `ROLE_CUSTOMER` + `TRANSFER_CREATE` + session/CSRF | Xác minh người nhận; `200`, `400/401/403/404/429/503`. |
| POST | `/transfers` | `ROLE_CUSTOMER` + `TRANSFER_CREATE`; `Idempotency-Key`, session/CSRF; `X-Step-Up-Challenge` khi cần | Tạo chuyển tiền hoặc replay; `201`, step-up `428`, xung đột/replay-in-progress `409`, validation/business `4xx`, `429/5xx`. Controller là candidate boundary cần explicit registration; xác nhận runtime trước khi dùng. |
| GET | `/transfers/{reference}` | Session; owner hoặc staff permission/scope | Tra cứu trạng thái transfer; `200`, `400/401/403/404`. |
| GET | `/transactions` | Session; customer self hoặc quyền `TRANSACTION_READ` | Lịch sử read-only có bộ lọc/phân trang; `200`, `400/401/403`. |
| GET | `/transactions/{reference}` | Session; ownership hoặc quyền staff | Chi tiết lịch sử; `200`, `400/401/403/404`. |
| POST | `/transfer-risk-assessment` | `ROLE_CUSTOMER` + `TRANSFER_CREATE` + session/CSRF | Cảnh báo advisory trước xác nhận, không quyết định/ghi sổ; `200`, lỗi xác thực, quota hoặc dịch vụ theo contract. Cờ backend mặc định tắt theo tài liệu triển khai. |

#### Quản trị & phê duyệt Maker-Checker

| Phương thức | Endpoint | Quyền hạn / Header bắt buộc | Mô tả & Mã trạng thái chính |
|---|---|---|---|
| GET | `/admin/approvals` | OPERATIONS/ADMIN + scope ứng dụng; session | Danh sách approval metadata, read-only; `200`, `400/401/403`. |
| GET | `/admin/approvals/{approvalId}` | OPERATIONS/ADMIN + scope; session | Chi tiết approval được mask; `200`, `400/401/404`. |
| POST | `/admin/limits` | LIMIT maker/manage; session/CSRF; `Idempotency-Key`; step-up | Tạo yêu cầu thay hạn mức; `201`, `428`, `409`, `422`, `429/503`. |
| POST | `/admin/limits/{id}/approve` | CHECKER + LIMIT maker/manage; session/CSRF; `Idempotency-Key`; step-up; maker khác checker | Duyệt/từ chối yêu cầu; `200`, `403/404/409/422/428/503`. |
| POST | `/admin/roles` | ADMIN + role-management policy; session/CSRF; `Idempotency-Key` | Tạo yêu cầu thay đổi role/privilege; `201`, `403/409/428` và lỗi contract khác. |
| POST | `/admin/roles/{id}/approve` | CHECKER + quyền tương ứng; session/CSRF; `Idempotency-Key`; step-up; maker ≠ checker | Checker xử lý thay đổi role; `200`, `403/404/409/428` và lỗi contract khác. |
| GET | `/audit` | `AUDIT_READ` + session | Tìm kiếm audit có phân trang; `200`, `400/401/403`. |
| GET | `/audit/export` | `AUDIT_EXPORT` + session | Xuất audit theo contract; `200`, `400/401/403/413/429`. |

`digital-banking-v1.yaml` là nguồn API có versioned status/error, còn source controllers là bằng chứng triển khai cho các route tương ứng. Các bảng trên là danh mục rút gọn, không thay thế OpenAPI hoặc ma trận quyền hoàn chỉnh; một số operation chỉ ở contract, partial, hoặc phụ thuộc cấu hình/provider.

## 4. Cơ chế bảo mật & toàn vẹn dữ liệu

- **Xác thực/phân quyền:** Spring Security với session server-side opaque; `DB_SESSION` được lưu dưới dạng hash trong PostgreSQL theo thiết kế. Có `ROLE_*`, permission và privilege `CHECKER`; service kiểm tra ownership/scope, không tin `userId`/`customerId` từ client. Cookie mutation dùng CSRF session-bound `X-CSRF-Token`. Cần kiểm tra trạng thái contract/runtime theo endpoint trước khi kết luận toàn bộ luồng auth đã hoàn thiện.
- **Mật khẩu, OTP, step-up:** backend dùng Argon2id cho password; OTP được hash, có trạng thái/attempt/expiry và giới hạn thử. `TRANSFER_STEP_UP` ràng buộc `request_hash` với `idempotency_key`; challenge xác thực đúng actor/purpose trước thao tác nhạy cảm. API có thể trả `428 STEP_UP_REQUIRED` trước khi tạo transfer; xác minh OTP không tự thực thi transfer.
- **Idempotency:** transfer dùng header `Idempotency-Key`, request hash và `banking.idempotency_record`; khóa duy nhất cùng ràng buộc DB hỗ trợ replay/xử lý đồng thời. Cùng key nhưng payload khác trả conflict; request đang xử lý có thể trả `409`. Phân loại theo `Problem.code`; không xem tất cả `409` là cùng lỗi.
- **Đồng thời / ledger:** các adapter account dùng khóa dòng PostgreSQL (`FOR UPDATE`) theo thứ tự account ID; transaction kiểm tra lại số dư/hạn mức và ghi debit/credit. `ledger_entry` có unique `(transfer_id, entry_seq)`, constraint không âm và trigger append-only. Trạng thái terminal transfer được bảo vệ bất biến. Các điều kiện này cần kiểm chứng trên PostgreSQL, không chỉ qua mock.
- **PII:** trường tên/liên hệ và account number được lưu dạng AES-256-GCM ciphertext trong các bảng tương ứng; account number có HMAC-SHA-256 blind index để đối chiếu; API/log mask PII. Key được cấu hình ngoài source qua environment/secret store; README chỉ liệt kê tên biến, không chứa giá trị.
- **Audit:** `audit_log` append-only, database trigger chặn sửa/xóa/truncate; `record_hash` được tính theo payload canonical JCS ghép `prev_hash` rồi SHA-256. Ghi audit trong boundary nghiệp vụ tùy loại sự kiện; xem source/test để xác định fail-closed từng use case. Audit data có FK actor user nhưng `entity_id` là mã tham chiếu tổng quát.

## 5. Kiểm thử tải (Stress Test)

### 5.1. Mục tiêu và profile

Thực hiện chỉ trong môi trường local/demo cô lập, dùng dữ liệu tổng hợp, không dùng production. Mục tiêu D5 trong `digitalbanking-docs/docs-common/09. Test plan.md`: duy trì 20 RPS trong 10 phút; transfer p95 ≤ 2 giây, p99 ≤ 5 giây, tỷ lệ lỗi ngoài dự kiến < 1%. Tập khách hàng tổng hợp đủ lớn để không vượt rate limit theo customer. Hai nhóm cần tách profile và kết quả:

1. **Luồng đọc (GET):** tăng tải theo bậc từ mức thấp tới mục tiêu; chọn API accounts/history/transfer read-only phù hợp quyền và dữ liệu. Ghi request rate, p95/p99, 2xx, 4xx/5xx, CPU/RAM, DB connections/waiting/latency. Mỗi stage có thời lượng/đồng thời được ghi theo run, không coi profile dự kiến là kết quả đã chạy.
2. **Luồng ghi / tranh chấp (POST):** trên fixture cô lập, tăng tải theo bậc riêng; phân loại chuyển tiền cùng nguồn, chuyển ngược chiều A↔B, cùng key/cùng payload, cùng key/khác payload, checker là maker và quyết định lặp. Phân biệt `2xx`, `409` theo Problem code, `428` step-up, rate limit và `5xx`. Sau mỗi lượt đối chiếu số dư, trạng thái transfer, debit/credit ledger, idempotency và audit trực tiếp trên PostgreSQL.

Không chạy tải ghi vào môi trường dùng chung. `409 Conflict` có thể là kết quả nghiệp vụ mong đợi trong tranh chấp/idempotency; `5xx` ngoài dự kiến là lỗi cần điều tra. HTTP success/metric không chứng minh số dư hoặc ledger đúng.

### 5.2. Tổng hợp k6 và tài nguyên

`stress-test/plot_stress.py` nhận k6 summary JSON hoặc JSON/JSONL stream và log tài nguyên CSV/JSONL. Tạo artifact từ kết quả đã thu thập, sau đó chạy từ thư mục repo:

```bash
python stress-test/plot_stress.py \
  --results <k6-summary.json-or-jsonl> \
  --resources <resource-samples.csv-or-jsonl> \
  --out-dir stress-test/plots
```

Script xuất `summary.md`, `summary.csv` và các PNG tại thư mục output. Log tài nguyên có thể chứa timestamp, CPU %, RAM đã dùng/%, DB connections đang active/waiting, DB CPU và latency; tên alias cụ thể được xử lý trong script. Thiếu metric được ghi là thiếu, không chuyển thành 0. `stress-test/stress_report_draft.md` là bản nháp chưa có kết quả chạy; điền mã nguồn, môi trường, cấu hình, dữ liệu tổng hợp, profile, artifacts, đánh giá 409/5xx và kiểm chứng bất biến. K6 scenario/profile JSON hoặc script chưa có trong `stress-test/`; cần lấy từ nguồn test được duyệt, không giả định đã được repo cung cấp.

### 5.3. Tổng hợp chỉ tiêu và biểu đồ

| Chỉ tiêu | Tiêu chí tham chiếu | Kết quả thực đo |
|---|---:|---:|
| Tổng request / throughput | Profile đã chạy; D5 20 RPS × 10 phút nếu áp dụng | `[điền]` |
| 2xx | Phân theo endpoint và stage | `[điền]` |
| 409 | Phân loại code/context; không gộp các loại conflict | `[điền]` |
| 5xx | Không có lỗi không giải thích được | `[điền]` |
| Transfer p95 / p99 | ≤ 2 s / ≤ 5 s trong profile D5 | `[điền]` |
| CPU / RAM / DB | Giá trị đỉnh và thời điểm; active/waiting/latency | `[điền]` |
| Toàn vẹn số dư / ledger / audit | Không âm, không debit trùng, debit=credit, hash chain hợp lệ | `[điền]` |

Chèn biểu đồ sau khi tạo artifacts (không phải file đang có sẵn):

- `![Kết quả 2xx/4xx/5xx](stress-test/plots/success_failure.png)`
- `![Phân bố HTTP status](stress-test/plots/requests_by_status.png)`
- `![CPU](stress-test/plots/cpu.png)`
- `![RAM](stress-test/plots/ram.png)`
- `![Tài nguyên DB](stress-test/plots/db.png)`

## 6. Cấu trúc thư mục & hướng dẫn vận hành

### 6.1. Cây thư mục chính

```text
.
├── digitalbanking-backend/       # Spring Boot, domain modules, API, migrations, Dockerfile
├── digitalbanking-frontend/      # React SPA, feature modules, mocks, tests, pnpm lockfile
├── digitalbanking-docs/          # Tài liệu nghiệp vụ/kỹ thuật, OpenAPI v1/v2, hướng dẫn FE/BE
├── stress-test/                  # Script tổng hợp k6/resource và bản nháp báo cáo
├── .github/workflows/            # CI kiểm tra; CD build/publish/deploy có điều kiện
├── scripts/                      # Tiện ích repository
├── DECISIONS.md                  # Quyết định và trạng thái quyết định
└── README.md                     # Tổng quan repository
```

Backend theo module `identity`, `customer`, `account`, `transfer`, `ledger`, `limit`, `audit`, `fraud`, `notification`, `admin`, cùng `common`; bên trong module có API/adapter/application/domain. Frontend hiện có `src/app`, `src/features`, `src/shared`, `src/mocks`, `src/layouts`, `src/stores` và `src/test`.

### 6.2. Build và chạy local

**Backend:** cần Java 21 và Docker/Docker Compose. Cấu hình biến môi trường cục bộ bằng kênh an toàn; không commit tệp chứa secrets.

```bash
cd digitalbanking-backend
./gradlew clean check
./gradlew bootJar
# Chạy PostgreSQL và backend theo Compose trong thư mục này:
docker compose up --build -d
```

Compose local cung cấp PostgreSQL 16 và backend; health endpoint actuator được cấu hình trong Compose. Dừng môi trường với `docker compose down`. Tránh in environment/config hoặc log nhạy cảm khi kiểm tra vận hành.

**Frontend:** cần Node 22.14.0 và pnpm 10.34.9; mock chỉ bật ở dev/test theo cờ rõ ràng.

```bash
cd digitalbanking-frontend
pnpm install --frozen-lockfile
pnpm check
pnpm dev:mock
```

`pnpm check` lần lượt lint, typecheck, kiểm drift OpenAPI, format, tests và production build. `pnpm dev:api` dùng API proxy, không bật MSW; chỉ dùng với backend local/QA đã được cấu hình. Production workflow đặt mock tắt.

### 6.3. Nhóm biến môi trường

Chỉ dùng biến môi trường/secret manager theo môi trường. Bảng dưới chỉ nêu tên và vai trò, không chứa giá trị:

| Nhóm | Tên biến tiêu biểu | Vai trò |
|---|---|---|
| Backend runtime | `SPRING_PROFILES_ACTIVE`, `APP_ENVIRONMENT`, `APP_VERSION`, `APP_TIMEZONE` | Profile, định danh môi trường, version và timezone nghiệp vụ |
| Database / pool | `DB_HOST`, `DB_PORT`, `DB_NAME`, `DB_APP_USER`, `DB_APP_PASSWORD`, `DB_MIGRATION_USER`, `DB_MIGRATION_PASSWORD`, `DB_POOL_MAX_SIZE`, `DB_POOL_MIN_IDLE` | Kết nối PostgreSQL, tách role ứng dụng/migration và pool |
| Crypto / session | `APP_PII_AES_KEY_BASE64`, `APP_HMAC_KEY_BASE64`, `APP_PII_AES_KEY_ID`, `APP_COOKIE_SECURE`, `APP_CORS_ALLOWED_ORIGINS` | Key mã hóa/blind index, cookie, origin allowlist |
| Policy / giới hạn | Các biến `APP_*` liên quan lockout, rate limit, body limit, recipient, transfer, notification và FIDO | Điều chỉnh bảo vệ request và bật/tắt tích hợp theo môi trường |
| Frontend public config | `VITE_API_BASE_URL`, `VITE_ENABLE_MOCKS`, `API_PROXY_TARGET` | API path, bật mock dev/test, proxy dev; biến `VITE_*` được đóng gói client nên không đặt secrets |
| AWS CI/CD | `AWS_ACCESS_KEY_ID`, `AWS_SECRET_ACCESS_KEY`, `AWS_REGION`, `S3_BUCKET_NAME`, `CLOUDFRONT_DISTRIBUTION_ID`, `ECR_REPOSITORY`, `EC2_HOST`, `EC2_USER`, `EC2_SSH_PRIVATE_KEY`, `EC2_SSH_KNOWN_HOSTS`, `EC2_DEPLOY_PATH` | Credential qua GitHub Secrets; tên region/resource và deploy setting qua GitHub Variables/Secrets tùy workflow |

Các nhóm trên không thay thế configuration reference của từng môi trường. Dùng key/credential riêng cho local/test/demo, không dùng sample key/credential làm cấu hình triển khai.

## Nguồn tham chiếu

- [Backend README](digitalbanking-backend/README.md), [Gradle dependencies](digitalbanking-backend/build.gradle.kts), [Flyway migrations](digitalbanking-backend/src/main/resources/db/migration/)
- [Frontend README](digitalbanking-frontend/README.md), [package.json](digitalbanking-frontend/package.json)
- [OpenAPI v1](digitalbanking-docs/openapi/digital-banking-v1.yaml), [OpenAPI v2](digitalbanking-docs/openapi/digital-banking-v2.yaml)
- [Technical stack](digitalbanking-docs/docs-common/05.%20Technical%20stack.md), [System architecture](digitalbanking-docs/docs-common/06.%20System%20architecture.md), [Database design](digitalbanking-docs/docs-common/04.%20Database%20design%20%26%20analysis.md), [Test plan](digitalbanking-docs/docs-common/09.%20Test%20plan.md)
- [AI advisory design](digitalbanking-docs/docs-common/design/06.%20transfer-advisory.md), [BE AI verification](digitalbanking-docs/docs-backend/modules/fraud/BE-AI-03-verification-report.md), [FE transfer feature](digitalbanking-docs/docs-frontend/features/FE-03-transfers.md)
- [AWS cloud deployment plan](digitalbanking-docs/docs-backend/deployment/cloud-deployment-plan.md), [AWS network/TLS decision](digitalbanking-docs/docs-backend/deployment/cloud-network-dns-tls.md), [AWS database decision](digitalbanking-docs/docs-backend/deployment/cloud-database-decision.md), [AWS runbook](digitalbanking-docs/docs-backend/deployment/cloud-runbook.md)
- [Cloud smoke evidence](digitalbanking-docs/docs-frontend/evidence/FE-REL-03/2026-12-08-b6f220f/run-01.md), [Cloud runbook (common)](digitalbanking-docs/docs-common/12.%20Cloud%20Deployment%20%26%20Runbook.md)
- [Frontend work tracker](digitalbanking-docs/docs-frontend/management/03-work-tracker.md), [task-run evidence](digitalbanking-docs/docs-frontend/evidence/README.md)
- [CI](.github/workflows/ci.yml), [CD](.github/workflows/cd.yml), [stress plotting tool](stress-test/plot_stress.py), [stress report draft](stress-test/stress_report_draft.md)

