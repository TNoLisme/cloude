# VP-23 · Đầu việc theo quyết định và tiêu chí kiểm chứng

Nguồn và phát hiện của lượt này nằm trong [phiếu VP-23](../../evidence/VP-23/2026-12-04-233459-bfbaae3/run.md). Các owner dưới đây là vai trò chịu trách nhiệm theo checklist và tài liệu. Trạng thái Bị chặn chỉ áp dụng cho phần phụ thuộc tương ứng.

## VP-23A · Phạm vi tra cứu staff và Auditor

**Owner:** BA/Security + Customer/FE. **Mức:** FR-049/AC-024 Must. **Đầu vào còn thiếu:** xác nhận giải quyết mâu thuẫn quyền giữa SRS §§4.2/8 và DEC-INT-008/API §3.6.

- [ ] Chốt quyền hồ sơ đã che của Auditor theo đúng endpoint exact-ID. Operations/Admin tiếp tục trên phạm vi single-bank được duyệt. Search theo số điện thoại theo OI-API-08/DEC-CUS-008 cần chốt riêng về mục đích và quyền.
- [ ] Đồng bộ RBAC, API, docs-common và FE. Kiểm Chrome và DB audit cho hồ sơ/quyền đọc, account, 403/404 và masking. Kiểm staff role không mở write hoặc full PII.

## VP-23B · Nguồn staff cho form đổi vai trò

**Owner:** Admin/Identity + Security/FE. **Mức:** FR-050/051, AC-028 và FET-12/13. **Đầu vào còn thiếu:** quyết định OI-API-18 về danh bạ/lookup hoặc nguồn User ID đã cấp.

- [ ] Chốt nguồn target hợp lệ trước khi tích hợp form production. Ràng buộc entry với quyền quản lý role và scope staff, thêm contract provider theo Modules §13 nếu cần mở lookup.
- [ ] Kiểm target thuộc scope, không tự sửa quyền, CHECKER khác maker, cả approve/reject và thu hồi session. Chạy FET-12/13 với cùng nguồn target được bàn giao thực tế.

## VP-23C · Provision và đăng nhập bằng thiết bị tin cậy

**Owner:** Identity + Security/FE. **Mức:** FR-002/003 và AC-002 Must. **Đầu vào còn thiếu:** cơ chế đăng ký/thu hồi và device proof cho passcode, origin/RP ID và provision credential cho FIDO. DEC-ID-008/009/010 xác định ranh giới hiện hành.

- [ ] Chốt chính sách đăng ký, thu hồi, thời hạn tin cậy, user verification và giao diện xác thực. Áp dụng allowlist RP/origin đã duyệt.
- [ ] Chạy browser/WebAuthn và HTTP thật: enroll → đăng nhập dương tính → revoked/expiry/fallback → OTP. Kiểm trusted metadata đơn lẻ luôn bị từ chối và không cấp session bất hợp lệ.

## VP-23D · Lifecycle trạng thái Account và audit

**Owner:** Account + Audit/BA/Security. **Mức:** kiểm trạng thái nguồn/đích đã có theo FR-012/015. Ghi C2 cho hành động đổi trạng thái theo FR-035 Must. **Đầu vào còn thiếu:** ACC-DR-12/OQ-ACC-07, ma trận transition, nguồn trigger và người có quyền.

- [ ] Chốt transition giữa ACTIVE, LOCKED, CLOSED, actor/maker–checker khi áp dụng, idempotency và khóa đồng thời với T2. ACCOUNT_STATUS_CHANGED hiện có trong catalog Audit design. Đồng bộ payload, caller và contract sở hữu.
- [ ] Kiểm mọi transition được phép/bị từ chối, rollback cùng C2 khi ghi audit lỗi, cập nhật đồng thời với transfer và tiền không đổi trong các thao tác trạng thái.

## VP-23E · Retention, archive, legal hold và manifest

**Owner:** Audit/Admin + DB/BA/Security/DevOps. **Mức:** FR-053, NFR-022/031 và AC-029 Must. **Nguồn đã chốt:** giữ tối thiểu 5 năm, archive sau 4 năm, active hold ưu tiên, checkpoint trước purge, anchor bên ngoài DB. **Đầu vào còn thiếu:** cách scope resolver dùng mapping liên module, luồng place/release đã duyệt, kho archive/secret ký và contract vận hành.

- [ ] Bổ sung schema retention_policy, legal_hold, audit_chain_checkpoint và scope projection theo DB design. Giữ quyền append-only hiện hành đối với app role.
- [ ] Kiểm job archive/hold với hai fixture quá hạn, một thuộc hold. Kiểm integrity, checkpoint/anchor ngoài DB và race với release. Kiểm thất bại ghi audit rollback và quyền approver. Các tác vụ xóa chỉ chạy trên PostgreSQL dùng một lần theo BE-AUD-03 với chính sách đã duyệt.
- [ ] Chốt riêng vận hành/UI OI-API-07. Đối chiếu manifest độc lập OI-AUD-12 với DEC-INT-025 và edge/CORS. Kiểm key ID, signature, range/hash và mismatch reject qua browser hoặc runner đọc độc lập theo scope được duyệt.

## VP-23F · Cấp CUSTOMER lần đầu và backfill

**Owner:** Limit + Customer/DB/Audit. **Mức:** FR-016/031 và AC-017. **Đầu vào còn thiếu:** caller lifecycle và quyền chạy backfill/activation đã duyệt theo [VP-11](VP-11.md). Chính sách default 5M/20M và trần 50M/100M đã chốt.

- [ ] Chốt cách cấp durable trước khi cho phép chuyển tiền, audit/provenance và guard trong cùng transaction. Chốt preview/backfill chỉ hồ sơ thiếu data, chống chạy lại/race, kiểm rollback và tránh ghi đè cấu hình đã duyệt.
- [ ] Kiểm customer mới và cũ qua API thật, version/no-overlap, C2 và ledger không phát sinh ngoài policy. Giữ bằng chứng maker–checker QA của VP-11 làm baseline.

## VP-23G · Phạm vi inbox và kênh ngoài SMS

**Owner:** BA/FE + Notification. **Đầu vào còn thiếu:** GAP-10 chưa có contract inbox/kênh bổ sung. SMS của VP-20 đã kiểm riêng.

- [ ] Chốt kênh nào nằm trong phạm vi và việc cần UI inbox hay vận hành thuần BE. Chốt route, quyền người nhận, metadata/masking và acceptance trước khi thêm UI/provider.
- [ ] Chạy đúng mailbox hoặc adapter thật cho kênh được chọn, kiểm actor isolation, timeout/retry và transfer vẫn giữ terminal.


## Cập nhật FINAL 05/12/2026

Người điều hành ủy quyền chốt giải pháp cho VP-23C/E/F trong chat; quyết định DEC-FINAL-001–004, contract [[digitalbanking-docs/docs-common/design/FINAL-2026-12-05.md]]. Đã triển khai native WebAuthn enrollment/login/revoke/expiry; durable SYSTEM default/create/activate/backfill; canonical OTP maker–checker hold và encrypted archive copy (không purge). Kết quả kỹ thuật revision mới tại [[digitalbanking-docs/integration-e2e-audit/evidence/FINAL-FIX/2026-12-05-140548/run.md]]; không sửa kết quả audit lịch sử hoặc suy ra human sign-off/cloud acceptance. A/B/D/G và các phạm vi khác không tự được đóng bởi thay đổi này.


## GO-LIVE final — frozen application f06c50a

Các checklist/đầu vào còn thiếu phía trên là snapshot lịch sử; trạng thái hiện hành dưới đây thay thế phần open của A–G theo quyền người điều hành05/12, giữ nguyên các báo cáo cũ. Không giả sign-off con người.

| Mục | Kết quả hiện hành | Nguồn |
|---|---|---|
| A Auditor/staff scope | Đã chốt/sửa/kiểm masked exact-ID theo SRS | DEC-GOLIVE-002; final reads/RBAC |
| B Staff target production | Directory thật, scoped Admin/ROLE_MANAGE, không self/customer/PII | final roles +PG directory tests |
| C Trusted device/FIDO | Enrollment/signed login/revoke/owner/fallback thật | final-feature-lifecycle15checks +fullBE |
| D Account lifecycle | Canonical approval/OTP/version/balance-lock/C2 rollback | final-customer-account9checks +fullBE |
| E Retention/hold | Policy/schema/archive/checkpoint/anchor; OTP maker/checker place/release; không purge production | final-feature-lifecycle/fullBE/DR |
| F Defaults/lifecycle | Durable5M/20M, activation/backfill/provenance/rollback | final-feature-lifecycle/fullBE |
| G Kênh thông báo | SMS simulated được kiểm; inbox/email hoãn Should rõ ràng | DEC-GOLIVE-006; final notifications/slow probe |

Báo cáo và toàn bộ matrix: [GO-LIVE](../../evidence/GO-LIVE/2026-12-05-163222/run.md). Không có Must còn chờ quyết định kỹ thuật ngoài cloud/AI trong các mục này.
