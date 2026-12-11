# Transfer Advisory — Chỉ mục bằng chứng

> **Hồ sơ theo ngày/commit.** Kết quả, blocker, rollout và chữ ký bên dưới chỉ theo mốc được ghi. Xem [hiện trạng main](../../../reconciliation/current-state.md) và [phiếu cuối](../../../reconciliation/evidence/run-02.md); không suy status cũ cho release mới.

> **Dự án / mã:** Digital Banking MVP / BE-AI-VERIFICATION-INDEX
> **Phiên bản / ngày:** 1.1 draft / 09/12/2026
> **Trạng thái:** Draft — chờ review; chỉ mục không thay nội dung report
> **Owner / reviewer:** Nhóm thực hiện advisory / QA và owner chuyên môn chưa nghiệm thu

Cập nhật09/12/2026. [DESIGN-ADV-06](../../../docs-common/design/06.%20transfer-advisory.md) và API là nguồn ngữ nghĩa; [BE-AI-05](BE-AI-05-integrated-systemone.md) mô tả hiện thực/trạng thái kiểm chứng. Các report bên dưới giữ kết quả của đúng revision/môi trường, không mặc định áp dụng cho runtime mới hoặc toàn task.

## Mốc hiện hành v4/V40

[Run-07 — rà Markdown](../../../docs-frontend/evidence/FE-REL-V1-AI-ADVISORY/2026-12-09-6503c165/run-07-markdown-review.md) ghi correction/spec cleanup theo quy trình dự án; không chạy lại code/runtime.

Mốc mới: [run-06 — kiểm chứng ngoài E2E và demo](../../../docs-frontend/evidence/FE-REL-V1-AI-ADVISORY/2026-12-09-6503c165/run-06-commit-readiness.md). [Hướng dẫn case/demo](BE-AI-07-cases-and-demo.md) có điều kiện, tài khoản, script, deadline và ranh giới hosted/preview.

Prompt tiếp tục: [BE-AI-06 — kế hoạch nghiệm thu còn lại](BE-AI-06-acceptance-handover.md). [Run-05 docs cleanup](../../../docs-frontend/evidence/FE-REL-V1-AI-ADVISORY/2026-12-09-6503c165/run-05-docs-cleanup.md) chỉ xác nhận chỉnh tài liệu, không thêm bằng chứng kỹ thuật.

| Report | Chứng minh | Không chứng minh |
|---|---|---|
| [Run-04 API/FE](../../../docs-frontend/evidence/FE-REL-V1-AI-ADVISORY/2026-12-09-6503c165/run-04-api-fe-integration.md) |3combined SUCCESS/NONE,2rule-only positive/negative, staff read-only/403/balance, QA DB mới V40 | Provider YELLOW/RED/error fallback; browser; transfer mới; combined rerun trọn bài sau selector fix; SLA |
| [Run-03 timeout sync](../../../docs-frontend/evidence/FE-REL-V1-AI-ADVISORY/2026-12-09-6503c165/run-03-timeout-sync.md) | Config4s/4500ms/FE5s, binding tests và một hosted adapter SUCCESS | Lượt này vẫn image/DB cũ; không thay run-04 runtime hoặc browser |
| [Run-02 hosted diagnosis](../../../docs-frontend/evidence/FE-REL-V1-AI-ADVISORY/2026-12-08-6503c165/run-02-hosted-diagnosis.md) |2HTTP200/score hợp lệ, local diagnostics | Không xác định được nguyên nhân FAILED cũ chỉ từ OptionalDouble rỗng |
| [Run-01 v4/recipient activity](../../../docs-frontend/evidence/FE-REL-V1-AI-ADVISORY/2026-12-08-6503c165/run-01.md) | Source/unit/PostgreSQL/FE gates của v4 và recipient-activity-v1 | Hosted lần đầu FAILED; không có browser/runtime mới ở mốc đó |

Source các lượt trên là HEAD6503c165 cộng working tree, chưa phải một commit chứa toàn bộ thay đổi. Không cộng test count giữa các report có suite trùng.

## Lịch sử tích hợp và capability cũ

| Mốc | Report | Phạm vi lịch sử |
|---|---|---|
| Merge remote advisory | [08/12-1dc62712](../../../docs-frontend/evidence/FE-REL-V1-AI-ADVISORY/2026-12-08-1dc62712/run-01.md) | Fraud public API/read-time reference, v3; không phải provider-led v4 |
| Tích hợp stash AI | [08/12-a79025eb](../../../docs-frontend/evidence/FE-REL-V1-AI-ADVISORY/2026-12-08-a79025eb/run-01.md) | V3 và automated gates trước các sửa remote tiếp theo |
| Merge audit baseline | [FE-MERGE-AUDIT](../../../docs-frontend/evidence/FE-MERGE-AUDIT/2026-12-08-6b1ada9c/run-01.md) | Trước stash AI, migration rename; chưa có v4 |
| V3/runtime/browser | [Run-10](../../../docs-frontend/evidence/FE-REL-V1-AI-ADVISORY/2026-12-07-6b1ada9c/run-10.md), [run-09](../../../docs-frontend/evidence/FE-REL-V1-AI-ADVISORY/2026-12-07-6b1ada9c/run-09.md), [run-08](../../../docs-frontend/evidence/FE-REL-V1-AI-ADVISORY/2026-12-07-6b1ada9c/run-08.md) | Giới hạn abort/history/fixture/image của v3; không đồng nhất browser đã xem banner với v4 acceptance |
| Source review/fixes | [Run-07](../../../docs-frontend/evidence/FE-REL-V1-AI-ADVISORY/2026-12-07-6b1ada9c/run-07.md), [run-06](../../../docs-frontend/evidence/FE-REL-V1-AI-ADVISORY/2026-12-07-6b1ada9c/run-06.md), [run-05](../../../docs-frontend/evidence/FE-REL-V1-AI-ADVISORY/2026-12-07-6b1ada9c/run-05.md) | Findings/giới hạn theo revision cũ; kiểm cách khắc phục theo source mới trước khi đóng |
| V2 cross-check/worker link | [Run-04 ngày07/12](../../../docs-frontend/evidence/FE-REL-V1-AI-ADVISORY/2026-12-07-6b1ada9c/run-04.md) | Provider chỉ thêm recommendation, budget2s, binding worker; đã được thay thế ở v4/chuỗi tích hợp |
| Fixture và QA access | [Run-03](../../../docs-frontend/evidence/FE-REL-V1-AI-ADVISORY/2026-12-07-6b1ada9c/run-03.md), [run-02](../../../docs-frontend/evidence/FE-REL-V1-AI-ADVISORY/2026-12-07-6b1ada9c/run-02.md), [run-01](../../../docs-frontend/evidence/FE-REL-V1-AI-ADVISORY/2026-12-07-6b1ada9c/run-01.md) | DB/actors/deadline cũ, không gia hạn fixture bằng việc đọc report |

## Quy tắc cập nhật và commit

- Cập nhật trạng thái hiện hành trong BE-AI-05 và tracker; không prepend toàn bộ nhật ký vào mọi tài liệu.
- Mỗi lượt mới có evidence riêng và source/image/config/fixture/expected/actual rõ ràng.
- Giữ lượt fail và correction có ngày/lý do; không đổi assertion chưa chạy thành pass.
- Link repository dùng đường dẫn tương đối, không dùng file:/// hoặc đường dẫn máy cá nhân.
- Không lưu secret, raw provider response hoặc thông tin khách hàng thật trong evidence.
- Docs-only cleanup không chứng minh code/runtime mới được kiểm lại.


## Tích hợp AI v4 ngày09/12/2026

PR23 ghép yuiyL7363fc9b vào integrationf51b267a, giữ Banking Essential/OTP/CSRF và thêm v4/V40. Đã kiểm API20/20, Chrome9/9, native OTP/replay2/2, security/trace/ledger9/9 và59biên rule; provider double được ghi rõ, hosted chưa chạy. Full CI cuối và receipt merge đang theo dõi trong [[digitalbanking-docs/docs-frontend/evidence/FE-REL-V1-AI-ADVISORY/2026-12-09-yuiyl-integration/report.md]]. Không thay human/owner sign-off hoặc mốc main.


Kết quả mốc tích hợp AI v4 ngày09/12/2026: PR #23 merged tại 114bfa005b5cde1d9fcdb0d176ac958411d4e8e2; CI #20 đủ FE434pass/2live skip, fullBE clean check và Docker build đạt.59biên rule,29API/security/trace/ledger và15Chrome checks đạt, cả4transfer QA có ledger cân bằng/audit. Evidence/receipt đồng bộ lên codex/fe-be-v1-integration. Hosted SystemOne chưa chạy do thiếu cấu hình; không đóng human/BA/Risk/Security/Cloud/main. [[digitalbanking-docs/docs-frontend/evidence/FE-REL-V1-AI-ADVISORY/2026-12-09-yuiyl-integration/report.md]].

## Kiểm chứng source chốt12/12/2026

[run-02](../../../reconciliation/evidence/run-02.md) là kết quả targeted docs/contract/advisory trên9c52b055; không chạy lại hosted/browser/load. Những lượt bên trên giữ revision và mức chứng minh riêng.
