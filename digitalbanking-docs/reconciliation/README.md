# Đồng bộ tài liệu với main — 12/12/2026

Mốc source: `9c52b055` trên `origin/main`. Người điều hành yêu cầu trong chat ngày 12/12/2026: “Tôi cần sửa lại hết tất cả các docs trừ docs của frontend sao cho chuẩn với code đã chốt. Bạn có toàn quyền quyết định”. Tài liệu hiện hành mô tả hành vi của source tại mốc này; không dùng thiết kế chưa triển khai để suy ra tính năng đã có.

- [Trạng thái hệ thống](current-state.md): năng lực, giới hạn và nguồn code.
- [API hiện hành](api-inventory.md): toàn bộ operation của OpenAPI v1.
- [Schema hiện hành](database-inventory.md): PostgreSQL sau V1–V39, gồm cột, constraint, index và view.
- [Giao tiếp module](module-inventory.md): API provider và nơi gọi trong source.
- [Cấu hình](configuration-inventory.md): property, biến môi trường và mặc định trong source.
- [Danh mục rà soát](document-register.md): phân loại từng tài liệu được Git theo dõi.
- [Phiếu cuối sau remote update](evidence/run-02.md): mốc Git, thay đổi local được bảo toàn, lệnh và kết quả thực tế.

Tài liệu yêu cầu/thiết kế hiện hành được sửa tại đường dẫn cũ để liên kết tiếp tục dùng được. Task, nhật ký, quyết định và báo cáo kiểm thử có ngày/commit là lịch sử: trạng thái trong đó chỉ đúng tại lần chạy được ghi, không phải trạng thái main hôm nay. Tham khảo bên ngoài và đề bài gốc không được sửa thành mô tả code. Tài liệu frontend, kể cả thiết kế v2 dành riêng cho FE/mock, nằm ngoài lượt đồng bộ này.

Việc đọc source và dựng schema không phải nghiệm thu toàn hệ thống, không chứng minh trạng thái cloud đang chạy, DR, security sign-off hoặc chất lượng phát hiện gian lận. Kết quả kiểm tra mới phải đọc ở phiếu thực hiện; không lấy số test cũ làm kết quả mới.

Remote ban đầu bea52f66 đã lên9c52b055 trong quá trình làm; [run-01](evidence/run-01.md) giữ lần đối chiếu đầu, [run-02](evidence/run-02.md) là mốc kết quả cuối. Runtime/OpenAPI/migration/FE/workflow của9c52b055 được giữ nguyên, chỉ sửa tài liệu ngoài FE.
