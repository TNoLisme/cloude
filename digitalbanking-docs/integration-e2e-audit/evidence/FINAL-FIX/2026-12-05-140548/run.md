# FINAL-FIX — Kịch bản16, High C3 và ba lifecycle còn mở

05/12/2026 · nhánh `audit-E2E` · worktree `cloude-audit-E2E`. Quyền quyết định từ yêu cầu người điều hành trong chat; DEC-FINAL-001–004. Không có push/merge, human sign-off hoặc nghiệm thu toàn sản phẩm trong task này.

## Kết quả kỹ thuật

| Kiểm tra | Kết quả / bằng chứng |
|---|---|
| Full backend Java21 + PostgreSQL | **2.499/2.499 Pass, 220 suite, 0 skip**, exit0 · [summary](backend-full-03/summary.json), [JUnit đã loại stdout/secret](backend-full-03/junit/) |
| Frontend đủ6 gate | **275/275 Pass, 46 file**, lint/typecheck/api:check/format:check/test/build đều exit0 · [summary](frontend-full-03/summary.json), [gate output](frontend-full-03/gate-output.txt) |
| Browser feature mới | **15/15 Pass**, Chrome158, API/PostgreSQL/providers thật, MSW tắt · [run](new-features-03/run.json), [checks/network](new-features-03/observations/result.json) |
| 16 hồi quy hiện có | **16/16 luồng đã đạt**, gồm14 Pass lượt chính và2 Pass kiểm lại trên cùng source/JAR. Transfer đủ22 assertion; cutover đạt. Giữ nguyên timeout/failure ban đầu · [lượt chính](final-journeys-03/journeys.json), [hai ca kiểm lại](final-retries-01/journeys.json) |
| Provenance / secrets / cleanup | **9/9 kiểm tra Pass** bằng [validator](../../../vu%20phuong/qa/vp26/validate.py): [1.001 input cố định](final-gate-inputs.json), cùng JAR, không lộ giá trị QA riêng trong text artifacts và cleanup các stack browser exit0 · [kết quả](validation.json). |

Source được kiểm là base `af35c5d` cộng đúng file/hash trong `final-gate-inputs.json`, không gọi dirty tree là commit sạch. JAR cuối SHA256 `9b4311d15b30919f82d8bae727696044c0c0213067c352dc15fba903207939f0`; mọi browser gate cuối dùng cùng JAR. SHA/runtime trong evidence được giữ nguyên thời điểm chạy.

Đã lưu API/provider tại `7cfcd1c` và UI tại `f4fa137`; [đối chiếu commit](committed-inputs.json) xác nhận đủ1.001 input của `f4fa137` khớp frozen hashes. Commit được tạo sau gate, không đổi lịch sử bằng chứng thành đã chạy runtime ở commit mới. [Kiểm tra cleanup](workspace-cleanup.json) xác nhận không còn38 compose project QA riêng hoặc listener frontend5189; giữ data volume và container có trước.

## Kịch bản16 / R25-01 — High

Đã sửa `SecurityAccessDeniedAuditor.durableTarget`: CUSTOMER POST `/admin/limits`, `/admin/roles`; OPERATIONS không CHECKER POST hai đường approve đều giữ403/AUTH_FORBIDDEN và có đúng một `SECURITY_ACCESS_DENIED/REJECTED` C3 độc lập theo correlation. GET control chứng minh wiring Audit khỏe. Khi publisher/Audit lỗi, vẫn giữ403 và có metric/log fallback. Đã bổ sung mapping/guard C3 cho các route quản trị mới.

Bản sửa C3 được lưu tại `af35c5d`; [ca đỏ trước sửa](c3-red.log), [targeted](c3-targeted.json), [kiểm API/Audit lúc đầu](c3-journeys/journeys.json), [kịch bản16 cuối](final-journeys-03/admin-denials/observations/result.json). Full gate cuối bao gồm fault injection, HTTP/PostgreSQL và các vector mới.

## Trusted-device / native PIN / sinh trắc / FIDO

Có enrollment recent MFA, ceremony2 phút bind user/session, WebAuthn UV/RP/origin kiểm bằng Yubico, owner list/revoke, trust30 ngày, counter và uniqueness. Raw PIN legacy vẫn fail-closed; native PIN/sinh trắc thuộc OS/authenticator, không gửi/lưu bí mật ký ở browser. Revoke đồng thời hủy session gắn device và ghi C2; expiry chặn login mới, không hủy phiên độc lập. Credential hiệu lực được ưu tiên trước100 lịch sử để chủ sở hữu vẫn quản lý được.

Chrome dùng authenticator ảo CDP sinh khóa/ký thật; không mock verifier hoặc enroll credential bằng SQL để chứng minh positive flow. Đã kiểm signed login, cross-owner403, revoke→session401, password+OTP fallback, focus sau async và Escape. PostgreSQL kiểm origin/UV/replay/expiry/fresh MFA, duplicate ID khác chủ và C2 rollback. [Ảnh thiết bị](new-features-03/observations/trusted-device.png). [Ca đỏ lịch sử che credential](active-device-red/summary.json); gate cuối kiểm lại ca này thành công.

## Hạn mức mặc định

V28 có immutable SYSTEM policy v1 CUSTOMER5M/lệnh–20M/ngày; row có FK provenance, maker/checker/approval null, không giả actor. Customer create ACTIVE/activate JOIN với default+C2; activation yêu cầu ADMIN/CUSTOMER_MANAGE + MFA mới. Discretionary changes vẫn maker–checker/trần50M/100M.

Backfill preview/apply bounded100, từng customer transaction, chung guard với Limit, bỏ mọi history CUSTOMER, giữ ACCOUNT config và usage. Fault Audit rollback; concurrency tạo đúng một default/C2. Chrome kiểm **runtime banking_app** preview/apply cho legacy customer và activate+default nguyên tử; PostgreSQL kiểm money boundary5M+0,01 không tạo intent. Không chạy backfill dữ liệu production.

## Retention / archive / legal hold

V30 triển khai typed RETENTION_HOLD qua canonical Admin approval/idempotency/OTP, checker độc lập, version/scope binding và C2 rollback cả proof/approval/hold. Chrome đã đặt, duyệt và gỡ bằng OTP thật qua SMS mailbox QA; maker không có nút tự duyệt, server vẫn kiểm. [Ảnh APPLIED](new-features-03/observations/legal-hold-applied.png).

Policy của dự án: giữ nguồn tối thiểu5 năm theo lịch, archive audit copy sau4 năm theo lịch, **không cung cấp purge runtime**. Mọi ACTIVE hold chặn toàn bộ archive để bảo toàn dư; chưa giả định scope resolver liên module. Archive prefix≤1000/32MiB, AES-256-GCM, manifest HMAC-SHA256/independent keys, read-back trước immutable checkpoint+C2. PostgreSQL/real filesystem kiểm tamper, giữ chain/nguồn, C2 failure không commit checkpoint và retry được. Không coi copy checkpoint là purge anchor khi nguồn vẫn còn nguyên.

## Lượt đỏ và sửa harness

- Full BE01:2.395 Pass/93 Fail. Các nguyên nhân: test cleanup cascade chạm legal_hold immutable, Customer fixture chưa dọn default FK, module-off context mới thiếu conditional, oracle còn đóng RETENTION_HOLD/phiên bản/permission cũ. Các oracle schema cập nhật theo V28–V30 và contract; guard sản phẩm không bị nới. [summary](backend-full-01/summary.json).
- Regression02/03 giữ các ca đỏ: identity/retention/default/security đã xanh; fixture approval ID cần restart identity sau DELETE và test upgrade phải đếm đúng migration delta. Expired FIDO giữ401 AUTH_INVALID_CREDENTIALS theo anti-enumeration, không đổi runtime thành403 chỉ để khớp oracle viết mới. [regression02](regression-02/summary.json), [regression03](regression-03/summary.json).
- FE01:270/272, hai assert version1.2.0 cũ sau contract1.3.0; FE02 và gate cuối đều275/275. Không bỏ kiểm contract.
- Browser feature01 tìm thấy mất focus sau async/native operation; đã sửa trả focus, thêm kiểm Escape. Feature02 qua7 kiểm native rồi timeout vì runner chờ `/staff` thay vì route thật `/staff/approvals`; đã sửa predicate route, không sửa quyền/flow. [feature01](new-features-01/observations/result.json), [feature02](new-features-02/observations/result.json).
- Role runner từng đọc response sau navigation; body được đọc ngay tại response event. Audit runner cũ đã được sửa chờ đúng filter query từ đầu. Giữ status/OTP/idempotency/ownership/money/audit assertions.
- Transfer có timeout ở bước tra cứu sau404 trong lượt chính; bổ sung chờ lỗi404 render và chọn lại tab foreground trước tương tác. Cutover system Chrome treo ở khởi tạo context, chưa có API activity. Hai ca kiểm lại dùng browser executable đúng revision của Playwright1.62.1, có [tooling/version/hash](browser-tooling.json); không tăng timeout hoặc thay bằng mock. Giữ cả kết quả Fail, không suy mọi timeout thành lỗi nghiệp vụ hay đã xác định nguyên nhân duy nhất.
- Folder `active-device-green` là lượt thực tế vẫn Fail do lệnh sai working directory khiến Gradle dùng class cũ; tên folder không được tính là Pass. Gate cuối compile source đã sửa và ca cùng tên Pass. Không xóa lượt này để che dấu lỗi vận hành.

## Tài liệu và giới hạn

[Quyết định/API/DB/security/deployment/runbook tổng](../../../../docs-common/design/FINAL-2026-12-05.md), [self-review năm trục](review.md). Đã đồng bộ BRD/SRS, error catalog/OpenAPI1.3, Modules contract, BE Identity/Customer/Limit/Admin/Audit, FE feature/design/tracker/evidence và VP-23C/E/F. Người điều hành ủy quyền chính sách; không ghi chữ ký BA/Security/DevOps riêng.

FIDO cần bật flag và RP/origin đúng môi trường; archive cần dedicated keys và external volume0700 theo runbook, job opt-in. QA localhost/filesystem không chứng minh cloud/KMS/object lock/AI live. Không chạy lại SIGKILL/HTTPS-DR/load600s của VP-25 ở revision mới, nên không dùng kết quả cũ làm gate mới.

Account status lifecycle/C2, staff/Auditor search/target directory, CCCD/anonymous audit format và các phạm vi VP-23 ngoài C/E/F vẫn theo backlog cũ. Medium worker batch50 chưa thuộc lần sửa High này; scheduled caller processBatch(1) không chứng minh mất10/50 SMS. **Đóng lát kỹ thuật được giao không đồng nghĩa toàn sản phẩm đã được nghiệm thu/phát hành.**
