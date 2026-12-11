# FE-REL-V1-AI-ADVISORY — Run 02: chẩn đoán hosted SystemOne

## 1. Phạm vi và trạng thái

- Ngày 09/12/2026, Asia/Bangkok; HEAD `6503c165`, working tree dirty. Giữ 45 file đã staged trước lượt này; không tự stage/commit/push.
- Chỉ fixture tổng hợp, không đọc DB, không deploy/restart, không sửa dữ liệu, threshold, dependency, credential hoặc config local.
- Không có `.codegraph`; không index. Không tìm thấy `Test-AdvisoryHosted.ps1` trong các thư mục script đã kiểm; dùng Gradle wrapper và Java 21 tại đường dẫn người dùng cung cấp.
- Nguồn: AGENTS, DECISIONS (DEC-AI-04/05), API §8.3.3, module/security/database contracts, advisory design/acceptance, OpenAPI 1.9.0, BE-AI-05, FE README/lifecycle/tracker và source adapter/parser/service/tests hiện hành.
- Giữ nguyên [run-01 FAILED](run-01.md). Câu kết luận ở run-01 rằng proxy/model không trả lời kịp **không đủ bằng chứng**: OptionalDouble rỗng không phân biệt HTTP error, parse/validation hay timeout. Phiếu này hiệu chỉnh kết luận, không đổi FAILED cũ thành PASS.

## 2. Phase A — cấu hình, chưa gọi provider

| Hạng mục | Quan sát |
|---|---|
| Base URL local | `https://sys1-proxy.uaiymygf.workers.dev/v1` |
| Endpoint thực tế | `/v1/systemone`; không nối `/systemone` hai lần |
| API key | Có; chỉ kiểm presence, không in giá trị/header/một phần key |
| Primary | `cf/@cf/cloudflare/clef-omni` |
| Fallbacks | `cf/@cf/cloudflare/clef-flash`, `cf/@cf/cloudflare/clef`; không blank/trùng |
| Timeout local | `.env` = 2s; YAML/AppProperties default = 4s |
| Assessment budget local | `.env` = 2000ms; YAML/AppProperties default = 4500ms |
| FE source | `advisoryTimeoutMs = 5000` |
| Ngưỡng | Giữ QA yellow 0.70 / red 0.90; không đọc/sửa DB runtime |
| Skip trước network | Median null hoặc remaining null/<60ms → SKIPPED; khác provider failure |
| Disabled | Factory disabled trả DISABLED, kể cả overload scenario |
| Fallback deadline | Chung một deadline; giữ 200ms/model chưa thử, không cấp lại toàn timeout |

Không suy cấu hình runtime container từ source hoặc `.env`; không đọc secret của container/process. Chỉ nạp whitelist provider cần thiết vào biến môi trường tiến trình chạy test, không đặt key ở command-line, khôi phục/xóa trong `finally`.

Test cũ dùng timeout 5s hardcoded, gọi `score()` và thiếu scenario/recipient activity mới. Đã thay bằng test opt-in `SystemOneDiagnosticsTest`, gọi implementation thật qua overload `scoreWithOutcome(features, rule, scenario, remaining)`, không mock/default-method bypass.

Fixture cố định: amount 280000, sender median 100000, history count 5, prior recipient count 0, rule NO_WARNING, selected case null; recipient age 20 ngày, 14 cửa sổ nền hợp lệ đều không hoạt động, W0 zero activity. Medians zero, ratios null; không có ID, raw history hoặc mô tả tự do. Phiên bản: feature `internal-advisory-v4`, prompt `internal-advisory-v5`, facts `scenario-facts-v2`, recipient `recipient-activity-v1`.

## 3. Thay đổi code

- [SystemOneAdvisoryClient.java](../../../../../digitalbanking-backend/src/main/java/com/simulatedbank/banking/fraud/domain/SystemOneAdvisoryClient.java): observer package-private cho test, lưu từng attempt thay vì chỉ kết quả cuối; model, budget, setup/HTTP/total elapsed, HTTP status, content-type đã phân nhóm, bytes, outcome, stage, exception class và schema allowlist. Không có production log, DB field hoặc customer schema mới. Schema summary chỉ tính khi bật observer. Observer lỗi không thay outcome.
- [SystemOneSyntheticContract.java](../../../../../digitalbanking-backend/src/main/java/com/simulatedbank/banking/fraud/domain/SystemOneSyntheticContract.java): lỗi chuẩn hóa theo parsing_json / locating_answer / validating_score. Giữ contract number hữu hạn [0,1], không chấp nhận string/out-of-range hoặc tạo điểm 0. Body rỗng được nhận diện tại parsing_json.
- [SystemOneDiagnosticsTest.java](../../../../../digitalbanking-backend/src/test/java/com/simulatedbank/banking/fraud/domain/SystemOneDiagnosticsTest.java): local stub + hai hosted opt-in tests riêng, diagnostics chỉ field/type cho phép, không raw body/header/message. Phân biệt thời gian chờ headers và đọc body; connect chỉ phân loại khi có HttpConnectTimeoutException, không đo riêng DNS/TLS.
- [SystemOneAdvisoryClientTest.java](../../../../../digitalbanking-backend/src/test/java/com/simulatedbank/banking/fraud/domain/SystemOneAdvisoryClientTest.java): chuyển hosted test cũ sang DiagnosticsTest; sửa fixture 14 windows/5 incoming-active windows thành median 0 và ratio null.
- Rà cuối: giữ hành vi kết thúc khi serialization lỗi; deadline attempt lấy trực tiếp từ deadline chung trừ reserve; ngừng chain khi HTTP 401/403/429, không thử tiếp key/model vô ích. Regression local kiểm cả stop và fallback invalid-body→SUCCESS. Giữ HTTP status nhận được khi body quá lớn hoặc hết thời gian đọc.

## 4. Phase B — local deterministic tests

Java 21 và Gradle wrapper/dependencies hiện có; không full FE, không DB suite. Lệnh cuối dùng tên lớp glob có phạm vi cụ thể để tránh sai package:

```powershell
.\gradlew.bat test --no-daemon `
  --tests '*SystemOneDiagnosticsTest' `
  --tests '*SystemOneAdvisoryClientTest' `
  --tests '*SystemOneSyntheticContractTest' `
  --tests '*PreTransferAdvisoryServiceTest' `
  --tests '*TransferRiskAssessmentControllerTest' `
  --tests '*JdbcAdvisoryExplanationTest'
```

Kết quả trước hosted (00:37 giờ local): 61 test entries = 60 pass + 1 hosted opt-in skip, 0 fail. Gồm Diagnostics 4, Client 15, Contract 3, Service 15, Controller 20, Explanation 4. Không gộp với lượt cuối thành số test độc nhất.

Các lỗi trong quá trình chạy được giữ minh bạch:
- Lượt local đầu: 34 entries, 1 fail, 1 skip; lỗi stage body rỗng là locating_answer thay vì parsing_json. Đã sửa nhận diện MissingNode; chạy lại đạt.
- Một lệnh hosted-chain ghi sai package nên `No tests found`, không gửi HTTP; đã sửa filter và chạy lại một lần.
- Lượt rà sau restart có filter sai package cho 5 lớp nên chỉ chạy controller 20/20. Không dùng BUILD SUCCESSFUL đó để khẳng định 6 lớp đạt; chạy lại bằng các filter class cụ thể bên trên.

Contract local đã kiểm: 200 valid; 401/403/429/500/503 giữ status; HTML/plaintext/empty/JSON hỏng; thiếu answers/suspicious_transfer; answer null/sai kiểu; type sai; score null/string/out-of-range/overflow; NaN/Infinity token không hợp lệ; cap 8192 bytes; chậm trước headers và trong body; budget/median thiếu không network; deadline chung và fallback; không lộ marker key/body trong diagnostics. Đây là stub, không phải hosted/model thật.

## 5. Phase C/D — hosted thật, tổng 2 HTTP attempts

Cả hai dùng cùng fixture/version, host/model/key đã cấu hình, không DB. Không có request health hoặc host khác.

| Run / attempt | Model | Budget attempt | Setup ms | HTTP ms | Total ms | HTTP | Content-Type | Bytes | Outcome | Stage | Exception | Score hợp lệ |
|---|---|---:|---:|---:|---:|---:|---|---:|---|---|---|---:|
| primary-4s / 1, 00:38:32 | cf/@cf/cloudflare/clef-omni | 3999ms | 134 | 2808 | 2975 | 200 | application/json | 133 | SUCCESS | complete | null | 0.0533 |
| configured-chain-2s / 1, 00:43:44 | cf/@cf/cloudflare/clef-omni | 1599ms | 72 | 1452 | 1547 | 200 | application/json | 133 | SUCCESS | complete | null | 0.0533 |

Nguồn: JUnit XML của `SystemOneDiagnosticsTest`, đã đọc ngay sau từng lượt trước khi Gradle ghi đè report cho lượt sau. Thời gian testcase toàn phần tương ứng 3.597s và 1.900s; bảng đo bên trong adapter, không gồm toàn bộ constructor/JVM test setup.

Schema summary cả hai: `root=OBJECT,answers=OBJECT,result.answers=MISSING,suspicious_transfer=OBJECT,type=STRING,noul=NUMBER`. Parser SUCCESS xác nhận type đúng noul và score hữu hạn. Không lưu raw body, arbitrary field names hay error message provider.

Primary-4s dùng override test-only `ADVISORY_DIAGNOSTIC_SECONDS=4`; không sửa timeout app/.env. Chain đọc đúng danh sách model và timeout 2s local, reserve 400ms cho hai fallback. Primary trả thành công nên không gọi fallback. Tổng 2/6 HTTP attempts; dừng sớm, không thử fallback đơn lẻ hoặc probe >4s vì không tái hiện lỗi/timeout. Chain test pass chỉ là harness/diagnostics hợp lệ; SUCCESS của provider được xác nhận riêng từ outcome ghi trên bảng, không suy từ exit code.

## 6. Fallback, trace và phạm vi chứng minh

Controller scenarios-v4 matrix local kiểm SUCCESS dưới 0.70 bỏ warning rule, 0.70/0.899999 YELLOW, 0.90/0.92 RED kể cả rule không warning; TIMEOUT/INVALID_RESPONSE giữ rule WARNING→YELLOW, HTTP_ERROR với rule NO_WARNING→NONE, disabled thiếu config giữ rule. Trace source phân biệt PROVIDER/RULE; service không chuyển lỗi thành score 0. Tests thiếu lịch sử/incomplete dữ liệu và explanation kiểm thông điệp/response theo phạm vi từng test.

Không sửa đường OTP/limit/settlement/ledger/idempotency. Không chạy money-flow runtime, browser hoặc DB trace persistence trong lượt này; không suy thành full flow fallback runtime đã pass. Hosted được chạy trước vài chỉnh sửa chẩn đoán/hardening cuối; sau đó chỉ kiểm local, không gọi hosted lần nữa để săn SUCCESS.

## 7. Kết luận và bàn giao

1. **Vì sao OptionalDouble cũ rỗng?** Chưa xác định: artifact FAILED 5.719s không lưu outcome, HTTP status, stage hoặc exception. Không thể hồi dựng nguyên nhân từ thời gian testcase. Cần diagnostics của một lần tái hiện thất bại hoặc log proxy đã sanitize tương ứng mới kết luận được.
2. **Có HTTP thật không?** Có ở hai probe hiện tại: nhận HTTP 200/133 bytes. Điều này không chứng minh request của lượt FAILED cũ đã đến proxy.
3. **Body contract?** Hai probe hiện tại đúng answers.suspicious_transfer với type noul và numeric finite score. Không có bằng chứng mismatch, HTTP error hoặc auth failure hiện tại.
4. **Lỗi thuộc đâu?** Test cũ thiếu khả năng chẩn đoán là finding xác định. Config local 2s/2000ms lệch default 4s/4500ms là finding xác định, nhưng không giải thích test cũ vốn hardcode 5s. Không quy lỗi lịch sử cho proxy/model/parser khi chưa tái hiện.
5. **Đã sửa/kiểm gì?** Observer nội bộ, parser stage, hosted test outcome đúng overload, fixture median, contract tests và stop auth/rate-limit. Không nới contract/threshold để ép score hoặc màu cảnh báo.
6. **4s có hoạt động?** Có cho một fixture/primary ở lần đo này: total 2975ms, score 0.0533. Không chứng minh SLA, toàn chain 4s, chất lượng phát hiện hoặc runtime bank đã dùng 4s. Chain local 2s cũng SUCCESS trong một lần riêng.
7. **Tiếp theo:** review diff; quyết định đồng bộ deployment config 4s/4500ms trong lượt vận hành được phép. Nếu lỗi tái hiện, chạy test opt-in giới hạn request với observer này, giữ outcome từng model. Không cần tăng timeout production hoặc đổi model/host từ bằng chứng hiện tại.

Không commit/push/stage, không đổi DB/.env/credentials, không in secret/cookie/OTP; giữ evidence cũ và mọi staged changes của người dùng.

## 8. Xác minh cuối

Đang đợi JUnit của lượt targeted cuối sau rà sửa; cập nhật ngay khi kết thúc. Không có hosted attempt mới sau hai request ở §5.
