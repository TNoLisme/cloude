# Phiếu FE-REL-SELF-NUMBERS-CLOUD / run-01

## 1. Định danh và đầu vào

| Trường | Giá trị |
|---|---|
| Ngày / người thực hiện | 12/12/2026 Asia/Bangkok / Codex |
| Task | Xuất bản các chỉnh mới lên main và theo dõi cloud CI/CD |
| FE/BE SHA / tree | 4ddaf17c78ebe5e0c6e80684d3ebab3b99a83412; dirty gồm quick login, transfer OTP, history collapse, header security và self phone/accountNumber + docs/evidence |
| Remote main | Sau fetch: 9e6692ef4a0f1efa2989f09c294810fd60248edd; source FE/BE ngoài các sửa mới khớp baseline |
| Contract | OpenAPI1.10.0; DB không migration mới |
| Nguồn đã đọc | AGENTS, FE README/tracker/roadmap/lifecycle/template/testing; feature/design/standards/common/security/module/OpenAPI và phiếu các task vừa thực hiện trong chat; deployment cloud-cicd-artifact và CI/CD workflows |
| Phạm vi được phép | Chat12/12/2026: “push code lên nhánh main giúp tôi và theo dõi quá trình deploy lên cloud” |

## 2. Kiểm tra sẵn sàng

Chỉ đạo cho phép commit/push nhánh release, PR vào main, merge khi checks/review bắt buộc đạt, theo dõi CI/CD cloud. Giữ lịch sử main, không force push/bypass. Quyền dùng phiên Git để tạo/merge PR đã được người dùng cho phép rõ trong cùng chat; credential chỉ memory, không in/lưu. Connector create PR đã403 ở lượt trước, có fallback Git API đã được cho phép. Chốt phạm vi self không thay owner sign-off/FE-TEST-03.

## 3. Thay đổi và kịch bản

Gom các sửa UI và self phone/STK đã yêu cầu cùng tài liệu/evidence. Loại cache .tmp/.pnpm-store/backend-bin. Giữ workflow triển khai hiện hành: FE S3/CloudFront, BE ECR; SSH EC2 chỉ khi đã cấu hình, giữ bàn giao quản trị ngày10/12 nếu bước SSH skipped. Không tự thêm credentials/biến deploy hoặc thay policy/DB.

## 4. Đối chiếu hoàn thành

Baseline checks task self: BE86/86 và FE targeted56/56, static/build và browser mock1440/768/360 đạt. Lượt full FE rộng có fail/timeout và đã dừng; không dùng targeted để ghi full gate xanh. Lượt xuất bản dùng GitHub CI full FE/BE/Docker trên revision PR rồi mới merge; receipt CI/CD thực tế bổ sung bên dưới.

## 5. Tài liệu và review

Các feature/design/contract đã đồng bộ trong task nguồn. Lượt này thêm DECISIONS/tracker/phiếu xuất bản, PR description và receipt theo SHA. Không ghi UI/human/BE/BA/Security/hosted nghiệp vụ đã nghiệm thu chỉ từ CI/CD.

## 6. Kết quả lần chạy

Đang chuẩn bị commit và PR. update_running_summary không khả dụng trong tool list phiên này. Fetch origin thành công, không có update main ngoài receipt merge9e6692ef.
