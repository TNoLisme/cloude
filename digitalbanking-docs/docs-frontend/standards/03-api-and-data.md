# API, dữ liệu và xử lý lỗi

> FE-REL-V1-AUDIT-14 ghim YAML v1 từ nhánh BE audit và sinh lại types. Preview v2 tiếp tục dùng YAML và parser v2. [Bàn giao](../management/26-audit-be-v14-compatibility.md).

| Thuộc tính | Giá trị |
|---|---|
| Dự án / mã | Digital Banking MVP / FE-API |
| Phiên bản / ngày | 1.0 / 08/11/2026 |
| Trạng thái tài liệu | Hoàn thành |
| Phê duyệt tài liệu | Người phụ trách Frontend xác nhận trong chat ngày 09/11/2026 |
| Owner / reviewer | Frontend / Backend, QA |

## 1. Nguồn và client

Nguồn là [[digitalbanking-docs/docs-common/07. API contracts.md]], [[digitalbanking-docs/openapi/digital-banking-v1.yaml]] và [[digitalbanking-docs/openapi/README.md]]. Base path /api/v1. OperationId trong feature phải có trong YAML baseline.

Ngày 23/11/2026 generated v1 được sinh từ OpenAPI 1.1.0 của dev2: `AccountDetail.owner` là `AccountOwner` gồm customerId/status, không có fullName; Admin proposal/decision cần Idempotency-Key và transfer terminal replay giữ 201/422. V2 mock là snapshot riêng, không chứng minh BE v2. Điều phối session v1/API thật và mutation vẫn chờ GAP-05/08 cùng kiểm chứng. [[digitalbanking-docs/docs-frontend/evidence/FE-FND-02-V1/2026-11-23-282de76/run-01.md]].

Adapter read-only v1 cho `getMyProfile`, `listAccounts`, `getAccount` có schema check và chỉ chấp nhận base `/api/v1`. Ngày 24/11/2026 FE-02-01-V1-API đã gắn vào session/UI customer, cancel/xóa cache theo phiên; HTTP QA thật của ba GET và ownership 403 đạt. Browser end-to-end còn bị chặn tại auth response do INT-10: BE trả permission codes trong `user.privileges`, trái enum OpenAPI v1.1.0; không tự nới parser. [[digitalbanking-docs/docs-frontend/evidence/FE-FND-02-V1-READ/2026-11-23-9832fa7/run-01.md]], [[digitalbanking-docs/docs-frontend/evidence/FE-02-01-V1-API/2026-11-24-eb4e2e7/run-01.md]].

Transport dùng chung đã tham chiếu type Problem v1 và kiểm bằng các example YAML v1 cho 422 replay, 428 và 409 Retry-After. Unit dùng fetch double, không gửi POST hay chứng minh runtime/idempotency/binding BE. [[digitalbanking-docs/docs-frontend/evidence/FE-FND-02-V1-TRANSPORT/2026-11-23-44c0a77/run-01.md]].

## API-CLIENT-01 — Transport tập trung

shared/api sở hữu base URL, credentials include, header CSRF/correlation, timeout, JSON/Problem Details, xử lý 204 và download stream. Feature gọi function theo operationId. Sinh types từ YAML hiện hành bằng công cụ được chốt tại ADR-001, file generated có quy trình regeneration/check trong CI.

Audit Export v1 theo DEC-INT-025 dùng nhánh `download` của shared API client. Phản hồi thành công phải là HTTP 200, đúng MIME và attachment. Adapter `exportAudit` kiểm tên file và phần mở rộng, FE dùng Blob tạm để giao file cho trình duyệt. Lỗi vẫn qua Problem/correlation/session callbacks. Tác vụ xuất chạy theo thao tác người dùng và tôn trọng `Retry-After` khi nhận 429.

Mọi request có cancellation, bỏ qua kết quả response cũ sau khi user/filter/session đổi. Abort một request mutation chỉ hủy chờ phía browser, trạng thái server vẫn cần query lại. Timeout theo 07, giá trị hiện 10 giây cho API thường. API env và build contract theo local guide.

## API-DATA-01 — Kiểu dữ liệu và định dạng

| Kiểu | Giao ước FE |
|---|---|
| ID | String xuyên suốt route/DTO/query, tránh ép sang Number |
| Money | Decimal string đúng schema Money, payload có 2 chữ số thập phân |
| Tính toán tiền | Integer minor units bằng BigInt hoặc decimal implementation được review, parse/format tập trung |
| Instant | ISO UTC có Z, chuyển timezone khi hiển thị |
| LocalDate | Giữ ngày nghiệp vụ, tách khỏi Instant |
| Account number | String giữ số 0 đầu. Self v1 dùng accountNumber theo DEC-SELF-FULL-NUMBERS-20261212; staff/transaction vẫn dùng accountNumberMasked |
| Unknown enum | Fallback nhãn trạng thái chưa hỗ trợ, giữ dữ liệu an toàn và vô hiệu action chưa hiểu |

Một số DTO cho Money nullable phải hiển thị chưa có dữ liệu. Kiểm tra max length/precision theo YAML. Tránh đi qua floating-point khi parse, tính và serialize tiền. Formatter Intl phải được dùng trên representation giữ đủ precision. Unit test boundary, decimal và ID vượt MAX_SAFE_INTEGER.

## API-PAGE-01 — Filter và phân trang

API mới dùng page 0-based, size tối đa 100 và sort whitelist theo endpoint. UI có thể hiển thị trang bắt đầu từ 1 rồi chuyển đổi tập trung. Đổi filter/size/sort reset page về 0. Query key chứa user/scope/filter/page/sort và loại bỏ giá trị undefined theo chuẩn chung.

From inclusive và to exclusive theo 07. Khoảng ngày UI được chuyển thành hai mốc UTC theo timezone cấu hình. Giữ asOf từ response khi hiển thị snapshot. Filter URL chỉ giữ field đã phân loại an toàn theo FE-SEC-03.

## API-ERR-01 — Lỗi và thông báo

Parse Problem Details với code, correlationId, retryable và errors khi có. Map code sang tiếng Việt trong một catalog chung, feature thêm nội dung ngữ cảnh qua interface catalog. Với response HTML/JSON hỏng hoặc mất kết nối, tạo lỗi transport có mã nội bộ và correlation nếu có.

| Nhóm | Hành vi mặc định |
|---|---|
| 400 validation | Map errors.field vào form theo allowlist, lỗi còn lại ở ErrorPanel |
| 401 | Phân biệt lỗi OTP/challenge với hết session theo code, FE-AUTH-01 |
| 403 | Hiển thị từ chối, kiểm tra CSRF/session theo contract, giữ correlation |
| 404 | Resource không tìm thấy, action quay lại danh sách |
| 409 | Phân nhánh theo code, in-progress theo API-RETRY-01, conflict yêu cầu refresh/đối chiếu |
| 410 / 423 | Challenge expired/locked, FE-AUTH-03 |
| 422 | Lỗi nghiệp vụ, transfer FAILED nếu body xác nhận, dữ liệu số dư/hạn mức refetch |
| 428 | Điều phối step-up, giữ payload/key gốc |
| 429 | Tôn trọng Retry-After, hiển thị thời gian có thể thử lại |
| 5xx / timeout | Phân biệt read retry và mutation chưa rõ kết quả |

Không đưa raw stack/detail nhạy cảm vào UI/log. Hiển thị thông báo fallback an toàn khi code chưa biết.

## API-RETRY-01 — Retry và kết quả chưa rõ

P2 Admin UI/mock v1 được người điều hành chốt 03/12/2026: proposal/decision giữ cùng key/body memory; retry thủ công tối đa 3 lần/15 phút monotonic từ send đầu. 428 continuation không tính retry; tôn trọng Retry-After cả write/verify/fallback. Guard giữ cờ không dữ liệu qua reload/actor change; chỉ response terminal hợp lệ của live intent mới tự xóa cờ. Sau lỗi/unknown/reload, đọc lại list/detail và xác nhận đối chiếu trước intent mới; xác nhận không phải BE proof. Không persist key/body/credential hoặc tự tính binding/version. Server semantics theo common 07 §5.6; API thật sau duyệt UI. Các đoạn “admin chưa chốt” bên dưới giữ lịch sử trước chốt P2. [Run-02](../evidence/FE-05-02-MAKER-CHECKER/2026-12-03-c1092cc/run-02.md).

GET có backoff giới hạn, tôn trọng Retry-After và dừng khi logout/unmount/đổi filter hoặc lỗi không retryable. Mức đề xuất FE là tối đa 3 lần cho lỗi mạng/5xx/429 hợp lệ, phải được chốt cùng chính sách nguồn trước implementation.

Mutation chỉ retry qua flow biết tính idempotent. POST /transfers giữ nguyên key và payload theo API-IDEM-01, xử lý 428 hoặc IDEMPOTENCY_IN_PROGRESS theo contract. Admin create/review chưa có bảo đảm idempotent đầy đủ thì tra cứu approval/flag trước khi gửi lại, theo GAP-08.

PENDING chỉ poll GET theo reference với khoảng chờ/backoff có giới hạn. Đề xuất FE tối đa 60 giây trên trang đang mở rồi chuyển action kiểm tra thủ công, chờ FE/BE review. Reconcile phía server có thể dài hơn polling UI.

## API-IDEM-01 — Transfer intent

Khi xác nhận form, tạo một intent chứa payload chuẩn hóa và key ngẫu nhiên không có PII. Khóa payload khi gửi/step-up/unknown. Retry cùng ý định dùng cùng key/body, kể cả sau verify step-up.

409 IDEMPOTENCY_CONFLICT yêu cầu đối chiếu, 409 IN_PROGRESS chờ Retry-After. 428 có thể xảy ra trước khi transfer tồn tại. 201/202/422/body được diễn giải theo 07 và schema, chỉ COMPLETED server xác nhận mới thành công. Idempotent-Replayed chỉ xác nhận replay.

Nếu có reference thì query getTransfer. Chưa có reference và reload mất key/intent theo GAP-09, UI dẫn tới lịch sử để xác minh trước khi tạo intent mới. Key/payload chưa được chốt lưu bền trong browser. Server TTL từ nguồn, UI không tự coi hết TTL là giao dịch chưa xảy ra.

**GAP-09 / DEC-INT-023, 28/11/2026:** FE chọn BE hiện hữu, không persist key/payload. Guard ghi cờ không dữ liệu trước callback gửi ở GAP-08 sau này; Web Locks serialize admission/ack, lỗi storage/lock fail closed. Chỉ GET terminal đúng reference đã bind trong memory của live attempt mới tự xóa cờ; PENDING/404/403/timeout và lịch sử rỗng không xóa. Reload/đổi phiên mất binding nên phải đối chiếu history/tra soát; không tự ghép dòng lịch sử theo amount/time. Acknowledge manual là khai báo người dùng đã xác định kết quả cũ, không phải BE proof; không tự gửi lại. Lát GAP-09 chỉ GET thủ công một lần/click, chưa áp poll/retry budget và chưa mở POST. Handoff [[digitalbanking-docs/docs-frontend/management/17-gap09-fe-recovery-decision.md]].

## API-CACHE-01 — Cache và invalidation

Query key bắt đầu bằng userId và capability scope của session hiện tại. Account/history/limit cập nhật sau transfer xác nhận terminal. Approval mutation invalidate list/detail và dữ liệu đích khi applied. Fraud review invalidate flag list. Logout/đổi user hủy request, xóa cache/intent.

Thông tin tài chính lấy authoritative server, stale data có asOf và action refresh. Secret/challenge proof theo FE-SEC-03. CacheTime/staleTime cụ thể được chốt theo loại dữ liệu khi implementation, ghi tập trung tại shared/api.

## 2. Phụ thuộc

[[digitalbanking-docs/docs-frontend/management/03-work-tracker.md]] giữ GAP-05/08/09 và task FE-FND-02. Session/step-up tại [[digitalbanking-docs/docs-frontend/standards/04-auth-and-security.md]].

## 3. Hiện thực Money/ID ngày 14/11/2026 — được FE duyệt

FE-FND-02-DATA cung cấp `digitalbanking-frontend/src/shared/lib/money.ts` và `id.ts`. Các type Money/ApiId tham chiếu types sinh từ YAML mới, không dùng schema legacy. `moneyToMinorUnits(unknown)` nhận đúng Money wire format và trả BigInt minor units; `minorUnitsToMoney(bigint)` serialize đúng hai decimals, từ chối kết quả âm/vượt precision. `formatMoney(Money)` dùng Intl trên phần nguyên BigInt, ghép hai số thập phân và đơn vị VND để không mất precision. Input sai scale/kiểu/leading zero/whitespace không được tự sửa hoặc làm tròn.

`isApiId/parseApiId` chỉ nhận string theo pattern ID, không đi qua Number hoặc tự thêm giới hạn số nguyên DB ngoài schema. Đây là kiểm tra định dạng; không xác nhận ID tồn tại hay quyền sở hữu. Money 0.00 hợp lệ ở cấp schema; rule amount chuyển tiền >0 thuộc feature/BE, không áp cho số dư hoặc hạn mức nullable. Caller phải phân biệt null/missing trước khi gọi formatter; helper không tự thay chúng bằng 0.

Các utility chưa thay renderer/DTO/client cũ của preview. Unit tests tại shared/lib kiểm tra biên schema, cộng decimal, overflow, format và ID vượt MAX_SAFE_INTEGER. Bằng chứng/thực trạng task tại [[digitalbanking-docs/docs-frontend/evidence/FE-FND-02-DATA/2026-11-14-cfde9ad/run-02.md]]. Đây không phải kết quả tích hợp API hoặc nghiệm thu toàn bộ FE-FND-02.

## 4. Shared JSON client ngày 17/11/2026 — chờ review

FE-FND-02-CLIENT-SESSION bổ sung `src/shared/api/client.ts` dùng cùng HTTP conventions của 07, với `baseUrl` được consumer truyền tường minh. API `request` trả `{status, data, correlationId, requestId, retryAfter, idempotentReplayed}`; lỗi `ApiError` giữ `code`, metadata header và Problem Details riêng. Không ghi đè correlation trong body bằng header. Đây là primitive giữ dữ liệu HTTP theo schema đã duyệt, chưa tiếp nhận semantics Transfer mới trên dev2 vào v2 FE/mock.

Client gửi credentials include/cache no-store, request correlation UUID, mặc định CSRF bắt buộc cho POST; public login chọn optional và vẫn mang CSRF nếu có giá trị đã biết. Hủy bằng AbortSignal, timeout 10 giây theo 07 §2 và invalidate/dispose để hủy mọi request cũ; response vẫn bị loại nếu fetch implementation bỏ qua abort. Không tự retry, refresh token hoặc polling: các budget/policy đề xuất vẫn chờ quyết định của task feature.

204 không parse JSON. HTML/JSON hỏng hoặc Problem sai shape/status trả lỗi transport an toàn; API error message từ catalog chung, không render raw detail. Form errors chỉ bind theo allowlist field; caller dùng ErrorPanel cho phần còn lại. Catalog hiện cung cấp thông báo nền tảng auth/transport/validation và fallback tiếng Việt; nội dung theo feature bổ sung khi triển khai feature. Chỉ AUTH_SESSION_EXPIRED/401 kích hoạt callback hết phiên, không gộp OTP/credential 401 thành logout. Adapter JSON không đọc/ghi cookie HttpOnly và không nhận Bearer; download/stream, query-key factory và feature integrations còn theo task cha.

Chi tiết code/AC/test/giới hạn và cách tái lập: [[digitalbanking-docs/docs-frontend/evidence/FE-FND-02-CLIENT-SESSION/2026-11-17-6bceb5d/result.md]]. Types/YAML v1/v2 và preview legacy chưa được đổi bởi task này.


### FE-04-01-MOCK ngày 19/11/2026 — query GET an toàn

Shared JSON client nhận `URLSearchParams` qua option `query` và ghép sau base/path đã kiểm tra; path tiếp tục từ chối `?`, `#`, traversal. FE-04 chỉ đưa các filter đã đối chiếu từ contract vào query, không tự retry. Chi tiết [[digitalbanking-docs/docs-frontend/evidence/FE-04-01-MOCK/2026-11-18-b9ba604/run-01.md]].
## M5 / v1 — chốt ngày 28/11/2026

DEC-INT-024: transfer chỉ retry POST thủ công cùng immutable key/body, tối đa3 retry trong15 phút monotonic từ send đầu; OTP continuation không tính retry lỗi. Tôn trọng Retry-After. Hết ngân sách hoặc unknown qua reload chỉ đọc/tra soát, không xoay key. 202 phòng vệ PENDING không là runtime promise của BE. GET reference/history theo GAP-09, không lookup-by-key. Chi tiết management/18 và evidence M5 run-04; không mở rộng policy này sang Admin mutation chưa chốt.


## FE-MONEY-INTEGER-UI — 10/12/2026

Theo yêu cầu người dùng trong chat10/12: FE hiển thị tiền nguyên VND khi phần lẻ bằng00 (25.000.000 ₫); nếu API có phần lẻ khác0, giữ chính xác phần lẻ, không làm tròn/cắt. Đây là lựa chọn người dùng trả lời trực tiếp trong cùng chat. Ô nhập tiền nhận chữ số nguyên không âm (transfer/limit vẫn phải >0 và đúng trần/policy), placeholder/inputMode numeric; không chấp nhận dấu thập phân/âm/ký pháp khoa học. Helper wholeVndToMoney chuẩn hóa leading zeros, kiểm Money precision và thêm .00 cho request; schema/API/BE không đổi. Các filter URL/API vẫn canonical Money; hydrate input từ giá trị .00 thành số nguyên. Payload review/retry/idempotency dùng body đã canonical, không Number conversion. Formatter formatMoney/formatMinorUnits dùng BigInt, aggregate có thể vượt giới hạn một field Money. [Phiếu chạy](../evidence/FE-MONEY-INTEGER-UI/2026-12-10-8e7429e/run-01.md). Chưa review UI cuối hoặc nghiệm thu API thật.

### Ngoại lệ form login — 12/12/2026

Theo chỉ đạo người dùng, form login chỉ hiện câu tiếng Việt chung cho AUTH_INVALID_CREDENTIALS; không hiển thị mã hỗ trợ/code, các lỗi API khác hay map errors.field từ server vào form login. Validation local vẫn giữ; controller tiếp tục phân loại lỗi, tuân thủ Retry-After và không tự retry. Ngoại lệ chỉ áp dụng form login, không đổi OTP hoặc màn bootstrap riêng. [Phiếu quyết định và checks](../evidence/FE-01-01-LOGIN-MESSAGES/2026-12-12-f9e549f7/run-01.md).

### DEC-SELF-FULL-NUMBERS-20261212 — tương thích khi triển khai

OpenAPI v1.10.0 self schemas bắt buộc phone nullable/accountNumber string. FE v1 parser cho phép field mới vắng trong rollout BE cũ: khi undefined hiển thị masked cũ; khi phone=null hiển thị Chưa cập nhật, không dùng mask làm số đầy đủ. Không đổi shared staff parser (vẫn strip plaintext fields); không nới v2 Draft. Bản BE mới phải có field theo contract, được kiểm bằng HTTP tests.
