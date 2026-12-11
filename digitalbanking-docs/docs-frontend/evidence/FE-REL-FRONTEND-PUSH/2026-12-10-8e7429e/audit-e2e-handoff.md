# Chuẩn bị integration → audit-E2E — 10/12/2026

Nguồn chỉ đạo: người dùng yêu cầu push FE và **chuẩn bị** nhánh tích hợp cho audit E2E. Bản này là bàn giao để kiểm chứng, chưa phải nghiệm thu E2E hoặc cho phép triển khai Cloud.

| Mốc | SHA / trạng thái |
|---|---|
| FE application đã push | frontend@5e4074c70f0acf44aed0c1d1a43245403d9c2f5e |
| Integration application chuẩn bị | codex/fe-be-v1-integration@1195e56e9aaabe3967579f2ac69544dc30e660bc; chỉ local |
| Integration remote hiện tại | 8e7429ebcb6baff0809710440c1277e829dce054 |
| Audit remote hiện tại | 016a0a74c74a430f37a52819d1498344af4c3422 |
| Quan hệ | Audit là ancestor của integration;53 commit mới; fast-forward được |
| Cây merge kiểm thử | edb5f3804aedebe4685ba87878247c1cc4e6136c, bằng tree integration application; merge-tree exit0, không conflict |
| FE/OpenAPI so với frontend | git diff --exit-code HEAD frontend -- digitalbanking-frontend digitalbanking-docs/openapi: exit0 |

Các commit biên bản sau application commit chỉ bổ sung docs/evidence, không đổi mã FE/BE. SHA cuối của nhánh tích hợp được ghi trong phản hồi bàn giao và có thể lấy bằng `git rev-parse codex/fe-be-v1-integration` trước khi chạy script.

## Phạm vi audit sẽ nhận

- Toàn bộ lịch sử tích hợp từ audit baseline, gồm advisory v4/dual thresholds, staff trace và dữ liệu QA/BE; không chỉ bản chỉnh UI10/12.
- UI customer/account/CCCD/history/limits/transfer, hiển thị VND nguyên khi phần lẻ00 và UI staff mới, kèm tests/docs/evidence.
- OpenAPI v1.9.0 và DTO tương ứng; thêm migration V40__advisory_dual_thresholds.sql trong lịch sử tích hợp. Khi triển khai BE cần kiểm tra Flyway/schema và cấu hình advisory theo kế hoạch triển khai hiện hành; không tự chạy migration trong task chuẩn bị này.
- CI workflow có cập nhật trigger cho nhánh tích hợp. CD hiện chạy khi push audit-E2E theo .github/workflows/cd.yml. Không thay workflow trong lượt này.
- Diff application snapshot so audit:204 file trong BE/FE/OpenAPI/workflows; toàn repo851 file phần lớn gồm docs/evidence. Các con số ở application commit1195e56e, chưa tính biên bản thêm sau.

## Bằng chứng và giới hạn

Snapshot FE đích khớp source; lint/typecheck/OpenAPI/format/build trong worktree frontend đều exit0. Browser mock8 màn×3 viewport và modal vận hành có bằng chứng trong FE-STAFF-UI-REFINE. Full regression tổng449 passed/3 failed/2 skipped;3 ca thất bại đạt khi chạy riêng, nhưng không có một lượt full green trên bản UI cuối. Maker–checker cuối5/5 đạt sau bỏ prefix icon ở input; không tăng timeout.

Báo cáo AI tích hợp09/12 giữ bằng chứng CI/QA/API/browser ở revision cũ: ../FE-REL-V1-AI-ADVISORY/2026-12-09-yuiyl-integration/report.md (đường dẫn tính từ evidence root). Không dùng kết quả đó thay kiểm chứng bản UI mới. Query GitHub combined status cho integration baseline8e7429eb trả statuses=[]; không suy ra CI mới đã đạt. Nhánh frontend không nằm trong trigger push của CI hiện tại, vì vậy việc push FE không tạo CI cho bản integration mới.

Trước mốc cập nhật audit/deploy: kiểm lại remote refs, review CI/regression và browser critical flow theo phạm vi audit, chuẩn bị môi trường/DB/config/migration cùng owner triển khai. Người dùng chưa yêu cầu thực hiện push audit trong lượt này. Không đóng FE-TEST-03, GAP hoặc ký nghiệm thu chuyên môn.

## Cách thực hiện khi có chỉ đạo push audit

Script `push-audit-e2e.ps1` yêu cầu SourceCommit cụ thể, mặc định chỉ dry-run. Nó kiểm audit head đúng baseline đã ghi, ancestor, nguồn là commit trong nhánh tích hợp và FE tree khớp origin/frontend; mọi push đều không force. Dùng `-Publish` mới cập nhật audit-E2E và có thể kích hoạt CD. Sau cập nhật phải đọc lại remote SHA và theo dõi CI/CD thực tế; dry-run không chứng minh branch protection, checks hoặc deployment thành công.

Ví dụ kiểm chuẩn bị từ repo root:

```powershell
$auditSource = git rev-parse codex/fe-be-v1-integration
& ./digitalbanking-docs/docs-frontend/evidence/FE-REL-FRONTEND-PUSH/2026-12-10-8e7429e/push-audit-e2e.ps1 -SourceCommit $auditSource
```
