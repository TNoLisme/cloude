# Phiếu viết bộ task triển khai vu phuong

## Yêu cầu và phạm vi

- **Ngày / task:** 03/12/2026, Asia/Ho_Chi_Minh; DOC-VP-PLAN.
- **Nguồn chat:** người điều hành cho biết đã chuyển kế hoạch vào folder `vu phuong` và yêu cầu “Hãy viết tập các task tương ứng để tôi sẽ triển khai sau đó”.
- **Workspace:** `audit-E2E@bdee2c9d2a06868bf8ed817a38d4382f283d3a70`, worktree `cloude-audit-E2E`; có các thay đổi tài liệu và generated comments từ lượt trước. Workspace gốc `cloude`/`dev2` không được sửa.
- **Phạm vi lượt này:** viết task và điều hướng tài liệu, kiểm cấu trúc/liên kết/phụ thuộc. Không triển khai tính năng, chạy ứng dụng/test dự án, thay quyết định nghiệp vụ hoặc sửa kết quả audit cũ.

## Đầu ra

- [README và bảng task](<../../vu phuong/README.md>): 25 task VP-01–VP-25, thứ tự, ngày dự kiến, phụ thuộc, chủ trì dự kiến và quy trình chung.
- [Từng task](<../../vu phuong/tasks>): nguồn cần đọc, phạm vi/checklist, tiêu chí hoàn thành, cách kiểm chứng/evidence và điều kiện Bị chặn. Tất cả bắt đầu ở trạng thái Chưa bắt đầu.
- [Kế hoạch đã chuyển](<../../vu phuong/WEEK-PLAN.md>): thêm liên kết tới bộ task và sửa 13 liên kết tương đối theo vị trí mới. Sửa hai liên kết trỏ vào kế hoạch từ index audit và phiếu preparation; giữ nguyên các kết quả chạy cũ.

## Kiểm tra tài liệu

- Đủ và duy nhất VP-01–VP-25; mỗi task có trạng thái, nguồn/phụ thuộc, tiêu chí và kiểm chứng; index dẫn được tới từng task.
- Kiểm tồn tại liên kết local trong bộ task, kế hoạch và các điểm vào liên quan; kiểm graph phụ thuộc không có chu trình.
- `git diff --check` đạt trong lượt kiểm tài liệu. Không dùng kết quả này để tuyên bố các tính năng/test E2E đã đạt.
- Rà chính sách: default CUSTOMER 5M/20M, trần Limit 50M/100M, OTP ≥10M hoặc tổng ngày >20M, Fraud ≥50M; giữ rõ runtime còn phải triển khai theo task.
- Review độc lập phát hiện AC tranh chấp Fraud cần giới hạn ở hai quyết định terminal. Đã đối chiếu state machine và sửa VP-17 để giữ luồng ESCALATE→UNDER_REVIEW→quyết định terminal hợp lệ.

## Bàn giao

Bắt đầu VP-01→VP-02, chuẩn bị song song VP-03/VP-22/VP-23. Bạn tập trung VP-06–VP-12; FE staff/audit/QA được giao song song theo index. Đầu việc chưa có contract chỉ chặn phần phụ thuộc; quyết định mới phải được hỏi và ghi đúng nguồn khi thực hiện.

Các thay đổi lượt này là tài liệu, chưa commit/push/merge. Bộ task sẵn sàng để giao triển khai; chưa task chức năng nào được đánh dấu Hoàn thành chỉ vì đã viết đặc tả.
