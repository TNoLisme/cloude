# Transfer Advisory — Chỉ mục bằng chứng

> **Dự án / mã:** Digital Banking MVP / BE-AI-VERIFICATION-INDEX
> **Phiên bản / ngày:** 1.1 draft / 09/12/2026
> **Trạng thái:** Chỉ mục các lượt kiểm chứng theo môi trường và phiên bản.
> **Owner / reviewer:** Nhóm thực hiện advisory / QA và owner chuyên môn chưa nghiệm thu

Cập nhật09/12/2026. [DESIGN-ADV-06](../../../../../docs-common/design/06.%20transfer-advisory.md) và API là nguồn ngữ nghĩa; [BE-AI-05](../BE-AI-05-integrated-systemone.md) mô tả hiện thực/trạng thái kiểm chứng. Các report bên dưới giữ kết quả của đúng revision/môi trường, không mặc định áp dụng cho runtime mới hoặc toàn task.

## Mốc hiện hành v4/V40

[Run-07 — rà Markdown](../../../../../docs-frontend/evidence/FE-REL-V1-AI-ADVISORY/2026-12-09-6503c165/run-07-markdown-review.md) ghi correction/spec cleanup theo quy trình dự án; không chạy lại code/runtime.

[Run-06](../../../../../docs-frontend/evidence/FE-REL-V1-AI-ADVISORY/2026-12-09-6503c165/run-06-commit-readiness.md) là mốc ngoài E2E. Sau đó, [report tích hợp 09/12](../../../../../docs-frontend/evidence/FE-REL-V1-AI-ADVISORY/2026-12-09-yuiyl-integration/report.md) ghi browser/money-flow local với HTTP provider double; hosted không chạy trong lượt đó. Hai bằng chứng không được gộp thành hosted browser E2E. [Hướng dẫn demo](../../demo/BE-AI-07-cases-and-demo.md) có điều kiện tái lập.

Hồ sơ tại mốc run-06: [BE-AI-06 — kế hoạch kiểm tại thời điểm bàn giao](../../archive/BE-AI-06-acceptance-handover.md). [Run-05 docs cleanup](../../../../../docs-frontend/evidence/FE-REL-V1-AI-ADVISORY/2026-12-09-6503c165/run-05-docs-cleanup.md) chỉ xác nhận chỉnh tài liệu, không thêm bằng chứng kỹ thuật.

| Report | Chứng minh | Không chứng minh |
|---|---|---|
| [Run-04 API/FE](../../../../../docs-frontend/evidence/FE-REL-V1-AI-ADVISORY/2026-12-09-6503c165/run-04-api-fe-integration.md) |3combined SUCCESS/NONE,2rule-only positive/negative, staff read-only/403/balance, QA DB mới V40 | Provider YELLOW/RED/error fallback; browser; transfer mới; combined rerun trọn bài sau selector fix; SLA |
| [Run-03 timeout sync](../../../../../docs-frontend/evidence/FE-REL-V1-AI-ADVISORY/2026-12-09-6503c165/run-03-timeout-sync.md) | Config4s/4500ms/FE5s, binding tests và một hosted adapter SUCCESS | Lượt này vẫn image/DB cũ; không thay run-04 runtime hoặc browser |
| [Run-02 hosted diagnosis](../../../../../docs-frontend/evidence/FE-REL-V1-AI-ADVISORY/2026-12-08-6503c165/run-02-hosted-diagnosis.md) |2HTTP200/score hợp lệ, local diagnostics | Không xác định được nguyên nhân FAILED cũ chỉ từ OptionalDouble rỗng |
| [Run-01 v4/recipient activity](../../../../../docs-frontend/evidence/FE-REL-V1-AI-ADVISORY/2026-12-08-6503c165/run-01.md) | Source/unit/PostgreSQL/FE gates của v4 và recipient-activity-v1 | Hosted lần đầu FAILED; không có browser/runtime mới ở mốc đó |

Source các lượt trên là HEAD6503c165 cộng working tree, chưa phải một commit chứa toàn bộ thay đổi. Không cộng test count giữa các report có suite trùng.

## Lịch sử tích hợp và capability cũ

| Mốc | Report | Phạm vi lịch sử |
|---|---|---|
| Merge remote advisory | [08/12-1dc62712](../../../../../docs-frontend/evidence/FE-REL-V1-AI-ADVISORY/2026-12-08-1dc62712/run-01.md) | Fraud public API/read-time reference, v3; không phải provider-led v4 |
| Tích hợp stash AI | [08/12-a79025eb](../../../../../docs-frontend/evidence/FE-REL-V1-AI-ADVISORY/2026-12-08-a79025eb/run-01.md) | V3 và automated gates trước các sửa remote tiếp theo |
| Merge audit baseline | [FE-MERGE-AUDIT](../../../../../docs-frontend/evidence/FE-MERGE-AUDIT/2026-12-08-6b1ada9c/run-01.md) | Trước stash AI, migration rename; chưa có v4 |
| V3/runtime/browser | [Run-10](../../../../../docs-frontend/evidence/FE-REL-V1-AI-ADVISORY/2026-12-07-6b1ada9c/run-10.md), [run-09](../../../../../docs-frontend/evidence/FE-REL-V1-AI-ADVISORY/2026-12-07-6b1ada9c/run-09.md), [run-08](../../../../../docs-frontend/evidence/FE-REL-V1-AI-ADVISORY/2026-12-07-6b1ada9c/run-08.md) | Giới hạn abort/history/fixture/image của v3; không đồng nhất browser đã xem banner với v4 acceptance |
| Source review/fixes | [Run-07](../../../../../docs-frontend/evidence/FE-REL-V1-AI-ADVISORY/2026-12-07-6b1ada9c/run-07.md), [run-06](../../../../../docs-frontend/evidence/FE-REL-V1-AI-ADVISORY/2026-12-07-6b1ada9c/run-06.md), [run-05](../../../../../docs-frontend/evidence/FE-REL-V1-AI-ADVISORY/2026-12-07-6b1ada9c/run-05.md) | Findings/giới hạn theo revision cũ; kiểm cách khắc phục theo source mới trước khi đóng |
| V2 cross-check/worker link | [Run-04 ngày07/12](../../../../../docs-frontend/evidence/FE-REL-V1-AI-ADVISORY/2026-12-07-6b1ada9c/run-04.md) | Provider chỉ thêm recommendation, budget2s, binding worker; đã được thay thế ở v4/chuỗi tích hợp |
| Fixture và QA access | [Run-03](../../../../../docs-frontend/evidence/FE-REL-V1-AI-ADVISORY/2026-12-07-6b1ada9c/run-03.md), [run-02](../../../../../docs-frontend/evidence/FE-REL-V1-AI-ADVISORY/2026-12-07-6b1ada9c/run-02.md), [run-01](../../../../../docs-frontend/evidence/FE-REL-V1-AI-ADVISORY/2026-12-07-6b1ada9c/run-01.md) | DB/actors/deadline cũ, không gia hạn fixture bằng việc đọc report |

## Quy tắc cập nhật và commit

- Cập nhật trạng thái hiện hành trong BE-AI-05 và tracker; không prepend toàn bộ nhật ký vào mọi tài liệu.
- Mỗi lượt mới có evidence riêng và source/image/config/fixture/expected/actual rõ ràng.
- Giữ lượt fail và correction có ngày/lý do; không đổi assertion chưa chạy thành pass.
- Link repository dùng đường dẫn tương đối, không dùng file:/// hoặc đường dẫn máy cá nhân.
- Không lưu secret, raw provider response hoặc thông tin khách hàng thật trong evidence.
- Docs-only cleanup không chứng minh code/runtime mới được kiểm lại.


## Tích hợp AI v4 ngày09/12/2026

PR23 ghép yuiyL7363fc9b vào integrationf51b267a, giữ Banking Essential/OTP/CSRF và thêm v4/V40. Đã kiểm API20/20, Chrome9/9, native OTP/replay2/2, security/trace/ledger9/9 và59biên rule; provider double được ghi rõ, hosted chưa chạy. Full CI cuối và receipt merge đã được ghi trong [[digitalbanking-docs/docs-frontend/evidence/FE-REL-V1-AI-ADVISORY/2026-12-09-yuiyl-integration/report.md]]. Không thay human/owner sign-off hoặc mốc main.


Kết quả mốc tích hợp AI v4 ngày09/12/2026: PR #23 merged tại 114bfa005b5cde1d9fcdb0d176ac958411d4e8e2; CI #20 đủ FE434pass/2live skip, fullBE clean check và Docker build đạt.59biên rule,29API/security/trace/ledger và15Chrome checks đạt, cả4transfer QA có ledger cân bằng/audit. Evidence/receipt đồng bộ lên codex/fe-be-v1-integration. Hosted SystemOne chưa chạy do thiếu cấu hình; không đóng human/BA/Risk/Security/Cloud/main. [[digitalbanking-docs/docs-frontend/evidence/FE-REL-V1-AI-ADVISORY/2026-12-09-yuiyl-integration/report.md]].


## Bằng chứng bàn giao BE-AI-05

## 6. Bằng chứng theo lượt chạy

Mốc checks ngoài E2E trước report tích hợp là [run-06](../../../../../docs-frontend/evidence/FE-REL-V1-AI-ADVISORY/2026-12-09-6503c165/run-06-commit-readiness.md): FE cuối 338 pass/2 live skip, các gate build/static và BE targeted đạt, combined live sau selector pass, demo DB mới kiểm C1/burst/C3/C4. Không phải kết quả browser. Các snapshot run-01…04 dưới đây được giữ theo revision để đối chiếu, không gọi run-04 là runtime active hiện tại.

[Run-04 API/FE](../../../../../docs-frontend/evidence/FE-REL-V1-AI-ADVISORY/2026-12-09-6503c165/run-04-api-fe-integration.md) ghi:

- QA image `advisory-scenarios-qa-history-6503c165`, digest `sha256:c687017f7783df6ed6b4ec2c116dbd85a3e7fc09badcfb446cdc5c8bef4fa4ca`, DB `advisory_scenarios_qa_20261209`, V39/V40 đã áp.
- 3combined assessment SUCCESS với score0.1303/0.1285/0.1242, đều NONE/PROVIDER.
- 2rule-only: C1 YELLOW và negative NONE; customer403, balance không đổi.
- 2FE combined lượt đầu qua customer/schema/trace/403 nhưng fail selector staff. Sau sửa, staff read-only rerun assessment3 pass; không phải combined end-to-end rerun mới.
- FE regression21/21 và checks mục tiêu đạt; không submit transfer.

Đây là kết quả tại mốc run-04, không phải health/source parity được kiểm lại khi đọc tài liệu. Metadata PostgreSQL có StartedAt thay đổi ngoài thao tác agent; run-04 ghi giới hạn cụ thể.

[Run-03 timeout sync](../../../../../docs-frontend/evidence/FE-REL-V1-AI-ADVISORY/2026-12-09-6503c165/run-03-timeout-sync.md): binding/default/override tests, FE16/16 và hosted adapter SUCCESS3096ms tại4s. Lượt này còn dùng image/DB cũ trước deploy V40.

[Run-02 diagnosis](../../../../../docs-frontend/evidence/FE-REL-V1-AI-ADVISORY/2026-12-08-6503c165/run-02-hosted-diagnosis.md): hai hosted request HTTP200/score hợp lệ. Lượt FAILED cũ chỉ có OptionalDouble rỗng nên nguyên nhân chưa xác định, không thể kết luận timeout.

Các test/gates v4 và recipient activity nằm trong [run-01](../../../../../docs-frontend/evidence/FE-REL-V1-AI-ADVISORY/2026-12-08-6503c165/run-01.md). Không cộng các lượt/suite chồng nhau thành số test độc nhất.

## 7. Acceptance theo bằng chứng và phần còn mở

[Run-06](../../../../../docs-frontend/evidence/FE-REL-V1-AI-ADVISORY/2026-12-09-6503c165/run-06-commit-readiness.md) là mốc ngoài E2E. Sau đó, [báo cáo tích hợp 09/12](../../../../../docs-frontend/evidence/FE-REL-V1-AI-ADVISORY/2026-12-09-yuiyl-integration/report.md) bổ sung Chrome thật, money-flow và các ca C1–C5/burst trên môi trường local. Lượt tích hợp dùng HTTP provider double, không chạy SystemOne hosted. Không gộp hosted SUCCESS ở run-04 với browser double thành một lượt hosted E2E.

| Gate | Bằng chứng và giới hạn |
|---|---|
| Provider levels/failure | Biên điểm, HTTP_ERROR, invalid response và TIMEOUT đã kiểm qua bank API với HTTP double; không chứng minh chất lượng phát hiện của hosted |
| Browser | Report tích hợp ghi native cookie/OTP, pending confirm, stale/back/reset và staff; chỉ áp dụng revision/môi trường trong report |
| Money flow | Report kiểm bốn transfer QA, replay, exact trace binding, ledger cân bằng và audit; không là certification toàn bộ money path |
| Demo | C1–C5/burst đã có quan sát local; cần kiểm fixture còn hạn và cấu hình khi demo lại |
| Môi trường đích | Hosted kết hợp browser trên web đích và parity source/image/config chưa được xác nhận bằng đợt rà docs này |
| Performance | Chưa có bằng chứng tải/p95/p99 hoặc SLA đầy đủ |
| Release | Threshold chưa hiệu chuẩn; privacy/retention/owner/production review chưa nghiệm thu |

Không suy database đang active từ manifest cũ; khi kiểm lại phải ghi môi trường thực tế. Đợt chỉnh tài liệu này không chạy lại runtime.

Không tự tạo fixture bằng cách sửa timestamp/balance hoặc hạ threshold. Không đưa thông tin kỹ thuật provider lên FE khách. Không coi scope source/test đã đạt là toàn task hoàn thành.
