# Lệnh và kết quả nhóm 01

## QA và Chrome

- `docker compose -p banking-audit-group01-c1092cc --env-file <qa.env> -f compose.yaml -f compose.qa.yaml -f <compose.audit.yaml> up --no-build --wait --wait-timeout 130` dựng DB/OTP mailbox riêng. Image backend trùng ID nhóm 00, healthy và migration 26/26 đạt.
- `pnpm dev:api --port 5180 --strictPort` với `VITE_ENABLE_MOCKS=false`, `VITE_API_BASE_URL=/api/v1` và proxy BE QA `127.0.0.1:18090`.
- Harness Playwright chạy Chrome headless, port loopback, fixture tổng hợp và credential lấy từ môi trường QA. Luồng chính, luồng sai/khóa OTP, resend thật sau các khoảng cooldown, lock password và logout hai tab đều thực hiện xong. Exit 0 của harness có nghĩa đã thực hiện hết bước và xuất kết quả. Phán định nghiệp vụ dựa trên từng response và kết quả UI trong phiếu. [Chrome](../api/browser.json)
- Probe riêng kiểm entry trusted-device và đồng hồ browser, exit 0. OTP hết hạn trên UI dùng clock tua nhanh 301 giây để kiểm hiển thị. Lượt xác minh thực tế dùng đúng challenge sau khi TTL trên PostgreSQL QA đã trôi qua, BE trả 410, không cấp cookie và DB chuyển EXPIRED. [Trusted và UI](../api/trusted-and-expiry.json) · [Expiry thật](../api/otp-expiry-runtime.json)
- `docker exec -i banking-audit-group01-c1092cc-postgres-1 psql -X -U postgres -d digital_banking -v ON_ERROR_STOP=1` với transaction chỉ đọc. Đối chiếu trạng thái khóa, các bộ đếm số lần thử/gửi lại và audit action. [Kết quả SQL](../backend/qa-auth.txt)

## BE Testcontainers

```sh
bash ./gradlew --offline --no-daemon --max-workers=2 test \
  --tests '*IdentityAuthPostgreSqlIntegrationTest' \
  --tests '*IdentitySecurityIntegrationTest' \
  --tests '*DeviceMfaLoginHttpIntegrationTest' \
  --tests '*OtpChallengePostgreSqlIntegrationTest' \
  --tests '*OtpDeliveryPostgreSqlIntegrationTest' \
  --tests '*FidoLoginHttpIntegrationTest' \
  --tests '*PasscodeLoginServiceTest' \
  --tests '*IdentityOpenApiContractTest'
```

**Kết quả** · 178/179 đạt, exit 1, 9 phút 42 giây. [Tổng hợp từ JUnit](../backend/junit-summary.json)

| Phần | Quan sát |
|---|---|
| Timeout phiên ở BE | `id03_t05_idleExpiredSessionRejectedWithoutRevival` và `id03_t06_t08_absoluteExpiredSessionRejectedWithoutExtension` đạt bằng fixture của test. |
| CSRF và logout ở BE | `id04_csrf10_sessionRotationInvalidatesOldProofOnlyForItsSession` và `id04_csrf05_validCsrfLogoutRevokesSessionAndTokenDies` đạt. |
| OTP | Ca hết hạn và quá số lần thử trong `DeviceMfaLoginHttpIntegrationTest` đạt. `OtpChallengePostgreSqlIntegrationTest` 22/22 và `OtpDeliveryPostgreSqlIntegrationTest` 23/23 đạt. |
| FIDO và passcode | BE FIDO HTTP fixtures 33/33 đạt, gồm fallback password + OTP. Passcode service 2/2 đạt cho hành vi fail-closed. Kết quả này chứng minh phạm vi fixture BE. |
| Lỗi còn lại | `gatewayFailureCannotIssueSessionOrAuthorizeCapturedUndeliveredProof` đã qua assert login trả 503 khi gateway hỏng. Khi thử verify mã chưa gửi ở dòng 448, test kỳ vọng 503 và nhận 409. BE vẫn trả lỗi từ chối. Fixture dừng tại assert và chưa đi tiếp các assertion sau dòng này. [Ca test](../../../../../../digitalbanking-backend/src/test/java/com/simulatedbank/banking/identity/DeviceMfaLoginHttpIntegrationTest.java#L448) |
