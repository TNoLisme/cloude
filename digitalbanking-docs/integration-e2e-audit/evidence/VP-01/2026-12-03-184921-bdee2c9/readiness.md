# Đầu vào bàn giao ngày 1 từ VP-01

Ngày 03/12/2026. Đây là inventory chuẩn bị; không đánh dấu VP-22/23/24 đã triển khai hoặc đã có người nhận. Người thực hiện VP-01 là Codex theo chat; người điều hành dự án giữ đầu mối phân công tiếp.

## Môi trường được kiểm

| Phạm vi | Môi trường / trạng thái | Người phụ trách / giới hạn |
|---|---|---|
| Smoke baseline VP-01 | Local HTTP, `banking-qa-vp01`; DB15532, BE18180, SMS18181, FE5181; 6 actor, 2 customer, 4 account | Codex đã dựng/kiểm; người điều hành tiếp quản qua script. Stack còn chạy khi bàn giao |
| Fault/restart VP-08/09/20/24 | Chưa phân project/DB fault; không phá trạng thái baseline VP-01 hoặc stack khác | QA/BE/DevOps cần nhận việc; tạo bản sao/project riêng, ghi seed/revision/reset và trigger trước khi fault |
| Load VP-22 | Chưa có môi trường tải được phân, sizing/resource window hoặc người vận hành được xác nhận | QA/DevOps cần nhận; local smoke không chứng minh D5 trên topology triển khai |
| HTTPS/DR VP-24 | Chưa có endpoint QA HTTPS/topology hoặc môi trường restore được giao | DevOps/Security cần bàn giao, không coi HTTP local/Secure=false là Pass |

Các owner trong bảng tiếp theo là **vai trò cần giao**, không phải xác nhận cá nhân đã nhận việc.

## VP-22 — còn thiếu trước D5

| Đầu vào | Hiện trạng / ảnh hưởng | Cần bàn giao / owner |
|---|---|---|
| Runner có version và hai workload | Chưa có runner D5 trong gói VP-01; HTTP/browser smoke không thay runner tải | QA/BE lưu runner transfer-target 20RPS×10phút và mixed-workload theo Test plan; warm-up/ramp/metrics |
| 50–100 customer synthetic | Hiện chỉ có 2 customer, 4 account; không đủ phân tán quota/user | BE/QA tạo fixture, đủ số dư/limit hợp lệ, account/usage/reset và opening-balance baseline |
| Auth/OTP và quota | Giữ quota thật: login10/IP/phút, transfer30/customer/phút, global120/subject/phút, OTP20/user/phút; không tắt limiter | QA tính phân bố user/IP, session warm-up, OTP binding và danh sách lỗi kỳ vọng trước chạy |
| Money/policy/audit ready | VP-07–12/16/18/20 chưa triển khai trong lượt này; seed20M/50M không chứng minh target default/ceiling | Owner từng VP cung cấp kết quả đúng revision trước chạy tải nghiệm thu |
| Sizing/observability/đối soát | Baseline local pool20/min5, PostgreSQL16; chưa có resource budget, collector latency/lock/outbox hoặc query đối soát toàn run | DevOps/BE/QA bàn giao allocation, runner ID, p95≤2s/p99≤5s/error ngoài kỳ vọng<1%, kiểm tiền/audit sau tải |

## VP-23 — câu hỏi còn mở, không tự quyết trong VP-01

| Lát phạm vi | Hiện trạng nguồn / câu hỏi cần chốt | Task chịu ảnh hưởng / owner |
|---|---|---|
| Auditor đọc profile / scope Operations | Seed/API/handoff hiện hạn chế profile Auditor; SRS/Security còn lệch. Không mở thêm permission từ fixture | VP-14/15/23/25; người điều hành phối hợp BA/Security/Identity/Admin |
| Nguồn targetUserId cho role admin | Không lấy user ID tổng hợp cố định làm nguồn production | VP-15/23; Admin/FE/BA |
| Account lifecycle | Chưa có transition/triggers/audit contract đủ cho tạo/khóa/mở khóa runtime. Account LOCKED trong VP-01 là seed DB riêng | VP-14/23; Account/BA. Alternative QA ghi Modules contract §16 |
| Passcode/FIDO/trusted credential | Chưa có enrollment/RP/origin/provider đầy đủ cho nghiệm thu; Compose hiện FIDO off | VP-23/24; Identity/Security, không suy từ OTP thành trusted-device đạt |
| Long lockout nếu còn Must | Cần đối chiếu nguồn và rule reset/unlock; không tự dùng lockout10phút để đóng mọi yêu cầu | VP-23/24; BA/Identity/Security |
| Retention/archive/legal hold/checkpoint | Thiếu runtime Must phải có task triển khai; câu hỏi UI tách riêng. Chưa có retention/hold/anchor contract để chạy purge | VP-19/23/24/25; Audit/BA/Security/DevOps, không chạy purge trong VP-01 |

DEC-AUDIT-001/002 đã chốt Fraud≥50M, ceiling50M/100M và default5M/20M ở mức yêu cầu. VP-01 không hỏi lại các con số, không coi runtime đã đổi: V21 vẫn LARGE_VALUE10M, canonical Limit ceiling/provisioning còn VP-10/11/16. E2E-SCOPE-01/A–C đầy đủ vẫn thuộc VP-23, bảng này chỉ bàn giao đầu vào đã đọc từ kế hoạch/audit.

## VP-24 — trước D4/HTTPS/DR

Cần endpoint HTTPS có certificate/trust, route SPA/API/proxy và forwarded-header trust đã cấu hình; artifact digest/config; quyền đọc secret/volume/backup controls theo vai trò; backup mới có timestamp và restore đích cô lập; cửa sổ vận hành và owner thật. Đo RTO≤30phút/RPO≤5phút, đối soát tiền/audit sau restore. SEC-CHK-01–08 và D4 cần ma trận riêng; không đóng bằng 6 actor login hoặc health.

Cookie quan sát được ở local: `DB_SESSION`, HttpOnly, SameSite=Strict, Path=/, Secure=false. Đây là cấu hình HTTP QA đã ghi manifest; phần Secure/TLS giữ Chưa chạy theo VP-24. Recovery và notification workers đã bật cờ thực trong container; restart/fencing và retry/outbox cần kịch bản VP-09/20 riêng, chưa được chứng minh bằng cờ.
