# Phiếu chạy M5 / run-05 — lỗi đăng nhập qua origin QA

## 1. Định danh và đầu vào

- Ngày28/11/2026 Asia/Bangkok; Codex; nhánh codex/fe-be-v1-integration, nền b368888, working tree dirty chứa M4/GAP02/09/M5 chưa commit. Không gán kết quả cho HEAD.
- User báo “vẫn lỗi”, ảnh username qa-sender, mã hỗ trợ9af94bcb-a8b6-4278-86ba-3abe43decf5a. Phạm vi: tìm/sửa lỗi đăng nhập QA5176 để test thủ công; không đổi hợp đồng hoặc quyền nghiệp vụ.
- Đã đọc README FE, tracker M5, roadmap/lifecycle/template từ lượt hiện hành, feature FE-01, standards auth/security, design AUTH-LOGIN, common Security CORS/session, Vite proxy và BE SecurityFilterChainConfig. Contract OpenAPI1.2.0 `/api/v1`, DB_SESSION và LOGIN_NEW_DEVICE.

## 2. Kiểm tra sẵn sàng

Common Security yêu cầu allowlist origin cụ thể; compose default chỉ localhost5173/httpslocalhost8443, FE QA đang127.0.0.1:5176. Đây là cấu hình môi trường QA được phép sửa trong phạm vi xử lý lỗi; không wildcard/tắt CORS/CSRF hoặc sửa password/routing/API. Không có quyết định nghiệp vụ mới cần đoán.

## 3. Thay đổi

Thêm APP_CORS_ALLOWED_ORIGINS trong backend `.env` ignored của project riêng banking-qa-m5, giữ defaults và thêm duy nhất http://127.0.0.1:5176. Recreate backend QA để áp dụng; giữ DB/data/credential disposable. Không sửa code BE/FE hoặc schema. Không áp lên production hay stack DB khác.

## 4. Đối chiếu

| Kiểm tra | Expected / Actual | Kết quả |
|---|---|---|
| Tra mã hỗ trợ bằng docker logs project QA | POST403 AUTH_FORBIDDEN, routeUNMATCHED, latency1ms; đúng correlation ảnh user | Tái hiện được rejection trước controller |
| Node22 fetch qua Vite5176, Origin127.0.0.1:5176 | Trước sửa403 AUTH_FORBIDDEN | Fail trước sửa |
| Cùng credential, Originlocalhost5173 | Trước sửa202 AUTH_CHALLENGE_REQUIRED/LOGIN_NEW_DEVICE | Pass đối chứng, không kết luận sai mật khẩu |
| Compose QA up `--no-deps --wait backend` | Recreate đúng backend banking-qa-m5, healthy exit0; không recreate postgres/SMS | Pass |
| Node22 HTTP qua Vite5176 có Origin127.0.0.1:5176 | Login202 LOGIN_NEW_DEVICE, OTPverify200, DB_SESSION/session200 và CSRF có giá trị, accounts200, logout204 với CSRF | Pass |
| Negative origin http://untrusted.example (request vẫn gửi loopback QA) | GETsession403, không nới wildcard | Pass |
| git check-ignore .env | `.env` ignored, không ghi credential vào repo | Pass |

Không in credential/OTP/cookie trong phiếu. Đây là kiểm HTTP có Origin qua proxy, không phải browser E2E. M5 stress BE/browser gate vẫn riêng theo run-04.

## 5. Tài liệu/review

Đồng bộ guide local, integration log/issues và tracker khi xác minh xong. Không đổi design vì UI giữ nguyên. Không commit/push/merge hoặc tự đóng M5. API login202 chỉ chứng minh vào challenge, chưa chứng minh toàn bộ OTP/session/browser.

## 6. Kết quả lần chạy

Đã sửa và kiểm chứng lỗi cấu hình origin QA; user có thể reload5176/login lại với credential cũ và lấy OTP mới. Không coi đây là browser E2E hoặc đóng M5; stress BE và browser/review còn theo run-04. Không có thay đổi application code hoặc contract, không cần chạy lại suite FE vì chỉ env local. Guide/tracker/log/issues được ghi cùng lượt; chưa commit/push/merge.
