# Phiếu FE-02-01-PROFILE-PHONE / run-01

## 1. Định danh và đầu vào

| Trường | Giá trị |
|---|---|
| Ngày / người thực hiện | 12/12/2026 Asia/Bangkok / Codex |
| Task cha / con | FE-02-01 / PROFILE-PHONE |
| FE/BE SHA / working tree | f9e549f7d5a82c0afb23f8a18129bc32873c7333; tree dirty từ auth, history, docs và evidence trước lượt này, giữ nguyên |
| Contract | OpenAPI v1 1.9.0 CustomerProfile, GET /customers/me và admin customer dùng chung DTO |
| Mức chứng minh | Đọc source/docs; chưa API/browser hosted |
| Nguồn | FE README, tracker FE-02-01, feature FE-02, CUST-PROFILE; roadmap/lifecycle/template và standards đã đọc trong chat; common07 §8.2.1/8.2.4, YAML CustomerProfile, security; CustomerProfileView/customer-read-api; CustomerPiiService, CustomerProfileResponse/Controller và admin controller |
| Yêu cầu | Chat người dùng12/12/2026: “trong trang hồ sơ thì hiển thị số điện thoại chứ không che số điện thoại” |

## 2. Kiểm tra sẵn sàng

FE render trực tiếp profile.phoneMasked, không có số đầy đủ. BE CustomerPiiService.decrypt che phone trước khi dựng owner view. Common07 §8.2.1 quy định phone/email mask, YAML không có phone đầy đủ. CustomerProfileResponse còn dùng chung cho staff. Vì vậy đây cần thay BE/contract, không chỉ đổi cách render FE. AGENTS.md mục3 yêu cầu chốt payload/permission/phạm vi mở trước code phụ thuộc; không tự cho số đầy đủ vào phoneMasked hoặc mở dữ liệu staff.

## 3. Phương án cụ thể để chốt

Đề xuất bổ sung field phone nullable chỉ trong response GET /api/v1/customers/me, chứa số đầy đủ của customer theo phiên sau ownership check; FE hồ sơ dùng field này. Giữ phoneMasked cho compatibility và phản hồi staff tiếp tục masked; không thay email/CCCD hoặc quyền staff. Đồng bộ common07/YAML → BE owner DTO/projection riêng phù hợp shared schema → generated FE types/parser/UI/mock/tests. Kiểm ownership, null phone, staff masking và không log/cache bền vững số đầy đủ. Đây là phương án đề xuất, chưa phải contract được duyệt hoặc sign-off BE/BA/Security.

## 4. Đối chiếu hoàn thành

- Đã chạy git status --short và git rev-parse HEAD: baseline/tree như trên.
- Đã đọc source và tìm phoneMasked/maskPhone/phone trong YAML, FE, BE và common07: xác nhận thiếu field phone đầy đủ.
- Tests/build/API/browser: chưa chạy vì chưa sửa ứng dụng hoặc contract.

## 5. Tài liệu và review

Ghi yêu cầu vào DECISIONS và tracker, chưa đổi feature/design đích hoặc schema. Không tự ghi owner BE/BA/Security đã duyệt. Chưa commit/push/merge/deploy.

## 6. Kết quả

Phần triển khai phụ thuộc đang chờ người điều hành chốt phương án response self-only nêu trên. Không sửa FE để giả số, không lấy mock/credential làm dữ liệu profile. Phần điều tra đã xong, chưa đáp ứng hiển thị số đầy đủ trên app.

## Chốt tiếp — 12/12/2026

Blocker phạm vi ở mục6 đã được người điều hành chốt trong cùng chat bằng “tôi chốt phạm vi trên thực hiện theo đề xuất, nhớ chỉnh sửa các tài liệu liên quan”, mở rộng gồm cả STK chính chủ. Không sửa kết quả điều tra lịch sử; implementation/checks mới theo FE-02-01-SELF-FULL-NUMBERS/2026-12-12-4ddaf17c/run-01.md, không tự đóng task cha/owner sign-off.
