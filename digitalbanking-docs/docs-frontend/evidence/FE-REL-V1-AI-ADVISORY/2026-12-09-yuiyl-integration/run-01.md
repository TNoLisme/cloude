# Tích hợp AI v4 và kiểm thử cảnh báo

> Kết quả cuối: PR #23 đã merge tại 114bfa005b5cde1d9fcdb0d176ac958411d4e8e2. Full CI #20, C1–C5/burst, API/browser và financial checks đạt trong phạm vi synthetic/provider double. Báo cáo hiện hành ở [report.md](report.md); các ghi chú Chưa chạy phía dưới là mốc mở phiếu.

## 1. Định danh

09/12/2026 Asia/Bangkok. FE-REL-V1-AI-ADVISORY. Worktree sạch từ integration f51b267a tại C:/Users/ADMIN/.codex/worktrees/ai-v4-integration/cloude. Source yuiyL7363fc9b, merge base016a0a74. Workspace gốc dirty được giữ nguyên.

## 2. Quyền và readiness

Nguồn chat người dùng yêu cầu merge cập nhật AI vào nhánh tích hợp, test tất cả case cảnh báo và lập báo cáo. Cho phép kiểm thử QA tổng hợp và merge mốc này; main/owner sign-off/production riêng. Local ban đầu không phản hồi, GitHub connector ghi403; đã phục hồi kết nối và dùng worktree riêng. Source CI48232704471 đạt FE/BE, không thay kiểm cây ghép.

## 3. Ghép và nguồn

Đọc FE README/tracker/roadmap/lifecycle/template; DESIGN-ADV06/07, BE-AI06/07, module/security/OpenAPI và code/tests. Contract mới1.9.0/V40. Xung đột11file; giữ form Banking Essential và stepUpChallengeId/CSRF của integration, ghép capability/advisory memory v4, giữ các ghi nhận docs hai nhánh và CI cả integration/yuiyL.

## 4. Ma trận và kết quả

Chưa chạy kiểm trên cây ghép. Phải kiểm C1–C5/burst positive/negative/boundary/priority, provider0.6999/0.7/0.8999/0.9/error/timeout/invalid/skipped, schema compatibility/privacy/RBAC/recipient completeness, FE stale/question/timeout/featureoff/confirm, transfer OTP/replay/conflict/trace/ledger/audit, full gates. Hosted tối đa3model attempts/run nếu đủ cấu hình; không ép màu, không chỉnh timestamp/balance/threshold để giả pass.

## 5. Tài liệu/review

Báo cáo này sẽ cập nhật kết quả thực. Chưa có human sign-off mới.

## 6. Trạng thái

Đang ghép và kiểm chứng, chưa merge remote.

## Cập nhật kiểm chứng thực tế

Các kết quả API/browser/unit thật và giới hạn ở [report.md](report.md). CI20 đang chạy; chưa merge remote. Source app c6d976d0 bằng0ffb9d13 theo Git scope, các commit sau sửa test.
