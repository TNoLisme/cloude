# Phiếu FE-REL-UI-MAIN / run-01

## 1. Định danh và đầu vào

13/12/2026 Asia/Bangkok, Codex. Nguồn cục bộ 317980356c22004fb369ea2d8fad19ae276eeab7 trên codex/self-numbers-release-20261212, working tree có thay đổi FE và tài liệu chưa commit. Git fetch origin main cho SHA 5e3f098ecdef5d526d6c7bd05f6b997e71eca09d. Phạm vi theo [tracker](../../../management/03-work-tracker.md) và phiếu FE-04-01-TX-READABILITY, FE-08-01-ROLE-LAYOUT, FE-08-RBAC-REVIEW, FE-STAFF-RESPONSIBILITIES, FE-STAFF-VI, FE-02-01-ACCOUNT-VISIBILITY. Đã đối chiếu README, roadmap, lifecycle, template, FE-01–08 và các nguồn UI/security/common/OpenAPI v1.10.0 tại các phiếu liên quan.

## 2. Kiểm tra sẵn sàng

Người dùng yêu cầu trong chat 13/12/2026 “giúp tôi push nhánh main”. Cho phép đưa các thay đổi FE hiện tại cùng tài liệu và bằng chứng kiểm tra lên main. Không thay đổi phạm vi API, BE hay chính sách. Không suy ra nghiệm thu nghiệp vụ hoặc xác nhận triển khai. Quy trình GitHub CI và CD có trigger trên push main.

## 3. Thay đổi và kịch bản

Giữ thay đổi tài liệu mới trên origin/main. Đưa mã nguồn frontend, tài liệu FE, quyết định và phiếu kiểm thử vào bản xuất bản, gồm biên bản release trước đang có cục bộ. Bỏ qua .tmp, .pnpm-store và digitalbanking-backend/bin. Không force push. Không thay cấu hình triển khai.

## 4. Đối chiếu hoàn thành

Git diff HEAD origin/main không có thay đổi mã FE/BE. Đã kiểm tra TypeScript, lint, định dạng, mã sinh OpenAPI và bản dựng đạt trên mã FE tại working tree. [Kết quả giao diện nhân viên](../../FE-STAFF-VI/2026-12-13-31798035/run-01.md) và [hiển thị tài khoản](../../FE-02-01-ACCOUNT-VISIBILITY/2026-12-13-31798035/run-01.md) bao gồm các ca hết thời gian rồi đạt khi chạy lại. Kiểm tra trình duyệt dùng dữ liệu tổng hợp. Chưa chạy lại toàn bộ hồi quy cục bộ.

## 5. Tài liệu và review

Ghi quyết định chat tại DECISIONS.md và tracker. Đây là ủy quyền push trực tiếp. Không đánh dấu hoàn thành task cha hay phê duyệt UI, QA hoặc Security.

## 6. Kết quả lần chạy

Phiếu trước khi push. Xác nhận xuất bản theo SHA trên refs/heads/main sau push. CI/CD và nghiệm thu môi trường thật là các mốc riêng.
