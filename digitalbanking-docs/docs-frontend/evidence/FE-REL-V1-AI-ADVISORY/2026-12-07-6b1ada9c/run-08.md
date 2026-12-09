# FE-REL-V1-AI-ADVISORY / run-08 — Tiếp tục scenarios-v3

## Phạm vi và trạng thái

Ngày 07/12/2026, Asia/Bangkok. HEAD `6b1ada9c5aa076f362df33dd015417579dd9f449`, working tree dirty có thay đổi từ nhiều phiên. Tiếp nối [run-07](run-07.md); đây là bằng chứng đang thực hiện, không phải nghiệm thu production hay phê duyệt owner.

Người dùng duyệt cảnh báo riêng `UNUSUAL_TRANSFER_BURST`, không câu hỏi, không gán C3/C6; giữ C1–C5 và v2 tương thích. Được dùng SystemOne proxy local cho fixture tổng hợp và deploy QA; không sửa DB/volume/credential hoặc ngưỡng classifier.

## Kết quả đã thu

| Kiểm tra | Kết quả và giới hạn |
|---|---|
| PostgreSQL run-07 | `AdvisoryAssessmentTracePostgreSqlIntegrationTest` 5/5, `JdbcTransactionHistoryPostgreSqlIntegrationTest` 14/14, 0 skip; Gradle BUILD SUCCESSFUL 5m19s. Trước thay đổi BE cuối; không suy ra runtime QA v3. |
| FE full rerun Node 22.14.0 | Lượt trước: 46 file pass, 1 fail, 2 skip; 292 tests pass, 1 fail, 2 skip, AuthPreview điều hướng không ổn định. Lượt mới sau thêm chờ assertion route `/customer`: 47 file pass, 2 skip; 293 test pass, 2 live opt-in skip, 0 fail, 9m06s. Không kết luận đã xác định nguyên nhân gốc từ một lượt pass. |
| FE targeted sau sửa | `pnpm exec vitest run src/mocks/AuthPreview.test.tsx src/mocks/AdvisoryPreview.test.tsx --maxWorkers=1`: 2 file, 6/6 pass, 0 skip. JSDOM, không phải browser. `AuthPreview` sau bổ sung wait route riêng: 3/3 pass. |
| FE static gates | `pnpm lint`, `pnpm typecheck`, `pnpm api:check`, `pnpm format:check`: exit 0, Node 22.14.0; generated types v1/v2 khớp YAML. |
| BE targeted sau sửa | `TransferRiskAssessmentControllerTest`, `SystemOneAdvisoryClientTest`, `AdvisoryScenarioPolicyTest`, `AdvisoryAssessmentTraceUnitTest`, `PreTransferAdvisoryServiceTest`, `JdbcAdvisoryExplanationTest`: BUILD SUCCESSFUL 1m58s, XML 61 pass, 1 hosted opt-in skip. Lượt trước có 1 fail vì test kỳ vọng facts version cũ; đã sửa rồi chạy lại. Không cộng hai lượt. |
| BE targeted cuối | Sau bổ sung provider versions vào trace snapshot: `TransferRiskAssessmentTest`, `TransferRiskAssessmentControllerTest`, `SystemOneAdvisoryClientTest`, `AdvisoryAssessmentTraceUnitTest`: BUILD SUCCESSFUL 1m50s; XML 43 pass, 1 hosted opt-in skip. Lượt 61 pass trước đó có phạm vi khác, không cộng. |
| FE build | `pnpm build` exit 0; Vite 3506 modules, cảnh báo chunk >500 kB và annotation thư viện. |
| Docker build/deploy | Image `digitalbanking-backend:advisory-scenarios-qa-history-v3-run08` được người dùng build thành công sau lần lỗi TLS ban đầu; chưa xác định nguyên nhân TLS đã hết. Deploy script sau khi sửa tương thích PowerShell 5.1 đã recreate chỉ backend/SMS; image ID `sha256:354b18762ecc3624a960086fc79e931110b4f49e17272cb92cc84bd3e6faf2d5`, backend thực tế khớp image. Database `advisory_scenarios_qa_20261207`, PostgreSQL start time `2026-12-07T01:11:01.401773165Z` và volume được script xác nhận giữ nguyên. Backend/SMS healthy. |

## Thay đổi và version

FE scenarios-v3 được thiết kế gửi một request và validator v2 vẫn tách riêng. Backend đánh giá customer-wide burst sau C1–C5; activity bắt buộc không lấy được trả UNAVAILABLE thay vì NO_WARNING. Rule warning không bị provider xóa; không tạo AI-only warning. Context SystemOne có aggregate không định danh, completeness và version: feature `internal-advisory-v3`, prompt `internal-advisory-v4`, policy `scenarios-qa-v1`, facts `scenario-facts-v2`. Prompt phân biệt incoming vào nguồn với activity của đích. Snapshot policy bổ sung provider feature/prompt/facts version để staff đối chiếu; BE targeted sau thay đổi đạt như bảng trên. Runtime vẫn chưa xác minh.

## Gate đang mở

- FE full rerun 293 pass, 2 opt-in skip; không cộng số test từ các lượt chồng nhau.
- Image QA mới đã deploy local; đối chiếu sâu JAR/source và migration V32 vẫn cần thực hiện. Lỗi TLS ban đầu và lỗi PowerShell template đã vượt qua, không vô hiệu xác minh TLS.
- Runtime thật v3/v2, C1–C5, burst đổi đích, provider SUCCESS/timeout/error, trace/RBAC và OTP/idempotency/ledger/audit cần kiểm trên image mới.
- Browser critical flow và latency có đối chứng vẫn mở; jsdom không thay browser và replay không thay đo tạo giao dịch mới.
- BA/Risk/Security/Privacy, UI review, production rollout và merge chưa được duyệt. Không stage/commit/push/merge.
