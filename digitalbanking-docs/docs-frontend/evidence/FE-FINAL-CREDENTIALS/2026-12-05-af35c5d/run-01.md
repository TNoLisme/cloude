# FE-FINAL-CREDENTIALS — triển khai theo quyền DEC-FINAL-001

05/12/2026. Base af35c5d cộng source hashes trong FINAL-FIX; không gán lượt chạy cho commit sạch chưa tồn tại tại thời điểm kiểm. Trạng thái: Đạt kiểm chứng kỹ thuật trong phạm vi dưới đây.

Nguồn: FE README/tracker; FE-01; FE-ARCH/SEC/UI; AUTH-LOGIN; SRS FR-002/003, AC-002, FET-02/13; DEC-FINAL-002 và Modules FINAL extensions.

Đầu ra: WebAuthn UV login, enrollment recent MFA/CSRF, danh sách credential thuộc actor và revoke; password+OTP fallback; chỉ public deviceRef được giữ như preference. Không mock credential positive ở runtime; Chrome QA dùng virtual authenticator thật và API/PostgreSQL.

`corepack pnpm check` đạt cả6 gate, 275/275 test trong46 file. Browser Chrome158 đạt15/15 kiểm tra tính năng mới: enrollment/signed login, focus/Escape, cross-owner deny, revoke session, password+OTP fallback, default backfill/activation và legal hold maker–checker/OTP/apply/release. 16 luồng hồi quy đạt qua lượt chính14 Pass và2 lượt kiểm lại Pass trên cùng source/JAR; không xóa các lượt đỏ.

[Báo cáo và giới hạn](../../../../integration-e2e-audit/evidence/FINAL-FIX/2026-12-05-140548/run.md), [15 kiểm tra và network](../../../../integration-e2e-audit/evidence/FINAL-FIX/2026-12-05-140548/new-features-03/observations/result.json), [ảnh credential](../../../../integration-e2e-audit/evidence/FINAL-FIX/2026-12-05-140548/new-features-03/observations/trusted-device.png), [full FE gate](../../../../integration-e2e-audit/evidence/FINAL-FIX/2026-12-05-140548/frontend-full-03/summary.json).

Không có human sign-off hoặc merge approval. QA localhost không chứng minh cloud/KMS/AI live; FIDO cần RP/origin đúng môi trường. Các backlog ngoài phạm vi FINAL-FIX giữ trạng thái riêng.
