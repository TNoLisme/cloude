# Kết quả triển khai passcode — 30/11/2026

**Đang kiểm chứng, chưa đóng task hoặc merge.** Nền `codex/fe-be-v1-integration@c1092cc`, có thay đổi chưa commit của nhiều task trước đó. Phiếu chi tiết/lệnh/lỗi và quyết định nguồn chat ở [run-01](run-01.md). Không ghi owner BE/Security đã review độc lập hoặc user đã duyệt UI cuối.

## Phạm vi đã chốt và đã có source

PC-D01: DB_DEVICE HttpOnly, proof ngẫu nhiên256 bit, hash ở BE, hiệu lực tuyệt đối30 ngày; lifecycle cần phiên password+OTP và OTP mới. PC-D02: ưu tiên PASSCODE trên thiết bị đã đăng ký khi BE yêu cầu step-up, có OTP fallback có kiểm soát. PC-D03: mở rộng additive v1, không đổi runtime sang draftv2. Chốt bổ sung: SENSITIVE_ACTION ở API/shared helper; màn phê duyệt staff v1 vẫn chỉ đọc, không mở duyệt/từ chối.

| Luồng | Đã triển khai | Bằng chứng hiện có |
|---|---|---|
| Đăng ký thiết bị/passcode | Fresh OTP riêng, cookie/hash/expiry/version, kiểm session OTP và CSRF | HTTP+PostgreSQL; API QA banking_app; browser đã mở màn bảo mật, chưa tạo credential mới |
| Login nhanh | Đúng proof+passcode mới cấp session, thiếu/foreign/expired/revoked proof bị từ chối; lockout/rate limit/audit | HTTP+PostgreSQL và API QA; browser positive còn mở |
| Password login | Vẫn OTP; không bỏ OTP chỉ vì metadata/trusted flag | Regression và browser QA password→OTP→customer |
| Đặt lại passcode | Fresh OTP; thu hồi mọi đăng ký cũ và session passcode, đăng ký hiện tại mới | HTTP+PostgreSQL; browser còn mở |
| Quên thiết bị/logout | Thu hồi proof và session đúng device; logout thường giữ đăng ký | HTTP+PostgreSQL và API QA; browser còn mở |
| Transfer PASSCODE | Verify challenge rồi retry cùng key/body, không thêm PIN cho mọi transfer | API QA transfer tổng hợp COMPLETED và replay cùng reference; FE controller tests |
| Fallback OTP | Cùng challenge, không reset budget hoặc gia hạn expiry | HTTP+PostgreSQL, API QA verifyOTP; FE controller/helper tests |
| Sensitive action | Port/API/shared helper kiểm purpose/hash/key/device/version, consume một lần | PostgreSQL HTTP consumer test và FE SENSITIVE_ACTION tests; không tự mở action approval UI |

## Thay đổi để BE/Security nắm được

- OpenAPI v1 **1.3.0**, tổng36 operations: thêm device context/list, begin/complete lifecycle, đổi challenge sang OTP. Giữ schema login passcode cũ, business DTO, threshold, ledger và RBAC.
- V27 thêm proof/version/expiry, session authentication_method, challenge device version và operation gắn user/session. V28 làm chặt CHECK NULL; không sửa V27 sau khi đã áp QA. Phiên cũ UNKNOWN phải password+OTP lại để quản lý credential.
- Mutation/consume/credential audit cùng transaction; Argon2 ngoài khóa rồi recheck live proof/version/expiry/user dưới khóa; lockout counter commit trước trả lỗi. Audit C2 lifecycle/login fail closed; C3 lockout sau commit. Secret không lưu FE storage/query cache, log hoặc JSON response.
- Feature mặc định tắt. QA bật bằng override riêng; production yêu cầu Secure, HTTP chỉ có override local/test/qa rõ ràng. QA localhost không chứng minh HTTPS production hoặc nhiều instance.

[Handoff BE](../../../../docs-backend/workofteam/passcode-2026-11-30-handoff.md), [Handoff Security](../../../../docs-common/design/passcode-security-2026-11-30-handoff.md), [kế hoạch](../../../management/21-passcode-implementation-plan.md), [OpenAPI](../../../../openapi/digital-banking-v1.yaml).

## Kiểm tra đã chạy

- FE Vitest full: **45 files, 275/275 đạt**. Sau làm rõ nhãn reset/revoke, component passcode riêng **5/5 đạt**. TypeScript, lint, API generated v1/v2, format và production build cuối đã đạt; build còn cảnh báo chunk lớn/zod annotation, không giấu bằng cách đổi cấu hình.
- BE acceptance: **745/745 đạt**, bao gồm toàn Identity, migration liên quan, MVC context/error, kiến trúc module chung và customer read. [Snapshot](backend-acceptance-summary.json). Sau sửa cookie tùy chọn hỏng, lượt cuối **72/72 đạt** (15 passcode HTTP/PostgreSQL, 2 Secure startup, 27 password/device MFA, 28 passcode-history). [Snapshot source cuối](backend-proof-final-summary.json). Các trường hợp gồm binding user/session/purpose/hash/key, expiry sau VERIFIED, audit rollback, re-enrollment, lockout/alert, revoke trong lúc Argon verify và fallback password/OTP khi cookie hỏng.
- API QA thực: `node scripts/qa-passcode-smoke.mjs` đạt trên runtimeV27, role banking_app. Một transfer tổng hợp10000001.00VND qa-sender→qa-receiver, reference `TXN42332578X0K4IKDZJGZ7`; replay cùng key/body trả cùng reference. Fallback thử với intent thứ2 nhưng **không submit transfer thứ2**. Device riêng script đã được thu hồi và logout. QA sau đó đã nâng V28.
- Full BE `gradlew.bat check`: **2446 tests, 78 failures**, 22m6s. [Snapshot từng suite](backend-full-check-summary.json). Nhóm từng có29 failures đã được kiểm lại trong acceptance745 bài và đạt; **49 failures trong8 suites ở snapshot cũ chưa được sửa/retest trong task này**. [Danh sách cần xử lý](regression-open-items.md). Không tuyên bố full check đạt. Ví dụ vi phạm TransferRuntimeConfiguration→LedgerPostingConfiguration đã có ở HEADc1092cc; fixture Limit lấy user1 trúng `__fraud_rule_bootstrap__` từ V21. Không sửa quyền/nghiệp vụ để làm xanh các test này.

## Phần còn mở để đóng task

1. Xử lý regression bắt buộc còn mở ở [8 suites](regression-open-items.md) trước nghiệm thu/merge toàn repo; không lấy745/72 subset thay full check.
2. Browser lifecycle: người dùng tự nhập/đặt credential mới theo quy tắc công cụ, sau đó kiểm login nhanh, reload/logout, đặt lại/quên thiết bị và transfer PASSCODE/fallback qua UI. API tests không thay bằng chứng browser.
3. Review UI và review BE/Security độc lập, HTTPS/cookie môi trường đích và các mốc merge riêng. FIDO enrollment/provider, register/recovery công khai không nằm trong phần passcode đã chốt; FE-01-02/GAP-04 toàn bộ vẫn mở.

Không commit/push/merge trong lượt triển khai này; giữ nguyên thay đổi của các task trước trong working tree.

## Browser hiện tại

Đã kiểm bản QA5178 bằng phiên password+OTP, reload và mở bước REGISTER. Form có OTP mới, countdown, hai ô passcode/nhập lại và nút xác nhận; hai ô passcode chưa được agent nhập. Đã sửa/lặp kiểm ảnh icon mắt của Ant Design, build cuối đạt. [Ảnh màn bảo mật](passcode-settings-qa.jpg), [ảnh bước đăng ký](passcode-enrollment-qa.jpg). Bước tạo credential thực tế trên browser dành cho người dùng tự nhập và submit, sau đó mới kiểm tiếp; không ghi đã đạt trước thao tác. Responsive/mobile và HTTPS mới chưa được kiểm.
