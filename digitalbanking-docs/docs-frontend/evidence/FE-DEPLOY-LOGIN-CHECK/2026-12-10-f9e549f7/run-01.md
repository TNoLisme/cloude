# Phiếu FE-DEPLOY-LOGIN-CHECK / run-01 — 10/12/2026

## 1. Định danh và đầu vào

| Trường | Giá trị |
|---|---|
| Thực hiện | Codex / 10/12/2026 Asia/Bangkok |
| Nguồn yêu cầu | Chat: “giờ tôi đăng nhập trên môi trường deploy như thế nào” |
| FE SHA / working tree | Local integrationf9e549f7; docs/evidence của lượt release còn dirty, application không sửa |
| Môi trường / contract | Audit merge1f117d62, OpenAPIv1.9.0; FE đã syncS3/CloudFront, ECR đã publish; user giao EC2 cho quản trị |
| Mức chứng minh | Đọc source/docs và metadata deploy; chưa kiểm runtime hosted vì chưa có URL |
| Nguồn đã đọc | FE README/tracker/guides handover, auth UI/AuthApiApp, backend application.yml/.env.example, cloud release/secrets, local QA password/OTP helpers, release receipt trước |

## 2. Kiểm tra sẵn sàng

Repo Actions Variables hiện chỉ có AWS_REGION, CLOUDFRONT_DISTRIBUTION_ID, ECR_REPOSITORY, S3_BUCKET_NAME; không có public FE URL/domain. Không suy diễn CloudFront hostname từ distribution ID. Đã hỏi user URL trang deploy, không yêu cầu mật khẩu/OTP trong chat.

Không có tài khoản/mật khẩu Cloud đã được bàn giao trong context. QA helpers chỉ đọc credential local build/advisory-qa/credentials.clixml và lấy OTP từ localhost18084; không đọc/decrypt credential file và không dùng các fixture đó như tài khoản Cloud. Kênh OTP thực tế và dữ liệu người dùng thuộc BE/DB đang deploy, cần môi trường/owner xác nhận.

## 3. Thực hiện

Đọc form production auth: Tên đăng nhập + Mật khẩu, dùng /api/v1 cùng origin; challenge/OTP khi BE yêu cầu. Không gửi thử login, không provision user/reset password/seed hoặc thay BE/config. Chờ URL để kiểm tra read-only FE/API routing nếu người dùng cung cấp.

## 4. Đối chiếu hoàn thành

| Hạng mục | Actual |
|---|---|
| Hướng dẫn UI login | Có label/source; dùng tài khoản DB deploy và kênh OTP của môi trường |
| Public URL | Chưa có trong docs/Actions variables, đã hỏi user |
| Tài khoản Cloud / OTP | Chưa được xác nhận, không dùng credential local để đoán |
| Hosted FE/API health/login | Chưa chạy; không có request credential hoặc mutation |

## 5. Tài liệu và review

Phiếu ghi mức read-only; không thay design/API/permission hoặc trạng thái nghiệm thu task nguồn. Kết quả release trước giữ nguyên phạm vi FE/ECR, EC2 do quản trị viên thực hiện.

## 6. Kết quả

Đã xác định cách đăng nhập theo UI/source và phần thông tin còn thiếu. Chờ URL/user hoặc người quản trị bàn giao account/OTP theo kênh riêng trước kiểm hosted login phụ thuộc.

## Kiểm tra hosted sau khi người dùng cung cấp URL

Nguồn chat10/12: user cung cấp https://d16vng0h5ovplr.cloudfront.net/login. Browser hiển thị form Tên đăng nhập, Mật khẩu, Đăng nhập; không submit form, không nhập credential. GET không cookie/credential lúc2026-12-10T09:18:54.948Z (16:18:54 Asia/Bangkok): /login200 text/html; /api/v1/auth/capabilities200 application/json với webauthn=true; /api/v1/auth/session401 application/problem+json với AUTH_SESSION_EXPIRED. Đây là phản hồi phiên chưa xác thực, không phải chứng minh tài khoản bị khóa hoặc đăng nhập thất bại. GET API trả JSON từ BE, không phải SPA HTML fallback. Chi tiết hash/status ở http-probes.json; không lưu body có credential/session token.

Hướng dẫn người dùng mở đúng URL, nhập tên đăng nhập/mật khẩu do quản trị cấp trên DB deploy, bấm Đăng nhập và xác thực OTP nếu server yêu cầu. Chưa có tài khoản/kênh OTP Cloud được bàn giao cho agent; không lấy credential local, không đoán password mặc định hoặc OTP123456. Nếu chưa được cấp account, cần quản trị môi trường cấp tài khoản và hướng dẫn OTP qua kênh riêng. Chưa kiểm POST login, cookie sau xác thực hoặc luồng OTP thực tế; không khẳng định đã đăng nhập thành công từ GET200/401.

Kết quả: xác minh trang/đường GET auth và đưa hướng dẫn theo UI. Không sửa FE/BE/config/DB; tài khoản và OTP hosted chưa được xác nhận. Phạm vi EC2 vẫn do quản trị theo chốt trước, không tự deploy thêm.
