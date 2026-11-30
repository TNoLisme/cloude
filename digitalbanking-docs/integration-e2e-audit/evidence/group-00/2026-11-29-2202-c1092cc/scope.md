# E2E-SCOPE-01 · Đối chiếu phạm vi

Đối chiếu source FE/BE và OpenAPI tại `c1092cc` với [BRD](<../../../../docs-common/02. BRD.md>) §4.14, [SRS](<../../../../docs-common/03. SRS.md>) §2/5/10, [tracker](../../../../docs-frontend/management/03-work-tracker.md) và [bản trình chốt GAP](../../../../docs-frontend/management/08-common-dev2-gap-final-review.md). Kết quả dưới đây là mức đọc source, trừ các ca HTTP nêu riêng trong [phiếu nhóm](run.md).

## Ca A · Luồng legacy và GAP-01

| Luồng | Quan sát và kết luận phạm vi | Cần chốt trước khi mở rộng |
|---|---|---|
| Tự đăng ký | Legacy có form gọi các path đăng ký. Entry API v1 dùng `AuthApiApp` và OpenAPI v1 không có operation đăng ký. BRD/SRS chưa có FR/AC đăng ký tự phục vụ. | BA/FE quyết định có bổ sung, sau đó BE/Security chốt contract. |
| Quên/đặt lại mật khẩu | Có màn legacy. SRS quy định recovery chuyển tiền và crash. OpenAPI v1 thiếu operation khôi phục mật khẩu. | BA/FE quyết định phạm vi, BE Identity/Security chốt proof và vòng đời phiên nếu bổ sung. |
| PIN | Legacy có đường thiết lập/đổi/reset PIN. SRS `FR-002/003` Must quy định passcode/FIDO trên thiết bị đủ điều kiện và có endpoint xác thực v1. Entry login API v1 trong source chỉ có password/OTP. `FR-002/003` vẫn cần audit, và PIN riêng vẫn là GAP. | FE/BA làm rõ PIN có phải passcode. BE Identity/Security bàn giao enrollment, credential, RP và origin. E2E-AUTH-03. |
| Tạo khách tại quầy | Có màn legacy và QA seed tạo fixture. UC-013/FR-050 cần kiểm phạm vi quản lý người dùng/role. Contract v1 đã định nghĩa role/privilege, còn customer creation tại quầy chưa có UC/API được chốt. | BA xác định actor, provisioning và điều kiện nghiệp vụ nếu bổ sung. |
| Top-up và seed | BRD §4.14 đặt top-up ngoài MVP. Seed QA là nguồn dữ liệu thử theo SRS §7.8. | Giữ phân loại ngoài MVP. BA/FE chỉ mở lại nếu có thay đổi yêu cầu chính thức. |
| Khóa/mở khóa thủ công | FR-005/AC-001 yêu cầu khóa xác thực do sai liên tiếp. FR-012 yêu cầu chặn chuyển từ/đến tài khoản không hợp lệ. FR-035/AC-019 yêu cầu audit khi có thay đổi trạng thái. Contract v1 chưa có thao tác staff khóa/mở tài khoản hoặc mở khóa xác thực. | BA/Security chốt từng thao tác thủ công. Kiểm các yêu cầu hiện hữu tại E2E-AUTH-02, E2E-TRF-02 và E2E-AUD-01. |

## Ca B · GAP độc lập và chức năng Must còn thiếu

| GAP | Nguồn và quan sát tại baseline | Kết luận / task |
|---|---|---|
| GAP-03 · Tìm customer/user | FR-049 Must cần staff đọc trong scope. OpenAPI có `getAdminCustomer` và `getAdminCustomerAccounts` theo exact-ID, còn tìm theo số điện thoại và nguồn `targetUserId` chưa có contract. | E2E-OPS-01 kiểm exact-ID. BA/BE/Security chốt phone search và source định danh cho E2E-ADM-02. |
| GAP-04 · Passcode/FIDO | FR-002/003 Must. OpenAPI khai báo `loginPasscode`/`loginFido`. Form v1 thiếu entry point tương ứng và Compose chuẩn local không bật FIDO. | Thiếu đường sử dụng trên FE v1 tại mức source. Cần fixture/enrollment đúng chính sách để chạy E2E-AUTH-03. |
| GAP-07/08 · Maker/checker | SRS ghi FR-033/050/051 Must. YAML có operation tạo/duyệt limit/role. Workspace v1 đọc approval, còn cấp/thu role hoặc đổi hạn mức qua UI nằm ở preview hoặc chưa nối. | Thiếu luồng ghi FE–BE. BE test của nhóm 00 vấp assertion migration V25. Giao E2E-ADM-01/02 theo yêu cầu đã chốt, giữ các câu hỏi scope/binding mở với owner. |
| GAP-10 · Inbox và retention | FR-041 Should yêu cầu giao thông báo mô phỏng. FR-042/043 Must áp dụng OTP/masking. FR-053 Must yêu cầu retention/legal hold ở hệ thống. BE có outbox và module retention. API v1 thiếu inbox và UI quản trị retention được chốt. | Kiểm giao/retention tại E2E-NOT-01 và E2E-AUD-03. BA/Audit/BE xác định có cần management/inbox UI và contract. |
| GAP-11 · Fraud | FR-044–046/048 Must, FR-047 Should. Smoke BE đã chạy review, workspace v1 chỉ nối đọc và thiếu action review tương ứng. | Thiếu UI ghi cho FR-048. E2E-FRD-01/02 kiểm phát sinh cờ và quyền ghi. BA chốt phạm vi Should/ngoại lệ nếu có. |
| GAP-12 · Audit Export | DEC-INT-025 chọn tải trực tiếp CSV/JSONL. Source v1 đã có `AuditExportAction`, smoke BE đạt export và 413. | Có source ứng dụng và bằng chứng HTTP. Browser tải file riêng thuộc E2E-AUD-02. |

FR-033 và FR-048 giữ mức Must như danh mục FR dù SRS §11.2 tổng hợp cùng các mục Should. Việc thay đổi mức ưu tiên của từng FR thuộc BA.

## Ca C · Ngoài phạm vi

Chuyển tiền liên ngân hàng/quốc tế, hủy/reversal/refund sau hoàn tất, phí/lãi/tỷ giá, top-up, fraud scoring nâng cao và các mục còn lại ở BRD §4.14 nằm ngoài baseline MVP. Không gán thiếu chức năng MVP cho các mục này. Chưa có quyết định thay đổi phạm vi cho các GAP trong lượt audit.

**Kết luận E2E-SCOPE-01** · Đã hoàn thành rà soát phạm vi nhóm 00 tại mức source. Các kết luận runtime của từng nghiệp vụ vẫn cần bằng chứng từ task tương ứng.
