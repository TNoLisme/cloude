# Digital Banking — Cloud-Native MVP

Ứng dụng ngân hàng số MVP với backend modular monolith, frontend React SPA và cơ sở dữ liệu PostgreSQL.
CI/CD dùng GitHub Actions; workflow CD tích hợp AWS S3, CloudFront, ECR và tùy chọn triển khai EC2.

[![Java](https://img.shields.io/badge/Java-21-ED8B00?logo=openjdk&logoColor=white)](https://openjdk.org/)
[![Spring Boot](https://img.shields.io/badge/Spring_Boot-4.1.3-6DB33F?logo=springboot&logoColor=white)](https://spring.io/projects/spring-boot)
[![React](https://img.shields.io/badge/React-19.1.0-61DAFB?logo=react&logoColor=black)](https://react.dev/)
[![PostgreSQL](https://img.shields.io/badge/PostgreSQL-16-4169E1?logo=postgresql&logoColor=white)](https://www.postgresql.org/)
[![AWS](https://img.shields.io/badge/AWS-Cloud-232F3E?logo=amazonaws&logoColor=white)](https://aws.amazon.com/)
[![GitHub Actions](https://img.shields.io/badge/GitHub_Actions-CI%2FCD-2088FF?logo=githubactions&logoColor=white)](https://github.com/features/actions)

> Tài liệu ngoài frontend được đồng bộ theo main `bea52f66` ngày12/12/2026: [hiện trạng và giới hạn](digitalbanking-docs/reconciliation/current-state.md), [danh mục tài liệu](digitalbanking-docs/reconciliation/document-register.md), [kiểm tra thực chạy](digitalbanking-docs/reconciliation/evidence/run-01.md).

## Mục lục

1. [Tổng quan & Công nghệ sử dụng](#1-tổng-quan--công-nghệ-sử-dụng)
2. [Kiến trúc hệ thống & Hạ tầng AWS](#2-kiến-trúc-hệ-thống--hạ-tầng-aws)
3. [Thiết kế Cơ sở dữ liệu (ERD)](#3-thiết-kế-cơ-sở-dữ-liệu-erd)
4. [Đặc tả API chính](#4-đặc-tả-api-chính)
5. [Cơ chế Bảo mật & Toàn vẹn dữ liệu](#5-cơ-chế-bảo-mật--toàn-vẹn-dữ-liệu)
6. [Kiểm thử tải (Stress Test)](#6-kiểm-thử-tải-stress-test)
7. [Cấu trúc thư mục & Hướng dẫn vận hành](#7-cấu-trúc-thư-mục--hướng-dẫn-vận-hành)
8. [Nguồn tham chiếu](#8-nguồn-tham-chiếu)

## 1. Tổng quan & Công nghệ sử dụng

Hệ thống gồm backend Java/Spring Boot dạng modular monolith, frontend React SPA và PostgreSQL 16. Workflow GitHub Actions kiểm tra backend/frontend; workflow CD đóng gói, xuất bản frontend lên S3/CloudFront và build/push backend lên ECR, với bước triển khai EC2 qua SSH có điều kiện.

| Thành phần | Công nghệ và phiên bản theo cấu hình |
|---|---|
| Backend | Java 21; Spring Boot 4.1.3; Spring MVC, Spring Data JPA, Spring Security; Gradle Kotlin DSL; Flyway |
| Cơ sở dữ liệu | PostgreSQL 16 (`postgres:16-alpine` trong Compose); Flyway |
| API | OpenAPI 3.1; springdoc-openapi 3.1.1 |
| Frontend | React 19.1.0; TypeScript 5.8.3; Vite 7.3.8; React Router DOM 7.18.5; TanStack Query 5.80.7; Ant Design 5.26.7 |
| Frontend forms/state | React Hook Form 7.92.0; Zod 4.6.7; Zustand 5.0.5 |
| Frontend runtime/tooling | Node.js 22.14.0 (`.node-version`); pnpm 10.34.9 |
| CI | GitHub Actions: backend `./gradlew clean check` và Docker build; frontend cài frozen lockfile rồi chạy `pnpm check` |
| CD/AWS | GitHub Actions; frontend S3 và CloudFront; backend Docker image trên ECR; EC2 SSH deploy khi có cấu hình |
## 2. Kiến trúc hệ thống & Hạ tầng AWS

### 2.1. Kiến trúc triển khai thực tế trên AWS

GitHub Actions CD build SPA với mock tắt, đồng bộ `dist/` lên Amazon S3 và phân phối qua Amazon CloudFront. Nhánh backend build Docker image, đẩy lên Amazon ECR và triển khai container `banking-backend` trên Amazon EC2. Container kết nối trực tiếp tới Amazon RDS PostgreSQL 16 trong mạng private. Container `sns-bridge` chạy cùng EC2 nhận yêu cầu OTP từ backend qua `APP_NOTIFICATION_SMS_ENDPOINT`.

```mermaid
flowchart LR
    GHA["GitHub Actions CD"] --> FE["Build React SPA<br/>VITE_ENABLE_MOCKS=false"]
    FE --> DIST["dist/"]
    DIST --> S3["Amazon S3"]
    S3 --> CF["Amazon CloudFront"]
    GHA --> BEIMG["Build Docker image"]
    BEIMG --> ECR["Amazon ECR"]
    ECR --> EC2["Amazon EC2"]
    EC2 --> BE["Container banking-backend<br/>port 8080"]
    BE -->|JDBC trực tiếp, 5432| RDS[("Amazon RDS<br/>PostgreSQL 16 · private")]
    BE -->|APP_NOTIFICATION_SMS_ENDPOINT| SNS["Container sns-bridge<br/>trên EC2"]
```

### 2.2. Kiến trúc Backend & Luồng AI Advisory

Backend là một Spring Boot modular monolith, chia theo module và lớp Ports & Adapters: adapter vào (REST), application/use case, domain và adapter ra (JPA/JDBC, gateway). Module giao tiếp nội bộ qua API/port của provider; không phải các microservice độc lập. Frontend là React SPA được tổ chức theo feature, với `app/`, `features/`, `shared/`, `mocks/` và `e2e/`.

`POST /api/v1/transfer-risk-assessment` là advisory-only: kiểm tra quyền/ownership và lấy dữ liệu tổng hợp phía server, không tạo transfer, ledger hay OTP; `POST /transfers` không phụ thuộc kết quả advisory. Frontend gửi hai lượt cho cùng bản nháp: lượt một `includeClassifier=false` để trả rule nhanh, lượt hai `includeClassifier=true` để rule chạy lại rồi gọi classifier SystemOne trong ngân sách còn lại. Kết quả kết hợp theo OR: rule cảnh báo hoặc điểm SystemOne đạt ngưỡng có version trong `banking.advisory_config` thì trả cảnh báo. Thiếu lịch sử, quá hạn, classifier lỗi/không trả điểm hoặc hết quota không chặn nút xác nhận; lỗi classifier không xóa cảnh báo rule đã có. SystemOne mặc định tắt. Khi bật, thiếu URL/key/model làm ứng dụng dừng khởi động. Request đã xác thực dùng bucket quota advisory riêng, có giới hạn theo customer lấy từ `APP_TRANSFER_RATE_LIMIT_PER_CUSTOMER_PER_MINUTE` (mặc định 30/phút); không dùng bucket quota đọc chung. Backend giới hạn tối đa hai assessment đồng thời mỗi instance, ngân sách mặc định 2.000 ms và chừa 100 ms trước classifier; frontend dừng chờ sau 2.500 ms. Đây là cảnh báo bất thường, không phải xác suất gian lận hoặc quyết định chặn giao dịch.

```mermaid
sequenceDiagram
    actor Customer as Khách hàng
    participant FE as React review panel
    participant API as TransferRiskAssessment API
    participant DB as Account Transfer config DB
    participant SO as SystemOne
    Customer->>FE: Xem lại bản nháp chuyển tiền
    FE->>API: POST assessment includeClassifier=false
    API->>DB: Kiểm quyền ownership và tổng hợp rule
    DB-->>API: Dữ liệu lịch sử và policy
    API-->>FE: Kết quả rule-only
    FE-->>Customer: Hiển thị cảnh báo nếu có
    FE->>API: POST cùng bản nháp includeClassifier=true
    API->>DB: Tính lại rule và đọc ngưỡng hiệu lực
    DB-->>API: Kết quả rule và cấu hình
    opt Đủ lịch sử và còn ngân sách
        API->>SO: Gửi feature tối thiểu trong timeout còn lại
        SO-->>API: Điểm hoặc lỗi
    end
    API-->>FE: Kết quả kết hợp OR hoặc trạng thái advisory
    FE-->>Customer: Cập nhật cảnh báo, không khóa xác nhận
    Customer->>FE: Xác nhận giao dịch
    FE->>API: POST /transfers theo luồng độc lập
```

Các biến môi trường `APP_TRANSFER_ADVISORY_*` được bind trong `application.yml`:

| Biến | Mặc định | Tác dụng |
|---|---|---|
| `APP_TRANSFER_ADVISORY_ENABLED` | `false` | Bật route advisory |
| `APP_TRANSFER_ADVISORY_BUDGET_MILLIS` | `2000` | Ngân sách xử lý phía backend |
| `APP_TRANSFER_ADVISORY_SYSTEM_ONE_ENABLED` | `false` | Bật classifier SystemOne |
| `APP_TRANSFER_ADVISORY_SYSTEM_ONE_BASE_URL` | Rỗng | Base URL dịch vụ classifier |
| `APP_TRANSFER_ADVISORY_SYSTEM_ONE_API_KEY` | Rỗng | Khóa gọi classifier; chỉ cấu hình ở backend |
| `APP_TRANSFER_ADVISORY_SYSTEM_ONE_MODEL` | Rỗng | Model chính |
| `APP_TRANSFER_ADVISORY_SYSTEM_ONE_FALLBACK_MODELS` | Rỗng | Danh sách model dự phòng, thử lần lượt |
| `APP_TRANSFER_ADVISORY_SYSTEM_ONE_TIMEOUT_SECONDS` | `2` | Timeout cấu hình cho mỗi lượt gọi, bị chặn thêm bởi ngân sách còn lại |

Ngưỡng SystemOne và tham số policy rule được đọc từ các bảng cấu hình có version trong PostgreSQL, không đặt qua biến môi trường advisory. Bật classifier yêu cầu cấu hình đầy đủ; lỗi/timeout thử model dự phòng trong cùng ngân sách, sau đó chỉ bỏ tín hiệu classifier và giữ quyết định rule. Hạn mức route theo user dùng bucket riêng `advisory-customer`; setting quota thực tế thuộc `APP_TRANSFER_RATE_LIMIT_PER_CUSTOMER_PER_MINUTE`, không thuộc nhóm advisory.

### 2.3. Môi trường phát triển Local

```mermaid
flowchart LR
    API_CMD["pnpm dev:api"] --> VITE_API["Vite dev server<br/>API mode, mock tắt"]
    MOCK_CMD["pnpm dev:mock"] --> VITE_MOCK["Vite dev server<br/>MSW"]
    VITE_API --> BE["Docker Compose<br/>banking-backend"]
    BE --> PG[("PostgreSQL 16")]
```

`pnpm dev:api` dùng backend thật qua proxy; `pnpm dev:mock` bật MSW cho môi trường phát triển. Docker Compose khởi chạy backend và PostgreSQL 16 trên mạng local của Compose.

## 3. Thiết kế Cơ sở dữ liệu (ERD)

Schema dưới đây phản ánh trạng thái cuối của các migration Flyway `V1`–`V39` trong `digitalbanking-backend/src/main/resources/db/migration/`, đọc theo thứ tự version. ERD liệt kê toàn bộ PK/FK thật; các cột khác được lược khỏi sơ đồ. Kiểu dữ liệu theo DDL PostgreSQL. Ký hiệu Crow's Foot được suy ra từ `NOT NULL`, `PRIMARY KEY`, `UNIQUE` và `FOREIGN KEY`; `o|` là 0..1, `||` là đúng 1, `o{` là 0..n. Các cột `audit_log.entity_type/entity_id` chỉ là mã tham chiếu mềm, không phải FK.

`limit_transfer_reservation` ràng buộc `(transfer_id, customer_id, source_account_id, amount, currency, transfer_created_at)` tới cùng bộ cột UNIQUE của `transfer`; ngoài FK ghép này, các cột customer/source cũng có FK riêng. FK tùy chọn được thể hiện bằng đầu quan hệ `o|`; FK bắt buộc bằng `||`.

```mermaid
erDiagram
    app_user ||--o| customer : "profile (user_id UNIQUE)"
    app_user ||--o{ device : owns
    app_user ||--o{ session : owns
    device o|--o{ session : uses
    app_user ||--o{ auth_challenge : requests
    device o|--o{ auth_challenge : uses
    app_user ||--o{ auth_attempt : records
    app_user ||--o{ password_history : has
    app_user ||--o{ user_role : assigned
    role ||--o{ user_role : grants
    app_user o|--o{ user_role : assigns
    role ||--o{ role_permission : includes
    permission ||--o{ role_permission : grants
    app_user o|--o{ role_permission : grants
    app_user ||--o{ user_privilege : holds
    app_user o|--o{ user_privilege : grants
    app_user ||--o{ approval_request : makes
    app_user o|--o{ approval_request : checks
    app_user ||--o{ admin_idempotency_record : acts
    approval_request o|--o{ admin_idempotency_record : links
    customer ||--o{ account : owns
    customer ||--o{ limit_config : configures
    account o|--o{ limit_config : scopes
    app_user o|--o{ limit_config : creates
    app_user o|--o{ limit_config : approves
    approval_request o|--o| limit_config : authorizes
    app_user o|--o{ audit_log : acts
    approval_request ||--o{ admin_approval_attempt : tracks
    app_user ||--o{ admin_approval_attempt : attempts
    customer ||--o{ limit_usage : accumulates
    account o|--o{ limit_usage : scopes
    customer ||--o{ transfer : initiates
    app_user ||--o{ transfer : initiates
    account ||--o{ transfer : source
    account ||--o{ transfer : destination
    auth_challenge o|--o| transfer : step_up
    transfer ||--o| idempotency_record : replays
    transfer ||--o{ ledger_entry : posts
    account ||--o{ ledger_entry : books
    app_user ||--o{ fraud_rule_config : creates
    app_user o|--o{ fraud_rule_config : approves
    fraud_rule_config ||--o{ fraud_flag : matches
    transfer ||--o{ fraud_flag : flags
    app_user o|--o{ fraud_flag : reviews
    customer ||--o{ notification : receives
    transfer o|--o{ notification : reports
    auth_challenge o|--o{ notification : delivers
    transfer ||--o| limit_transfer_reservation : reserves
    customer ||--o{ limit_transfer_reservation : scopes
    account ||--o{ limit_transfer_reservation : debits
    limit_transfer_reservation ||--o{ limit_transfer_usage_effect : records
    transfer ||--o| account_transfer_movement : snapshots
    account ||--o{ account_transfer_movement : source
    account ||--o{ account_transfer_movement : destination
    limit_default_policy o|--o{ limit_config : defaults
    app_user ||--o{ device_registration : registers
    session ||--o{ device_registration : authorizes
    approval_request ||--o| legal_hold : places
    approval_request ||--o| legal_hold : releases
    app_user ||--o{ legal_hold : places
    app_user o|--o{ legal_hold : releases
    app_user ||--o{ advisory_config : creates
    app_user o|--o{ advisory_config : approves
    app_user ||--o{ advisory_rule_config : creates
    app_user o|--o{ advisory_rule_config : approves
    customer ||--o{ advisory_assessment : assesses
    app_user ||--o{ advisory_assessment : acts
    account ||--o{ advisory_assessment : source
    account o|--o{ advisory_assessment : destination
    transfer o|--o{ advisory_assessment : correlates

    app_user {
        BIGINT user_id PK
    }
    customer {
        BIGINT customer_id PK
        BIGINT user_id FK
    }
    device {
        BIGINT device_id PK
        BIGINT user_id FK
    }
    session {
        BIGINT session_id PK
        BIGINT user_id FK
        BIGINT device_id FK
    }
    auth_challenge {
        BIGINT challenge_id PK
        BIGINT user_id FK
        BIGINT device_id FK
    }
    auth_attempt {
        BIGINT attempt_id PK
        BIGINT user_id FK
    }
    password_history {
        BIGINT history_id PK
        BIGINT user_id FK
    }
    role {
        BIGINT role_id PK
    }
    permission {
        BIGINT permission_id PK
    }
    user_role {
        BIGINT user_id PK, FK
        BIGINT role_id PK, FK
        BIGINT assigned_by FK
    }
    role_permission {
        BIGINT role_id PK, FK
        BIGINT permission_id PK, FK
        BIGINT granted_by FK
    }
    user_privilege {
        BIGINT user_id PK, FK
        VARCHAR(32) privilege_code PK
        BIGINT granted_by FK
    }
    approval_request {
        BIGINT approval_id PK
        BIGINT maker_id FK
        BIGINT checker_id FK
    }
    admin_idempotency_record {
        BIGINT record_id PK
        BIGINT actor_id FK
        BIGINT approval_id FK
    }
    account {
        BIGINT account_id PK
        BIGINT customer_id FK
    }
    limit_config {
        BIGINT limit_id PK
        BIGINT customer_id FK
        BIGINT account_id FK
        BIGINT created_by FK
        BIGINT approved_by FK
        BIGINT approval_id FK, UK
        INT default_policy_version FK
    }
    audit_log {
        BIGINT audit_id PK
        BIGINT actor_user_id FK
    }
    admin_approval_attempt {
        BIGINT attempt_id PK
        BIGINT approval_id FK
        BIGINT actor_user_id FK
    }
    limit_usage {
        BIGINT usage_id PK
        BIGINT customer_id FK
        BIGINT account_id FK
    }
    transfer {
        BIGINT transfer_id PK
        BIGINT customer_id FK
        BIGINT initiated_by_user_id FK
        BIGINT source_account_id FK
        BIGINT destination_account_id FK
        BIGINT step_up_challenge_id FK, UK
    }
    idempotency_record {
        VARCHAR(255) idempotency_key PK
        BIGINT transfer_id FK, UK
    }
    ledger_entry {
        BIGINT entry_id PK
        BIGINT transfer_id FK
        BIGINT account_id FK
    }
    fraud_rule_config {
        VARCHAR(32) rule_code PK
        INT version PK
        BIGINT created_by FK
        BIGINT approved_by FK
    }
    fraud_flag {
        BIGINT flag_id PK
        BIGINT transfer_id FK
        VARCHAR(32) rule_code FK
        INT rule_version FK
        BIGINT reviewed_by FK
    }
    notification {
        BIGINT notification_id PK
        BIGINT customer_id FK
        BIGINT transfer_id FK
        BIGINT auth_challenge_id FK
    }
    limit_transfer_reservation {
        BIGINT transfer_id PK, FK
        BIGINT customer_id FK
        BIGINT source_account_id FK
        NUMERIC(19,2) amount FK
        CHAR(3) currency FK
        TIMESTAMPTZ transfer_created_at FK
    }
    limit_transfer_usage_effect {
        BIGINT transfer_id PK, FK
        VARCHAR(8) scope PK
    }
    account_transfer_movement {
        BIGINT transfer_id PK, FK
        BIGINT source_account_id FK
        BIGINT destination_account_id FK
    }
    recipient_lookup_quota {
        CHAR(64) subject_hash PK
    }
    limit_default_policy {
        INT policy_version PK
    }
    device_registration {
        UUID registration_id PK
        BIGINT user_id FK
        BIGINT session_id FK
    }
    retention_policy {
        VARCHAR(32) data_class PK
    }
    legal_hold {
        UUID hold_ref PK
        BIGINT placed_approval_id FK, UK
        BIGINT last_approval_id FK, UK
        BIGINT placed_by FK
        BIGINT released_by FK
    }
    audit_archive_checkpoint {
        UUID archive_id PK
    }
    advisory_config {
        VARCHAR(32) config_code PK
        INT version PK
        BIGINT created_by FK
        BIGINT approved_by FK
    }
    advisory_rule_config {
        INT version PK
        BIGINT created_by FK
        BIGINT approved_by FK
    }
    advisory_assessment {
        BIGINT assessment_id PK
        BIGINT customer_id FK
        BIGINT actor_user_id FK
        BIGINT source_account_id FK
        BIGINT destination_account_id FK
        BIGINT transfer_id FK
    }
```

Các bảng thực tế trong schema `banking` và vai trò:

| Bảng | Vai trò |
|---|---|
| `app_user` | Danh tính đăng nhập, trạng thái và version phân quyền |
| `customer` | Hồ sơ khách hàng, PII mã hóa và consent SMS |
| `account` | Tài khoản, số tài khoản mã hóa và số dư vật hóa |
| `device` | Thiết bị, thông tin xác minh FIDO và trạng thái tin cậy |
| `session` | Phiên server-side và hash CSRF |
| `auth_challenge` | Challenge OTP/FIDO/passcode, binding và resend |
| `auth_attempt` | Lịch sử kết quả xác thực |
| `password_history` | Lịch sử password hash |
| `role` | Danh mục vai trò |
| `permission` | Danh mục quyền |
| `user_role` | Gán vai trò cho user và người gán |
| `role_permission` | Gán quyền cho vai trò |
| `user_privilege` | Đặc quyền theo user, gồm CHECKER |
| `approval_request` | Đề xuất và quyết định maker/checker |
| `admin_idempotency_record` | Idempotency thao tác Admin |
| `admin_approval_attempt` | Bằng chứng lần thử quyết định approval |
| `limit_config` | Hạn mức customer/account theo version |
| `limit_default_policy` | Chính sách hạn mức mặc định bất biến |
| `limit_usage` | Tổng mức sử dụng hạn mức theo ngày |
| `limit_transfer_reservation` | Reservation hạn mức gắn facts transfer |
| `limit_transfer_usage_effect` | Hiệu ứng usage bất biến theo scope |
| `transfer` | Intent và trạng thái chuyển tiền |
| `idempotency_record` | Kết quả retry của transfer |
| `ledger_entry` | Bút toán debit/credit |
| `account_transfer_movement` | Snapshot movement tài khoản khi recovery |
| `fraud_rule_config` | Các version cấu hình rule fraud |
| `fraud_flag` | Cờ fraud và trạng thái review |
| `advisory_config` | Ngưỡng classifier advisory theo version |
| `advisory_rule_config` | Policy rule advisory theo version |
| `advisory_assessment` | Trace đánh giá advisory |
| `notification` | Trạng thái gửi notification/OTP |
| `audit_log` | Audit append-only và hash chain |
| `retention_policy` | Chính sách retention |
| `legal_hold` | Phạm vi legal hold và phê duyệt |
| `audit_archive_checkpoint` | Checkpoint archive của audit |
| `device_registration` | Ceremony đăng ký credential gắn user/session |
| `recipient_lookup_quota` | Quota resolve người nhận theo subject hash |

ERD không vẽ các view đọc (ví dụ `account_history_participant`, `transfer_fraud_review_context`, `customer_activation_scope`, `transfer_advisory_reference`) vì chúng không phải bảng lưu trữ; cũng không biến `audit_log.entity_id` thành quan hệ FK.
## 4. Đặc tả API chính

Các bảng dưới đây liệt kê route API v1 có mapping `@RestController` trong `digitalbanking-backend/src/main/java/` và đối chiếu với operation trong [OpenAPI v1](digitalbanking-docs/openapi/digital-banking-v1.yaml) (v1.5.0). Ghép `@RequestMapping` cấp lớp với method mapping; tất cả mapping API v1 hiện có đều có operation tương ứng trong OpenAPI. Quyền hạn và trạng thái dựa trên security chain/controller; route Springdoc `/v3/api-docs*` không thuộc API v1. Request dùng session cookie cần `X-CSRF-Token`; maker-checker ghi rõ các header idempotency/step-up theo route. Mã trạng thái nêu kết quả chính, không phải danh sách lỗi đầy đủ.

### Xác thực

| Phương thức | Endpoint | Quyền hạn / Header bắt buộc | Mô tả & Mã trạng thái chính |
|---|---|---|---|
| `POST` | `/api/v1/auth/login` | Công khai | Đăng nhập mật khẩu; password hợp lệ yêu cầu OTP, chưa cấp session. `202`; sai thông tin `401`, khóa `423`, giới hạn `429`, lỗi gửi OTP `503`. |
| `POST` | `/api/v1/auth/passcode` | Công khai | Endpoint passcode legacy; flow thành công đang fail-closed vì chưa có chứng minh thiết bị được duyệt. Request hợp lệ trả `403 AUTH_DEVICE_NOT_TRUSTED` (OpenAPI còn giữ response thành công quảng bá `200`). |
| `POST` | `/api/v1/auth/fido/verify` | Công khai | Bắt đầu/xác minh WebAuthn; `202` challenge hoặc `200` xác minh thành công; lỗi challenge có thể `404`, `409`, `410`, `423`. |
| `POST` | `/api/v1/auth/passcode/verify` | Công khai | Alias route tới cùng WebAuthn handler; `202` challenge hoặc `200` xác minh thành công; lỗi challenge có thể `404`, `409`, `410`, `423`. |
| `POST` | `/api/v1/auth/otp/verify` | Công khai | Xác minh OTP challenge đăng nhập và tạo session. `200`; OTP sai `401`, hết hạn `410`, khóa challenge `423`. |
| `POST` | `/api/v1/auth/challenges/{challengeId}/resend` | Challenge login có thể công khai; challenge step-up yêu cầu phiên của đúng owner; cookie: `X-CSRF-Token`. | Gửi lại OTP. `202` sau ACK, hết hạn `410`, gửi thất bại `503`. |
| `POST` | `/api/v1/auth/step-up/verify` | Phiên cookie hoặc Bearer; cookie: `X-CSRF-Token`. | Xác minh challenge step-up của actor; runtime xác minh OTP. `200 VERIFIED`; method không hỗ trợ hoặc không khớp `409`. |
| `POST` | `/api/v1/auth/logout` | Phiên cookie hoặc Bearer; cookie: `X-CSRF-Token`. | Thu hồi phiên hiện tại và xóa cookie. `204`; phiên không hợp lệ `401`. |
| `GET` | `/api/v1/auth/session` | Phiên cookie hoặc Bearer | Đọc session/authority và xoay CSRF token. `200`; session hết hạn `401`. |
| `GET` | `/api/v1/auth/capabilities` | Công khai | Trả khả năng WebAuthn của môi trường. `200`. |
| `GET` | `/api/v1/auth/devices` | Phiên; chỉ thiết bị của actor | Liệt kê thiết bị đã đăng ký của chính chủ. `200`. |
| `POST` | `/api/v1/auth/devices/registration/options` | Phiên; xác thực gần đây; cookie: `X-CSRF-Token`. | Bắt đầu đăng ký WebAuthn. `200` trả tùy chọn challenge. |
| `POST` | `/api/v1/auth/devices/registration/verify` | Phiên; xác thực gần đây; cookie: `X-CSRF-Token`. | Xác minh proof và hoàn tất đăng ký thiết bị. `200`; proof không hợp lệ/xung đột bị từ chối. |
| `POST` | `/api/v1/auth/devices/{ref}/revoke` | Phiên, đúng chủ thiết bị, xác thực gần đây; cookie: `X-CSRF-Token`. | Thu hồi thiết bị. `204`; lỗi quyền/tài nguyên trả `403`/`404`. |

### Tài khoản

| Phương thức | Endpoint | Quyền hạn / Header bắt buộc | Mô tả & Mã trạng thái chính |
|---|---|---|---|
| `GET` | `/api/v1/customers/me` | `ACCOUNT_READ_SELF` | Hồ sơ customer hiện tại theo principal; `200`, chưa có ánh xạ customer `404`. |
| `GET` | `/api/v1/customers/me/national-id` | Role `CUSTOMER` + `ACCOUNT_READ_SELF` | Đọc CCCD/ID đã che của chính chủ. `200`. |
| `POST` | `/api/v1/customers/me/national-id` | Role `CUSTOMER` + `ACCOUNT_READ_SELF`; xác thực gần đây; cookie: `X-CSRF-Token` | Thay CCCD/ID của chính chủ. `200`; input sai `400`, thiếu phiên `401`, xác thực chưa đủ gần đây `428`. |
| `GET` | `/api/v1/accounts` | `ACCOUNT_READ_SELF` | Danh sách tài khoản của customer trong session; `200`, status filter sai `400`. |
| `GET` | `/api/v1/accounts/{accountId}` | `ACCOUNT_READ_SELF` (owner) hoặc `ACCOUNT_READ` (staff) | Chi tiết tài khoản, số tài khoản đã che; `200`, ngoài quyền/sở hữu `403`, không có `404`. |
| `GET` | `/api/v1/admin/customers/{customerId}` | `CUSTOMER_READ` | Hồ sơ customer dạng mask cho staff; `200`, thiếu quyền `403`, không có `404`. |
| `GET` | `/api/v1/admin/customers/{customerId}/accounts` | `ACCOUNT_READ` | Danh sách tài khoản customer cho staff; `200` (có thể rỗng), customer không có `404`. |
| `GET` | `/api/v1/limits` | `LIMIT_READ_SELF` | Hạn mức hiện hành/còn lại của customer; `200`, account không tồn tại `404`, sai ownership `403`. |

### Chuyển khoản & Giao dịch

| Phương thức | Endpoint | Quyền hạn / Header bắt buộc | Mô tả & Mã trạng thái chính |
|---|---|---|---|
| `POST` | `/api/v1/transfer-recipients/resolve` | Role `CUSTOMER` + `TRANSFER_CREATE`; cookie: `X-CSRF-Token` | Xác minh trước người nhận, không tạo giao dịch. `200`; không xác minh được `422`, vượt quota `429`, quota không sẵn sàng `503`. |
| `POST` | `/api/v1/transfer-risk-assessment` | Role `CUSTOMER` + `TRANSFER_CREATE`; cookie: `X-CSRF-Token` | Advisory-only cho bản nháp, không phải quyết định thanh toán; route mặc định tắt. `200` khi bật; `404` khi tắt. |
| `POST` | `/api/v1/transfers` | `TRANSFER_CREATE`; bắt buộc `Idempotency-Key`; cookie: `X-CSRF-Token` | Tạo chuyển khoản qua controller được đăng ký tường minh trong runtime config. `201` hoàn tất hoặc `422` thất bại terminal; thiếu step-up `428`; key/payload xung đột hoặc đang xử lý `409`. |
| `GET` | `/api/v1/transfers/{reference}` | `TRANSACTION_READ_SELF` hoặc `TRANSACTION_READ` | Đọc chi tiết/trạng thái chuyển khoản qua controller được đăng ký tường minh; `200`, ngoài scope `403`, không có `404`. |
| `GET` | `/api/v1/transactions` | `TRANSACTION_READ_SELF` hoặc `TRANSACTION_READ` | Lịch sử có lọc/phân trang trong scope actor; `200`, query sai `400`. |
| `GET` | `/api/v1/transactions/{reference}` | `TRANSACTION_READ_SELF` hoặc `TRANSACTION_READ` | Chi tiết giao dịch/biên nhận; `200`, ngoài scope `403`, không có `404`. |

### Quản trị & Phê duyệt Maker-Checker

| Phương thức | Endpoint | Quyền hạn / Header bắt buộc | Mô tả & Mã trạng thái chính |
|---|---|---|---|
| `GET` | `/api/v1/admin/users` | Role `ADMIN` + `ROLE_MANAGE` | Danh sách staff mục tiêu không có PII; `200`, query sai `400`. |
| `GET` | `/api/v1/admin/approvals` | Role `OPERATIONS` hoặc `ADMIN`; phạm vi lọc do server áp dụng | Danh sách approval trong scope; `200`, query sai `400`. |
| `GET` | `/api/v1/admin/approvals/{approvalId}` | Role `OPERATIONS` hoặc `ADMIN`; kiểm tra scope server-side | Chi tiết approval đã mask; `200`, không có/ngoài scope `404`. |
| `POST` | `/api/v1/admin/roles` | `ROLE_MANAGE`; bắt buộc `Idempotency-Key`, `X-Step-Up-Challenge` sau `428`; cookie: `X-CSRF-Token` | Maker đề xuất đổi role/privilege. `201 PENDING`; cần step-up `428`; replay `201`. |
| `POST` | `/api/v1/admin/roles/{approvalId}/approve` | `ROLE_MANAGE` + `CHECKER`, checker khác maker; bắt buộc `Idempotency-Key`, `X-Step-Up-Challenge` sau `428`; cookie: `X-CSRF-Token` | Checker duyệt/từ chối role/privilege. `200`; cần step-up `428`, xung đột `409`. |
| `POST` | `/api/v1/admin/limits` | `LIMIT_MAKER` hoặc `LIMIT_MANAGE`; bắt buộc `Idempotency-Key`, `X-Step-Up-Challenge` sau `428`; cookie: `X-CSRF-Token` | Maker đề xuất đổi hạn mức. `201 PENDING`; policy sai `422`, cần step-up `428`. |
| `POST` | `/api/v1/admin/limits/{approvalId}/approve` | `CHECKER` + `LIMIT_MAKER` hoặc `LIMIT_MANAGE`; bắt buộc `Idempotency-Key`, `X-Step-Up-Challenge` sau `428`; cookie: `X-CSRF-Token` | Checker duyệt/từ chối hạn mức. `200`; cần step-up `428`, xung đột `409`. |
| `POST` | `/api/v1/admin/accounts/{accountId}/status` | Role `ADMIN` hoặc `OPERATIONS` + `ACCOUNT_MANAGE`; bắt buộc `Idempotency-Key`, `X-Step-Up-Challenge` sau `428`; cookie: `X-CSRF-Token` | Maker đề xuất đổi trạng thái tài khoản qua maker-checker. `201 PENDING`; transition sai `409`, cần step-up `428`. |
| `POST` | `/api/v1/admin/account-status/{id}/approve` | Role `ADMIN` hoặc `OPERATIONS` + `ACCOUNT_MANAGE` + `CHECKER`; bắt buộc `Idempotency-Key`, `X-Step-Up-Challenge` sau `428`; cookie: `X-CSRF-Token` | Checker duyệt/từ chối đổi trạng thái; `200`, cần step-up `428`, xung đột `409`. |
| `POST` | `/api/v1/admin/customers/{id}/activate` | Role `ADMIN` + `CUSTOMER_MANAGE`; xác thực gần đây; cookie: `X-CSRF-Token` | Kích hoạt customer và hạn mức mặc định. `204`; không đủ quyền `403`, lỗi trạng thái `409`. |
| `POST` | `/api/v1/admin/limits/default-backfill` | Role `ADMIN` + `LIMIT_MANAGE`; xác thực gần đây; cookie: `X-CSRF-Token` | Preview/apply backfill hạn mức mặc định theo batch. `200`; request sai `400`. |
| `GET` | `/api/v1/admin/retention/holds` | Role `ADMIN` + `RETENTION_MANAGE` | Danh sách legal hold; `200`. |
| `POST` | `/api/v1/admin/retention/holds` | Role `ADMIN` + `RETENTION_MANAGE`; bắt buộc `Idempotency-Key`, `X-Step-Up-Challenge` sau `428`; cookie: `X-CSRF-Token` | Maker đề xuất đặt/gỡ legal hold. `201 PENDING`, transition sai `409`, cần step-up `428`. |
| `POST` | `/api/v1/admin/retention/holds/{id}/approve` | Role `ADMIN` + `RETENTION_MANAGE` + `CHECKER`; bắt buộc `Idempotency-Key`, `X-Step-Up-Challenge` sau `428`; cookie: `X-CSRF-Token` | Checker duyệt/từ chối legal hold. `200`, cần step-up `428`, xung đột `409`. |
| `GET` | `/api/v1/admin/retention/policy` | Role `ADMIN` + `RETENTION_MANAGE` | Đọc chính sách retention. `200`. |
| `POST` | `/api/v1/admin/retention/archive` | Role `ADMIN` + `RETENTION_MANAGE`; xác thực gần đây; cookie: `X-CSRF-Token` | Tạo bản archive audit; `200`, hold đang hiệu lực/conflict `409`, storage chưa sẵn sàng `503`. |
| `POST` | `/api/v1/admin/retention/archives/{id}/verify` | Role `ADMIN` + `RETENTION_MANAGE`; xác thực gần đây; cookie: `X-CSRF-Token` | Kiểm định archive audit; `204`, archive không hợp lệ/không tồn tại `404`/`409`. |
| `GET` | `/api/v1/audit` | `AUDIT_READ` | Tra cứu audit có lọc/phân trang; `200`, query sai `400`. |
| `GET` | `/api/v1/audit/{auditId}` | `AUDIT_READ` | Chi tiết audit; `200`, không có `404`. |
| `GET` | `/api/v1/audit/export` | Role `AUDITOR` + `AUDIT_EXPORT` | Xuất CSV/JSONL tối đa 10.000 dòng; `200`, vượt giới hạn `400`, quá lớn `413`. |
| `GET` | `/api/v1/fraud-flags` | `FRAUD_REVIEW` hoặc `FRAUD_READ` | Danh sách cờ fraud trong scope; `200`, query sai `400`. |
| `POST` | `/api/v1/fraud-flags/{id}/review` | Role `OPERATIONS` + `FRAUD_REVIEW`; cookie: `X-CSRF-Token` | Ghi nhận review fraud flag và audit; `200`, không có `404`, state conflict `409`. |
| `GET` | `/api/v1/admin/advisory-assessments` | `FRAUD_READ` hoặc `FRAUD_REVIEW` | Danh sách trace advisory Rule/SystemOne, chỉ đọc; `200`, query sai `400`. |
| `GET` | `/api/v1/admin/advisory-assessments/{id}` | `FRAUD_READ` hoặc `FRAUD_REVIEW` | Chi tiết trace advisory, chỉ đọc; `200`, không có `404`. |
| `GET` | `/api/v1/health` | Người dùng đã xác thực (`anyRequest().authenticated()`; không có matcher riêng) | Health check backend/DB; `200` UP/DEGRADED, `503` DOWN. |

`/transfer-risk-assessment` chỉ được đăng ký khi `app.transfer.advisory.enabled=true` (mặc định tắt); `/transfers` được đăng ký tường minh qua `TransferCompositionConfiguration` → `TransferRuntimeConfiguration`. Lỗi còn lại dùng RFC 9457 Problem Details; mutation bằng session cookie cần CSRF như ghi trên. Quyền hạn được tóm tắt theo security chain và các kiểm tra server-side; các header `Idempotency-Key`/`X-Step-Up-Challenge` được đánh dấu bắt buộc ở từng route ghi. Kiểm kê source: quét 29 khai báo `@RestController`; 53 method mapping API v1 trên 28 controller lớp khớp với 53 operation OpenAPI sau chuẩn hóa biến path. Không còn operation source-only hoặc OpenAPI-only.


## 5. Cơ chế Bảo mật & Toàn vẹn dữ liệu

- **Xác thực & phân quyền:** Session dùng token opaque qua cookie `DB_SESSION`; backend băm token để tra phiên server-side, không dùng JWT. Security filter kiểm tra session còn hiệu lực, tải role/authority từ server; endpoint áp RBAC, còn service kiểm tra ownership theo customer từ principal, không tin ID chủ sở hữu do client gửi. Request thay đổi dữ liệu xác thực bằng cookie phải gửi `X-CSRF-Token` khớp hash gắn với phiên.
- **Mật khẩu & Step-up OTP:** Password và OTP được băm Argon2id; khi chính sách yêu cầu step-up, API trả `428 STEP_UP_REQUIRED` trước khi tạo transfer/idempotency record. Challenge `TRANSFER_STEP_UP` ràng buộc actor, purpose, `request_hash` của payload chuẩn hóa và `idempotency_key`; xác minh không khớp, hết hạn hoặc đã tiêu thụ không được tạo lệnh.
- **Idempotency:** `POST /transfers` yêu cầu `Idempotency-Key`; `banking.idempotency_record` lưu key, request hash, transfer và kết quả để replay cùng yêu cầu. Khác actor/payload trả `409 IDEMPOTENCY_CONFLICT`; yêu cầu đang xử lý trả `409 IDEMPOTENCY_IN_PROGRESS` kèm `Retry-After`.
- **Đồng thời & sổ cái:** Transfer khóa các dòng account bằng `SELECT ... ORDER BY account_id FOR UPDATE` trong một transaction để giảm deadlock. `ledger_entry` ghi cặp debit/credit append-only; database trigger chặn `UPDATE`, `DELETE`, `TRUNCATE`, và role ứng dụng chỉ có quyền đọc/ghi thêm.
- **Bảo vệ PII:** PII được mã hóa xác thực AES-256-GCM; số tài khoản có blind index HMAC-SHA-256 để tra cứu chính xác mà không cần giải mã. API projection chỉ trả dữ liệu đã mask theo phạm vi, không trả ciphertext hoặc blind index.
- **Audit Log:** `banking.audit_log` append-only, có trigger chặn sửa/xóa/rút gọn bảng và quyền DB giới hạn ghi thêm. Mỗi `record_hash` là SHA-256 của payload JSON canonical cùng `prev_hash`; khóa giao dịch tuần tự hóa writer để duy trì hash-chain và hỗ trợ phát hiện chỉnh sửa.

Các mô tả trên đối chiếu mã Java, migration và kiểm thử backend; lần cập nhật này chỉ đọc source, không chạy API/DB. Xem phiếu [DOC-ROOT-README run-12](digitalbanking-docs/docs-frontend/evidence/DOC-ROOT-README/2026-12-10-source/run-12.md).

## 6. Kiểm thử tải (Stress Test)

### 6.1. Mục tiêu & Kịch bản tăng tải

Tách riêng profile đọc `GET` (accounts, transactions, customer self) và profile ghi/tranh chấp `POST` transfer (replay, xung đột idempotency và nhiều yêu cầu cùng tài khoản nguồn). Profile POST hiện có giới hạn 60 giây; không thay thế profile D5 mục tiêu `20 RPS × 10 phút` (~12.000 yêu cầu). D5 dùng dữ liệu tổng hợp và tối thiểu 50–100 customer để tôn trọng rate limit; chỉ chạy local/demo cô lập, không production. POST tạo side effect tài chính: chỉ dùng tài khoản disposable, session/CSRF test, sau khi xác nhận Transfer runtime/providers sẵn sàng.

Phân loại kết quả riêng theo luồng: `2xx` là phản hồi thành công; `409 Conflict` phải được đối chiếu operation và Problem `code` để xác nhận xung đột nghiệp vụ dự kiến, không tự gộp thành lỗi hệ thống; `5xx` và timeout là lỗi ngoài dự kiến. D5 yêu cầu lỗi ngoài dự kiến `<1%`, độ trễ transfer `p95 ≤ 2 giây`, `p99 ≤ 5 giây`. Sau tải, đối soát trực tiếp trên PostgreSQL 16 cô lập: không có số dư âm/ghi nợ trùng, mỗi transfer `COMPLETED` có debit/credit cân bằng, trạng thái khác không gây biến động sai, và hash-chain audit hợp lệ. Metric/biểu đồ HTTP không thay bằng chứng invariant từ DB.

### 6.2. Tổng hợp kết quả k6 & tài nguyên

Tạo summary và năm biểu đồ từ k6 summary JSON/JSONL cùng log tài nguyên CSV/JSON/JSONL:

```bash
python stress-test/plot_stress.py --results <...> --resources <...> --out-dir stress-test/plots
```

Script ghi `summary.md`, `summary.csv` và biểu đồ vào `stress-test/plots`; file kết quả phải phân biệt được profile GET và POST để không gộp status/latency giữa hai luồng.

### 6.3. Bảng tổng hợp chỉ tiêu & Biểu đồ

| Chỉ tiêu | Mục tiêu / cách đọc | Kết quả |
| --- | --- | --- |
| Tải kiểm thử / tổng request | Kịch bản đọc (GET) & ghi (POST), 1 phút/kịch bản | **757 requests** tổng cộng: **634 GET** (`10.56 RPS`, tối đa 16 VU) và **123 POST** (`2.02 RPS`). |
| Phản hồi 2xx | GET và POST, báo riêng | **GET:** `634/634` (`100%` 200 OK). **POST:** `0/123` (76 `429 Too Many Requests` do Rate Limiting + 47 `4xx` từ chối có kiểm soát). |
| 409 Conflict | Phân loại theo operation và Problem code | **0** lỗi `409 Conflict`. |
| 5xx / timeout / lỗi ngoài dự kiến | Tỷ lệ lỗi ngoài dự kiến `< 1%` | Artifact đã lưu ghi **0 HTTP `5xx`**; thiếu raw/target metadata để kiểm lại timeout, code4xx và các lỗi ngoài dự kiến. Không dùng0 `5xx` thay tiêu chí lỗi D5. |
| Độ trễ p95 / max | `p95 ≤ 2 giây` / `p99 ≤ 5 giây` | **GET:** avg `528.3 ms`, p95 `676.0 ms`, max `1.01 s`. **POST:** avg `810.9 ms`, p95 `942.4 ms`, max `1.11 s` của các phản hồi bị từ chối. Chưa có latency transfer2xx hoặc p99 để kết luận đạt D5. |
| Tài nguyên (EC2 + AWS RDS) | CPU/RAM đỉnh; DB active/waiting connections | **CPU container aggregate:** `96.60%`; **RAM:** `667.27 MB` theo output đã lưu (RAM% chưa có trong bảng notebook); **DB sampler:** active tối đa `1`, waiting `0`. Không đồng nhất CPU này với CPU toàn EC2. |
| Transfer PENDING | Số lượng giao dịch kẹt khi kết thúc tải | Chưa có snapshot/reconciliation DB đi cùng bộ k6 đã lưu để xác nhận. |
| PostgreSQL invariants / audit | Số dư âm, ghi nợ trùng, lệch sổ cái | Chưa được chứng minh bởi bộ artifact k6 này; cần đối soát primary account/movement/ledger/limit/idempotency/outbox/audit, không suy từ HTTP hoặc chart. |

Số liệu trên lấy từ README/notebook output đã lưu, không phải lần chạy mới12/12. Raw k6/resources không được commit nên không thể tái tính toàn bộ chỉ từ checkout. Summary cũ647 request không khớp notebook757 đã được thay bằng bản tóm tắt có nguồn. Các biểu đồ dưới là artifact lịch sử; chưa được tái tạo trong lượt docs:

![Biểu đồ thành công và thất bại](stress-test/plots/success_failure.png)

![Biểu đồ số request theo HTTP status](stress-test/plots/requests_by_status.png)

![Biểu đồ CPU](stress-test/plots/cpu.png)

![Biểu đồ RAM](stress-test/plots/ram.png)

![Biểu đồ tài nguyên DB](stress-test/plots/db.png)

### 6.4. Giám sát hạ tầng thực tế trên AWS CloudWatch

Khung số liệu `GetMetricStatistics`: `2026-12-11T05:52:37Z`–`2026-12-11T17:52:37Z` (12 giờ), `us-east-1`, period 60 giây. Hình dùng `Maximum`; thống kê Max/Avg bên dưới lấy từ 5 metrics AWS, Avg là trung bình các datapoint 60 giây CloudWatch trả về; khoảng không có datapoint không được tự điền bằng 0. CloudFront dùng `Region=Global`, DistributionId `EOZRJRJ6G47AZ`.

![EC2 CPUUtilization — 12 giờ, Maximum mỗi 60 giây](stress-test/plots/aws_ec2_cpu.png)

![RDS CPUUtilization và DatabaseConnections — trục trái/phải](stress-test/plots/aws_rds_metrics.png)

![CloudFront Requests và 5xxErrorRate — Distribution EOZRJRJ6G47AZ](stress-test/plots/aws_cloudfront_requests.png)

**Nhận xét đối chiếu k6:**

- **CPU EC2:** CloudWatch ghi `CPUUtilization` Max `20.72%` (17:25 +07), Avg `0.88%` trên 144 datapoint. `resources.csv` ghi `docker stats` aggregate CPU Max `96.60%` lúc `2026-12-11T10:30:52Z`; đây là số CPU container, không tương đương CPU toàn EC2, và CSV không lưu mode/host sampler. Kết quả gợi ý hotspot CPU trong container, nhưng **không chứng minh EC2-wide CPU bị bão hòa**.
- **RDS:** `CPUUtilization` Max `7.41%`, Avg `3.90%`; `DatabaseConnections` Max `6`, Avg `5.01` trên 720 datapoint. Bộ thu k6 ghi DB active tối đa `1`, waiting `0`; chưa có dấu hiệu RDS là nút thắt.
- **CloudFront:** `Requests` Max `52`, Avg `3.58` trên 23 datapoint 60 giây; `5xxErrorRate` Max/Avg `0%` trên 23 datapoint. Không thấy 5xx trong các datapoint có sẵn; đây là quan sát CloudFront ổn định, không thay bằng chứng backend.
- **k6:** artifact hiện có ghi GET `634/634` 2xx, p95 `676 ms`; POST `123` request gồm `76` phản hồi `429` và `47` 4xx khác, p95 `942 ms`, không có 5xx. POST bị giới hạn tải/từ chối có kiểm soát; không quy các 429 cho CloudFront.
- **Giới hạn tương quan:** script k6 mặc định nhắm `127.0.0.1:8080`; raw summary không lưu `BASE_URL`, nên chưa thể khẳng định tải k6 đi qua CloudFront hoặc cùng host với sampler. Cửa sổ CloudWatch 12 giờ và k6 artifact không phải phép đo đồng bộ từng phút; chỉ đối chiếu xu hướng, không kết luận quan hệ nhân quả.

## 7. Cấu trúc thư mục & Hướng dẫn vận hành
### 7.1. Cây thư mục chính

```text
.
├── .agents/
├── .claude/
├── .github/
├── digitalbanking-backend/
│   ├── docker/
│   ├── gradle/
│   ├── ops/
│   ├── scripts/
│   └── src/main/
│       ├── java/com/simulatedbank/
│       │   ├── banking/ (account, admin, audit, customer, fraud, identity, ledger, limit, notification, recipient, transfer; bootstrap, common)
│       │   ├── qafixture/
│       │   └── transfercandidate/ (persistence, recovery, web)
│       └── resources/ (db/migration, migration-legacy, transfer-candidate, ledger-candidate)
├── digitalbanking-docs/
│   ├── docs-backend/
│   ├── docs-common/
│   ├── docs-draft/
│   ├── docs-frontend/
│   ├── integration-e2e-audit/
│   └── openapi/
├── digitalbanking-frontend/
│   ├── public/
│   ├── scripts/
│   └── src/ (api, app, assets, components, features, layouts, mocks, shared, stores, test)
├── scripts/
└── stress-test/ (k6 scripts, plot_stress.py, collect_resources.sh, evidence, raw, plots)
```

Trong `banking/` có 11 module nghiệp vụ được liệt kê; `bootstrap/` và `common/` là package hỗ trợ. Frontend `features/` gồm accounts, approvals, audit, auth, fraud, history, limits, staff và transfers; các feature có thư mục phiên bản `v1`/`v2` theo source hiện có. Cây chỉ liệt kê thư mục/module đang tồn tại, không gồm `.git`, dependency, build hoặc cache.

### 7.2. Build & chạy local

Backend: chạy từ `digitalbanking-backend/` với Java 21 và Docker Compose:

```bash
./gradlew clean check
docker compose up --build -d
```

Frontend: chạy từ `digitalbanking-frontend/`:

```bash
pnpm install --frozen-lockfile
pnpm check
pnpm dev:api
pnpm dev:mock
```

Hai lệnh `dev` chạy riêng, mỗi lần chọn một chế độ. `dev:api` dùng proxy tới backend và chỉ sử dụng sau khi readiness/contract được review; `dev:mock` bật MSW cho phát triển.

### 7.3. Nhóm biến môi trường

Bảng nêu tên biến và vai trò, không ghi giá trị cấu hình, credential hay khóa:

| Nhóm | Tên biến | Vai trò |
|---|---|---|
| Runtime | `SPRING_PROFILES_ACTIVE`, `APP_ENVIRONMENT`, `APP_VERSION`, `SERVER_PORT`, `BACKEND_PORT`, `POSTGRES_PORT`, `APP_TIMEZONE` | Profile, nhãn môi trường/phiên bản, cổng và múi giờ. |
| PostgreSQL | `DB_HOST`, `DB_PORT`, `DB_NAME`, `DB_APP_USER`, `DB_APP_PASSWORD`, `DB_MIGRATION_USER`, `DB_MIGRATION_PASSWORD`, `POSTGRES_SUPERUSER_PASSWORD`, `DB_POOL_MAX_SIZE`, `DB_POOL_MIN_IDLE` | Kết nối DB, tài khoản runtime/migration, credential và kích thước pool. |
| Mã hóa dữ liệu | `APP_PII_AES_KEY_ID`, `APP_PII_AES_KEY_BASE64`, `APP_HMAC_KEY_BASE64` | Định danh khóa và vật liệu khóa mã hóa PII/HMAC; chỉ cấu hình qua secret store an toàn. |
| Web và xác thực | `APP_COOKIE_SECURE`, `APP_CORS_ALLOWED_ORIGINS`, `APP_FIDO_ENABLED`, `APP_FIDO_RP_ID`, `APP_FIDO_ALLOWED_ORIGINS`, `APP_FIDO_CHALLENGE_TTL` | Thuộc tính cookie, CORS và bật/cấu hình WebAuthn. |
| Giới hạn và bảo vệ API | `APP_LOCKOUT_MAX_FAILED_ATTEMPTS`, `APP_LOCKOUT_DURATION_MINUTES`, `APP_LOCKOUT_MAX_LOCKS_IN_WINDOW`, `APP_LOCKOUT_WINDOW_HOURS`, `APP_TRANSFER_RATE_LIMIT_PER_CUSTOMER_PER_MINUTE`, `APP_RECIPIENT_ENABLED`, `APP_RECIPIENT_RESOLVE_PER_USER_PER_MINUTE`, `APP_RECIPIENT_RESOLVE_PER_IP_PER_MINUTE`, `APP_MAX_REQUEST_BODY_BYTES`, `APP_MAX_RATE_LIMIT_BUCKETS`, `APP_LOGIN_PER_IP_PER_MINUTE`, `APP_LOGIN_PER_USERNAME_PER_MINUTE`, `APP_STEP_UP_PER_USER_PER_5_MINUTES`, `APP_OTP_VERIFY_PER_USER_PER_MINUTE`, `APP_AUDIT_EXPORT_PER_USER_PER_HOUR`, `APP_GLOBAL_API_PER_SUBJECT_PER_MINUTE` | Chính sách khóa đăng nhập, quota/rate limit và giới hạn HTTP. |
| Transfer, limit và vận hành | `APP_TRANSFER_ENABLED`, `APP_TRANSFER_RECOVERY_ENABLED`, `APP_LIMIT_POLICY_MAX_PER_TRANSACTION`, `APP_LIMIT_POLICY_MAX_DAILY`, `APP_ADMIN_IDEMPOTENCY_TTL_HOURS`, `APP_ADMIN_IDEMPOTENCY_PURGE_BATCH_SIZE`, `APP_ADMIN_OPS_ENABLED`, `APP_ADMIN_OPS_STUCK_AFTER`, `APP_ADMIN_OPS_ATTEMPT_WINDOW`, `APP_ADMIN_OPS_MAX_FAILED_ATTEMPTS`, `APP_ADMIN_OPS_SWEEP_DELAY`, `APP_ADMIN_OPS_SWEEP_INITIAL_DELAY` | Bật transfer/recovery; hạn mức, idempotency và theo dõi vận hành admin. |
| Tích hợp tùy chọn | `APP_TRANSFER_ADVISORY_ENABLED`, `APP_TRANSFER_ADVISORY_BUDGET_MILLIS`, `APP_TRANSFER_ADVISORY_SYSTEM_ONE_ENABLED`, `APP_TRANSFER_ADVISORY_SYSTEM_ONE_BASE_URL`, `APP_TRANSFER_ADVISORY_SYSTEM_ONE_API_KEY`, `APP_TRANSFER_ADVISORY_SYSTEM_ONE_MODEL`, `APP_TRANSFER_ADVISORY_SYSTEM_ONE_FALLBACK_MODELS`, `APP_TRANSFER_ADVISORY_SYSTEM_ONE_TIMEOUT_SECONDS`, `APP_NOTIFICATION_SMS_ENABLED`, `APP_NOTIFICATION_SMS_ENDPOINT`, `APP_NOTIFICATION_WORKER_ENABLED` | Cấu hình advisory/classifier và endpoint/worker SMS; endpoint hoặc API key nhạy cảm không đưa vào tài liệu. |
| Frontend dev | `VITE_API_BASE_URL`, `VITE_ENABLE_MOCKS`, `API_PROXY_TARGET` | Base path API, bật MSW ở dev/test và đích proxy cho API mode. |
| Stress tooling | `BASE_URL`, `SESSION_COOKIE`, `DURATION_SCALE`, `ALLOW_REMOTE_TARGET`, `ENABLE_WRITE_TESTS`, `CSRF_TOKEN`, `SOURCE_ACCOUNT_ID`, `DESTINATION_ACCOUNT_ID`, `AMOUNT` | Đích k6, session/CSRF test, thời lượng tải, cờ cho phép remote/POST và fixture tài khoản tổng hợp. |
| Thu thập tài nguyên | `MODE`, `INTERVAL_SECONDS`, `SSH_TARGET`, `SSH_KEY`, `OUT`, `STRESS_REMOTE_SAMPLER` | Chế độ local/SSH, chu kỳ lấy mẫu, đích/khóa SSH, file output và cờ sampler remote. |

Giá trị local mẫu trong `.env.example` chỉ dành cho phát triển cô lập; không dùng khóa, mật khẩu hay credential mẫu ở môi trường khác.

## 8. Nguồn tham chiếu

- [SRS](digitalbanking-docs/docs-common/03.%20SRS.md), [thiết kế cơ sở dữ liệu](digitalbanking-docs/docs-common/04.%20Database%20design%20%26%20analysis.md), [technical stack](digitalbanking-docs/docs-common/05.%20Technical%20stack.md) và [system architecture](digitalbanking-docs/docs-common/06.%20System%20architecture.md).
- [API contracts](digitalbanking-docs/docs-common/07.%20API%20contracts.md), [OpenAPI v1](digitalbanking-docs/openapi/digital-banking-v1.yaml) và [hợp đồng module](digitalbanking-docs/docs-common/design/05.%20Modules%20contract.md).
- [Deployment infrastructure](digitalbanking-docs/docs-common/08.%20Deployment%20infrastructure.md) và [D5 test plan](digitalbanking-docs/docs-common/09.%20Test%20plan.md).
- [Backend local guide](digitalbanking-backend/README.md), [frontend local guide](digitalbanking-frontend/README.md), [k6 read profile](stress-test/k6_read.js), [k6 write/contention profile](stress-test/k6_write_contention.js), [resource sampler](stress-test/collect_resources.sh) và [plot script](stress-test/plot_stress.py).

- [Phiếu chạy DOC-ROOT-README run-14](digitalbanking-docs/docs-frontend/evidence/DOC-ROOT-README/2026-12-10-source/run-14.md).
