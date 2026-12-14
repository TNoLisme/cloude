# Chạy local, debug và giao ước build

> Khi ghép BE audit v1.4.0, dùng /api/v1, tắt MSW và cấu hình API_PROXY_TARGET đúng QA. WebAuthn yêu cầu capability và origin/RP tương ứng; môi trường CSP nonce cần ingress điền meta csp-nonce theo header. Xem [bàn giao và lệnh kiểm](../management/26-audit-be-v14-compatibility.md).

> Tích hợp v1 25/11/2026: `dev:api` bật auth và ba GET customer thật qua proxy cùng origin (`http://localhost:5173`, lưu ý `127.0.0.1:5173` bị CORS 403 do `APP_CORS_ALLOWED_ORIGINS` mặc định là `http://localhost:5173,https://localhost:8443`); sau khi sửa projection `AuthResponse.user.privileges` (`INT-10` / `DEC-INT-021`), luồng browser E2E customer (OTP → `/customer` → `/customer/accounts/:accountId` → `/customer/profile` → reload → logout) đã chạy đạt trên QA local và UI M2 được người phụ trách FE chốt ngày 25/11/2026. Chờ review BE/Security trước khi merge `main`. Xem [[digitalbanking-docs/docs-frontend/evidence/FE-BE-INT-10/2026-11-24-ce0d36e/run-01.md]].

> Tích hợp v1 24/11/2026: `dev:api` bật auth và ba GET customer thật qua proxy cùng origin; sau OTP customer vào `/customer`, `/customer/profile`, `/customer/accounts/:accountId`. BE QA `740ab5f` hiện trả permission code trong `AuthResponse.user.privileges` trái `PrivilegeCode` OpenAPI v1.1.0, nên browser chặn response sau OTP (INT-10). Không nới parser hoặc coi đây là bản demo đã nghiệm thu. Xem [[digitalbanking-docs/docs-frontend/evidence/FE-02-01-V1-API/2026-11-24-eb4e2e7/run-01.md]].

> FE-02-01 ngày18/11: đã có preview customer v2 riêng theo chốt user tại `/customer?customerPreview=v2`; mock fixture được seed cho preview và không chứng minh API thật. Xem chi tiết tại [[digitalbanking-docs/docs-frontend/evidence/FE-02-01/2026-11-18-b9ba604/run-02.md]].

## FE-02-01 — Xem customer mock riêng

Chạy `pnpm dev:mock --port 5174` từ digitalbanking-frontend rồi mở `http://127.0.0.1:5174/customer?customerPreview=v2`. Đây là viewer fixture riêng, không phải trang đích sau login: dùng sidebar/nút mobile chuyển tài khoản/hồ sơ, “Xem chi tiết tài khoản” mở detail và quay lại. Mở “Điều khiển bản xem thử” chọn dữ liệu mẫu/rỗng/tải chậm/lỗi dịch vụ; hai nút fixture403 (account3002 của customer khác) và404 (account9999) giúp xem lỗi. Chuyển về Dữ liệu mẫu để xem bình thường; link auth v2 dẫn bản login/session riêng.

Fixture seed chỉ có customer tổng hợp, không dùng dữ liệu thật. Không cung cấp PIN/transfer/history, role staff hay backend session/security. Nếu mở trực tiếp detail, giữ query `customerPreview=v2`. Không tự suy diễn browser/mock là bằng chứng ownership server; xem result và phiếu chạy để biết các kiểm tra, giới hạn và lỗi còn theo dõi.


| Thuộc tính | Giá trị |
|---|---|
| Dự án / mã | Digital Banking MVP / FE-LOCAL |
| Phiên bản / ngày | 1.2 / 09/11/2026 |
| Trạng thái tài liệu | Hoàn thành |
| Phê duyệt v1.2 | Người phụ trách Frontend chốt trong chat ngày 09/11/2026 |
| Baseline đã chốt | Nội dung trước phần bổ sung design được người phụ trách FE xác nhận ngày 09/11/2026 |
| Owner / reviewer | Frontend / Backend, Cloud, QA |

## 1. Điều kiện chuẩn bị

Thư mục làm việc FE là digitalbanking-frontend. FE-FND-01 cung cấp source, package/lockfile và cấu hình môi trường. FE-FND-02 cung cấp client/DTO và scripts kiểm tra contract. Tại baseline nguồn main@f6ae7ec, các đầu ra này đang được theo dõi trong [[digitalbanking-docs/docs-frontend/management/03-work-tracker.md]].

Chốt runtime, package manager và UI library theo ADR-001 trước khi cài dependency. Backend và dữ liệu QA cần được chuẩn bị cùng phiên bản contract trước kiểm tra tích hợp. Các tên lệnh bên dưới là giao ước cần hiện thực trong package đích, trạng thái cung cấp theo task tương ứng.

## 2. Quy trình thiết lập và phát triển

1. FE-FND-01 đưa source/assets/config/tests vào digitalbanking-frontend theo mục công việc tiếp theo trong tracker.
2. Tạo package, pin runtime/packageManager, lockfile và public env example theo ADR-001.
3. FE-FND-02 sinh DTO từ ../digitalbanking-docs/openapi/digital-banking-v1.yaml, hiện thực transport/session và kiểm tra schema.
4. Cài dependency bằng lockfile đã pin, cấu hình dev proxy/API base theo môi trường được cấp.
5. Chạy dev, kiểm tra getSession/login và account trên backend đích theo FE-01/02.
6. Chạy các gate tương ứng, ghi kết quả cùng commit/môi trường vào task và evidence.
7. PR cung cấp package phải cập nhật chính xác lệnh setup/dev/test/build tại tài liệu này.

## 3. Giao ước scripts đích

Các tên lệnh dưới là đầu ra cần hiện thực trong package mới ở FE-FND-01/02, trạng thái thực tế theo tracker.

| Lệnh đích | Trách nhiệm |
|---|---|
| pnpm install --frozen-lockfile | Cài dependency tái lập bằng phiên bản packageManager đã pin |
| pnpm dev | Chạy FE dev server/proxy theo env local |
| pnpm lint / pnpm typecheck | Kiểm tra lint và TypeScript strict |
| pnpm test | Unit/component với Vitest |
| pnpm api:generate / pnpm api:check | Sinh types và kiểm tra drift OpenAPI |
| pnpm format:check | Định dạng |
| pnpm build / pnpm preview | Build dist và xem build local |
| pnpm test:e2e | Browser E2E theo môi trường QA |

Runtime/package manager/version chính xác theo 05 và ADR-001, pin trong file môi trường, packageManager và lockfile. Ghi output lệnh/phiên bản trong evidence.

## 4. Giao ước môi trường

| Cấu hình | Vai trò và bảo mật |
|---|---|
| VITE_API_BASE_URL | Public build-time API path, đề xuất mặc định /api/v1 |
| API_PROXY_TARGET | Dev server target, chỉ cấu hình công cụ local |
| VITE_APP_TIME_ZONE | Public timezone hiển thị, tên cuối cùng chốt khi tạo package |
| QA base URL / fixture identity | Cấu hình test riêng, secret cấp qua env QA và kênh riêng |

Dev env example chứa placeholder. VITE_* xuất hiện trong bundle, chỉ nhận public config. Cookie HttpOnly/Secure và CSRF cần topology local HTTPS/proxy được BE thống nhất tại GAP-05. Dùng cùng hostname/origin giữa login và API để kiểm tra cookie chính xác.

## 5. Debug theo triệu chứng

| Triệu chứng | Kiểm tra |
|---|---|
| Reload về login | getSession status/code, cookie flags/path/origin, FE-AUTH-01 và GAP-05 |
| POST 403 | CSRF/current session và capability theo GAP-07 |
| OTP sai gây logout | Interceptor đang nhầm AUTH_OTP_INVALID với session expired |
| Transfer 428 lặp | Intent/key/body có giữ nguyên, challenge purpose/binding đã đúng |
| History rỗng hoặc trang sai | Page 0-based, filter UTC, scope/accountId và page reset |
| Số tiền sai | Money string/BigInt hoặc decimal conversion theo API-DATA-01 |
| Deep link 404 | Static host SPA fallback và /api routing |
| UI source chưa ở thư mục đích | Kiểm tra đầu ra FE-FND-01 trong tracker và đường dẫn digitalbanking-frontend |

Log chỉ metadata an toàn theo FE-SEC-03, correlation dùng để phối hợp BE.

## 6. Build và static hosting

SPA build tạo dist theo công cụ đã chốt. Handoff cho Cloud gồm commit, toolchain/lockfile, public env, build command và artifact checksum. Static host phục vụ asset đúng content-type, fallback các app route về index.html. /api/v1 đi backend, API 404 giữ response API. TLS/cookie/CORS và cache policy được đối chiếu 08.

Đề xuất cache index.html revalidate và asset tên có hash cache dài hạn, Cloud review theo [[digitalbanking-docs/docs-common/08. Deployment infrastructure.md]]. Refresh deep link, session bootstrap, mutation CSRF và logout phải smoke test trên topology triển khai.

## 7. Liên kết

[[digitalbanking-docs/docs-frontend/management/03-work-tracker.md]] giữ trạng thái. [[digitalbanking-docs/docs-frontend/guides/02-demo-and-handover.md]] giữ checklist bàn giao. Backend đích cần được hiện thực và xác nhận readiness trước chạy integration.

## 8. Cập nhật design khi làm UI

Mở file của Screen ID tại [[digitalbanking-docs/docs-frontend/design/README.md]] trước khi sửa UI. Khi tạo màn chưa có code, điền khung mô tả trong file đã tạo. Khi sửa màn đã có code, cập nhật phần component/style/state/responsive và nguồn commit, ghi PR/evidence theo [[digitalbanking-docs/docs-frontend/design/README.md#UI-DOC-01 — Cập nhật theo màn hình]].

## 9. Preview mock được cung cấp ngày 13/11/2026

Node 22.14.0, pnpm 10.34.9, Vite 7.3.8, Ant Design 5.26.7; các dependency được pin trong package/lockfile của digitalbanking-frontend. Chạy `pnpm install --frozen-lockfile`, sau đó `pnpm dev:mock --port 5174`; mở http://127.0.0.1:5174/customer và dùng thanh chọn màn/trạng thái. `pnpm dev` cũng mặc định mock. Từ FE-01-01-V1-API, `pnpm dev:api` mở entry auth v1, không khởi động MSW/legacy; API/browser QA chưa nghiệm thu.

## FE-01-01-V1-API — chạy auth với BE QA local

BE QA dùng `compose.yaml` và `compose.qa.yaml` theo [[digitalbanking-docs/docs-backend/deployment/qa-backend-local.md]], profile `local`, API mặc định `http://localhost:18080/api/v1`. Cần Docker Engine chạy và cấu hình QA/secret dùng một lần theo tài liệu BE. Từ `digitalbanking-frontend`, dùng Node/pnpm đúng phiên bản project, đặt `API_PROXY_TARGET=http://localhost:18080`, `VITE_API_BASE_URL=/api/v1`, `VITE_ENABLE_MOCKS=false`, rồi chạy `pnpm dev:api`; mở `/login` trên cùng hostname với API/proxy. Không nhập tài khoản thật vào local QA. Trong phiên chat 23/11/2026 Docker Engine chưa kết nối, nên đây là hướng dẫn tái lập, chưa phải kết quả browser đã đạt.

Entry v1 gọi `POST /auth/login` nhận `202 LOGIN_NEW_DEVICE`, verify OTP qua `POST /auth/otp/verify`, bootstrap/reload qua `GET /auth/session` lấy CSRF mới và logout `POST /auth/logout` với `X-CSRF-Token`. Cookie `DB_SESSION` do BE cấp/xóa và browser gửi qua `credentials: include`; FE không đọc cookie hoặc lưu token. Màn sau login hiện là phiên metadata chung; customer dashboard v1 sẽ nối ở FE-02-01-API. Bản mock v2 vẫn xem riêng ở `?authPreview=v2` trong `dev:mock`.

Người dùng đã duyệt fixture chỉ xem và khóa thao tác thiếu contract. MSW đáp ứng auth/account theo YAML mới; adapter UI tách biệt cho source cũ chưa đồng bộ, không bổ sung contract BE. Không cần đăng nhập; persona tổng hợp chỉ phục vụ xem bố cục. Form legacy bị khóa, không nhập thông tin thật. Staff lookup có fixture sau khi nhập 0900000123; các nút ghi bị khóa.

Scripts hiện có: typecheck, test, api:generate/check, format/check, build/preview. Đã bổ sung lint/check trong FE-FND-01-TOOLING; chưa có test:e2e, RHF/Zod mới dùng cho thanh preview; không coi các task cha đã hoàn thành. Xem README package và [[digitalbanking-docs/docs-frontend/evidence/FE-FND-02-MOCK/2026-11-13-c1760f1/run-01.md]].

## 10. Gate nền tảng FE-FND-01-TOOLING

`pnpm lint` chạy ESLint 10.14.0 với recommended JS/TypeScript, rules-of-hooks và exhaustive-deps, zero warnings. Generated types và MSW worker không được lint thủ công. `pnpm check` chạy lần lượt lint → typecheck → api:check → format:check → test → build và dừng nếu có lỗi. Các script format bao gồm eslint.config.js. Node engine yêu cầu tối thiểu 22.14.0 và dưới 23, khớp .node-version/CI.

Workflow `.github/workflows/frontend.yml` dùng Actions pin SHA, Node từ .node-version, pnpm từ packageManager, `pnpm install --frozen-lockfile` và `pnpm check`; trigger PR hoặc push frontend/main có thay đổi FE/OpenAPI/workflow. Chưa chạy trên GitHub trong lần này. Browser E2E/API thật và các GAP scope/security vẫn là gate riêng. Chi tiết clean install ở [[digitalbanking-docs/docs-frontend/evidence/FE-FND-01/2026-11-14-cfde9ad/run-01.md]].

## Shared client/session mock v2 — 17/11/2026

Phần mới FE-FND-02-CLIENT-SESSION (17/11/2026) hiện là module nền tảng, chưa thay route preview. Chạy tập trung từ digitalbanking-frontend: `node node_modules/vitest/vitest.mjs run src/shared/api/client.test.ts src/shared/auth`. Full gate dùng scripts package theo quy trình hiện hành. [[digitalbanking-docs/docs-frontend/evidence/FE-FND-02-CLIENT-SESSION/2026-11-17-6bceb5d/result.md]] ghi kết quả, code và giới hạn. Không dùng dev:api để chứng minh controller v2 đã tích hợp; runtime v2 vẫn cần readiness BE/Security.

## FE-01-01 — xem login/session mock v2 (17/11/2026)

Từ `digitalbanking-frontend`, chạy `pnpm dev:mock --port 5174`, mở `http://127.0.0.1:5174/login?authPreview=v2`. Lần chạy này Vite báo ready tại port5174 và HTTP local được kiểm tra; công cụ browser tích hợp timeout và native Chrome approval timeout nên chưa xác nhận UI trong browser. Nếu port bận, dùng đúng port Vite báo. Link “Xem đăng nhập v2” cũng có ở thanh viewer cũ. Đây là mode dev mock riêng; `dev:api` và build production chưa nối UI v2.

| Cách thử | Kết quả fixture dự kiến, cần review browser |
|---|---|
| fixture-customer / fixture-only | Login200, màn “Phiên hiện tại”, chỉ metadata và logout |
| fixture-mfa / fixture-only | Login202, OTP ban đầu123456; nút “Xem mã OTP fixture” trên toolbar lấy mã hiện tại |
| Nhập000000 | OTP sai; resend tạo mã fixture mới, mã cũ không còn hợp lệ, attempts giữ theo server fixture |
| fixture-invalid / fixture-only | Credential401, giữ username/xóa password |
| fixture-locked / fixture-only | Account423 |
| Toolbar → Chưa đăng nhập / Khôi phục fixture đã đăng nhập | Mở lại kịch bản rõ ràng, reset fixture của preview |
| Toolbar → Khôi phục chậm / Lỗi khôi phục phiên | Loading1500ms hoặc503 một lần; retry rõ ràng/đến login |
| Toolbar → Lỗi logout máy chủ → login rồi logout |503 một lần; clear UI/flag, báo chưa xác nhận máy chủ; kiểm tra lại phiên có thể khôi phục trong cùng trang |
| Toolbar → OTP đã hết hạn → fixture-mfa | Challenge hết hạn, khóa verify/resend, còn đăng nhập lại |

Chọn dropdown rồi “Mở kịch bản”. Mã/password trên là dữ liệu tổng hợp, không dùng thông tin thật. Toolbar OTP nằm ngoài flow sản phẩm. Username khác hợp lệ cũng dùng cùng session tổng hợp; đây không phải authentication thực. Fixture TTL/attempts/các lỗi dùng để xem trạng thái, không tự chốt policy còn mở.

Theo chốt người phụ trách FE17/11, key duy nhất `digitalbanking.fixture.v2.signedIn` có giá trị `1` trong sessionStorage giúp reload dựng lại fixture; xóa khi logout. Không chứa user/password/OTP/CSRF/token; nếu storage bị chặn thì chỉ dùng memory. Challenge không persist. BroadcastChannel fixture chỉ “signed-in/signed-out”, channel session chỉ “invalidate”; tab khác clear UI, dùng “Kiểm tra lại phiên” để đối chiếu fixture. Chưa kiểm chứng ordering/đa tab bằng browser; không coi đây là session/cookie thật hay policy v1/v2 coexistence.

Kiểm tra tự động: `pnpm check`; tập trung: `pnpm test src/features/auth/v2 src/shared/auth/mfa.test.ts src/mocks/v2-auth-persistence.test.ts src/mocks/AuthPreview.test.tsx`. Browser checklist và kết quả chi tiết: [[digitalbanking-docs/docs-frontend/evidence/FE-01-01/2026-11-17-6bceb5d/result.md]]. Không đổi backend baseline, không đóng readiness runtime v2/GAP-05/07/04 và không nghiệm thu FE-01-01 từ mock.

Cập nhật18/11/2026: browser17/11 đã hiển thị login và màn phiên chung sau reload; lỗi first-load đã thêm gate chờ ServiceWorker.controller trước mount. Bản sửa chưa retest browser do IAB18/11 không attach được. Các giới hạn browser nêu trên tiếp tục mở; kết quả cuối ở [[digitalbanking-docs/docs-frontend/evidence/FE-01-01/2026-11-17-6bceb5d/result.md]].

### Xem bố cục mới theo ảnh18/11

URL vẫn `/login?authPreview=v2`. Form mới dùng hình trái/logoDB và Digital Banking bên phải; mobile ẩn hình. Thanh chọn kịch bản/OTP fixture được thu gọn: mở “Điều khiển bản xem thử” ở góc dưới trái trước khi chọn scenario hoặc lấy mã sau resend. User/password/OTP thử và API version không đổi. Có browser smoke login/reload/logout và ảnh1440/768/360 tại [[digitalbanking-docs/docs-frontend/evidence/FE-01-01/2026-11-18-6bceb5d/layout-result.md]]; chưa phải full browser/security acceptance.


### Cập nhật ngày 18/11/2026 — CUSTOMER sau đăng nhập

Người phụ trách FE chốt trong chat: “tôi muốn sau khi đăng nhập thành công thì vào phần dashboard của customer, và trên màn hình chính của customer thì bỏ phần hiển thị trạng thái hoạt động của tài khoản ( đang hoạt động )”. Quyết định này thay thế phần giữ màn phiên chung sau login **đối với CUSTOMER**: trong preview auth v2, người dùng có userType và role CUSTOMER đến tổng quan `/customer?authPreview=v2`, dùng cùng controller phiên; không seed phiên customer riêng. Màn tổng quan không hiển thị status tài khoản; chi tiết vẫn đọc status theo contract. Vai trò khác giữ màn phiên chung; chưa chốt mapping GAP-07. Preview riêng vẫn tồn tại. Bản mock đang chờ review, không chứng minh runtime v2 hay quyền/ownership BE. Chi tiết: [[digitalbanking-docs/docs-frontend/evidence/FE-02-01/2026-11-18-b9ba604/run-03.md]].


### Run-04 ngày 18/11/2026 — trang chủ customer theo ảnh tham khảo

Theo yêu cầu người phụ trách FE trong chat 18/11, trang chủ mock dùng topbar thương hiệu/lời chào, sidebar trắng với icon và vùng active kiểu ảnh tham khảo. Menu chỉ có Trang chủ, Thông tin tài khoản và Hồ sơ của tôi, là các màn v2 đã nối trong FE-02-01. Nội dung chính hiển thị masked account, số dư khả dụng/asOf và thông tin tài khoản đọc từ GET /accounts; không dựng lãi suất, thẻ, vay, hóa đơn, khuyến mãi hoặc số liệu tổng hợp không có nguồn. Transfer/history có contract nhưng UI v2 thuộc task khác nên chưa mở menu ở đây. Dashboard tiếp tục không có nhãn trạng thái; màn chi tiết vẫn hiển thị status. Browser mock đã xem tại `/customer?authPreview=v2`; ảnh và giới hạn ở [[digitalbanking-docs/docs-frontend/evidence/FE-02-01/2026-11-18-b9ba604/run-04.md]]. Chờ review UI, không khẳng định API thật.


## FE-04-01-MOCK — demo customer ngày 19/11/2026

Theo yêu cầu người phụ trách FE ngày 18/11 và tiếp tục ngày 19/11, đã dựng demo CUSTOMER đọc danh sách `/transactions` và chi tiết `/transactions/{reference}` theo v2 FE/mock: status/account/direction/from-to/min-max/page20, masked counterparty, Money string, loading/empty/error và 403/404. `sort` dùng mặc định server theo chốt trong chat ngày 18/11: “Dùng thứ tự mặc định, chờ BE (đề xuất)”; whitelist sort của endpoint vẫn cần BE xác nhận trước bộ chọn. Không triển khai staff scope, transfer mutation/recovery hoặc kết luận quyền BE từ fixture. UI demo còn sửa sau, không ghi duyệt UI. Kết quả và giới hạn tại [[digitalbanking-docs/docs-frontend/evidence/FE-04-01-MOCK/2026-11-18-b9ba604/run-01.md]].

## FE-05-02-MOCK — preview approval chỉ đọc

Trong dev mock đã bật, mở `/staff/approvals?approvalPreview=v2` để xem danh sách và `/staff/approvals/8001?approvalPreview=v2` để xem chi tiết fixture. Đây là preview staff độc lập, không chứng minh session/quyền BE. Thanh kịch bản cho dữ liệu mẫu/rỗng/chậm/lỗi; UI không render `payload/result` và nút duyệt/từ chối bị khóa theo chốt người phụ trách FE ngày 19/11/2026. [[digitalbanking-docs/docs-frontend/evidence/FE-05-02-MOCK/2026-11-19-65bd72f/run-01.md]].

## FE-06-01-MOCK — preview staff đọc customer theo ID

Trong dev mock đã bật, mở `/staff/customers/2001?staffPreview=v2`. ID 2001 là fixture tổng hợp; ID khác cho kịch bản không tìm thấy. Có chọn dữ liệu mẫu, tài khoản rỗng, tải chậm, lỗi dịch vụ và 403. Ô tìm số điện thoại và nút Tra cứu bị khóa vì GAP-03 chưa có contract; preview không gọi search API và không chứng minh quyền/scope BE. [[digitalbanking-docs/docs-frontend/evidence/FE-06-01-MOCK/2026-11-20-797d9bc/run-01.md]].

## FE-06-02-MOCK — preview cờ rủi ro chỉ đọc

Trong dev mock đã bật, mở `/staff/risk?fraudPreview=v2`. Có danh sách flag fixture, filter status/severity, chi tiết từ item và các kịch bản dữ liệu/rỗng/chậm/lỗi/403. Bốn nút review bị khóa; không có request POST hoặc GET detail theo ID. Không dùng fixture để kết luận quyền staff, rule/threshold fraud hay tác động BLOCK. [[digitalbanking-docs/docs-frontend/evidence/FE-06-02-MOCK/2026-11-20-ec8d548/run-01.md]].

## FE-07-01-MOCK — preview audit chỉ đọc

Trong dev mock đã bật, mở `/staff/audit?auditPreview=v2`; bấm “Xem chi tiết #8001” hoặc mở `/staff/audit/8001?auditPreview=v2`. Có fixture danh sách/chi tiết, bộ lọc actor/action/outcome/from/to, phân trang và kịch bản dữ liệu/rỗng/chậm/lỗi/403. Nút xuất file bị khóa vì GAP-12 và quyền runtime GAP-07; preview độc lập không chứng minh session, audit chain hoặc export BE. Dùng dữ liệu tổng hợp; handler thiếu phải báo lỗi qua MSW. [[digitalbanking-docs/docs-frontend/evidence/FE-07-01-MOCK/2026-11-21-70eb0ea/run-01.md]].

## FE-03-01-MOCK — preview form/review chuyển tiền

Trong dev mock đã bật, mở `/customer/transfers/new?transferPreview=v2`. Chọn tài khoản nguồn từ fixture, nhập số tài khoản nhận 6–20 chữ số và số tiền dạng `150000.00`, rồi bấm “Xem lại thông tin”. Cảnh báo người nhận chưa xác minh luôn hiển thị và nút Gửi lệnh bị khóa; không có request POST. Có kịch bản tài khoản rỗng/tải chậm/lỗi để xem UI. Đây là form demo, không tạo transfer hoặc xác nhận số dư/hạn mức. [[digitalbanking-docs/docs-frontend/evidence/FE-03-01-MOCK/2026-11-21-fb0db95/run-01.md]].

## FE-REL-V1-AI-ADVISORY — xem cảnh báo v1

Trong `digitalbanking-frontend`, chạy `pnpm dev:mock --port 5174`, mở `/customer/transfers/new?advisoryPreview=v1` trên origin Vite thông báo. Chọn **Số tiền cao, người nhận mới**, **Chưa đủ lịch sử** hoặc **Phản hồi chậm**. Kịch bản chậm trả mock sau 1.200 ms để thấy UI ngừng chờ sau 700 ms. **Xác nhận chuyển tiền** chỉ thay đổi UI bản xem thử và không gọi `POST /transfers`. Bản xem dùng MSW dev, không có route production riêng. [Phiếu run-04](../evidence/FE-REL-V1-AI-ADVISORY/2026-12-05-b514ffe/run-04.md)

## FE-REL-V1-AI-ADVISORY — QA API thật

Stack riêng dùng `http://127.0.0.1:5184/login`, Vite API mode proxy Spring `28180`. Chế độ này dùng login/MFA, cookie và PostgreSQL thật với tài khoản tổng hợp. Sau khi đăng nhập `qa-sender`, mở **Chuyển tiền**, chọn nguồn đuôi **0011**, xác minh đích mới **000000000014**, nhập `350000.00` và bấm **Xem lại giao dịch**. Đổi nháp còn `150000.00` để so sánh. Dừng ở màn xem lại để giữ đích này là người nhận mới cho lượt demo tiếp theo. [Phiếu run-06](../evidence/FE-REL-V1-AI-ADVISORY/2026-12-05-b514ffe/run-06.md)

Backend QA dùng rule cho advisory. Tên thư mục fixture `build/advisory-llm` được giữ để dùng lại cấu hình và tài khoản QA hiện có. [Phiếu run-06](../evidence/FE-REL-V1-AI-ADVISORY/2026-12-05-b514ffe/run-06.md)

Để thao tác bằng trình duyệt, có thể sao chép mật khẩu QA từ file fixture gitignored vào clipboard mà không in ra terminal. Từ thư mục `digitalbanking-backend`, chạy hai phần ở đúng thời điểm sau đây. Ghi đè clipboard sau khi dán OTP.

```powershell
# Trước khi bấm Đăng nhập. Dán giá trị vừa sao chép vào trường Mật khẩu.
$qaFixture = ConvertFrom-StringData (Get-Content -Raw -LiteralPath 'build/advisory-llm/local-qa/runtime.env')
Set-Clipboard -Value $qaFixture.APP_QA_PASSWORD

# Khi màn hình yêu cầu OTP. Dán giá trị mới vào trường Mã OTP.
$headers = @{ 'X-QA-SMS-Token' = $qaFixture.QA_SMS_TOKEN }
$messages = Invoke-RestMethod 'http://127.0.0.1:28181/messages?destination=0900000011' -Headers $headers
$otp = $messages | Where-Object type -eq 'OTP' | Select-Object -First 1 -ExpandProperty otp
if ($otp) { Set-Clipboard -Value $otp }
Remove-Variable qaFixture,headers,messages,otp
```

Chạy `node scripts/qa-advisory-live.mjs` từ `digitalbanking-backend` để kiểm HTTP và seed/replay lịch sử QA bằng khoá idempotency ổn định. Chạy test FE `AuthApiApp.live-advisory.test.tsx` từ FE khi `RUN_LOCAL_ADVISORY_QA=1`, sau khi có dữ liệu seed. Vite và Spring phải là hai instance QA trên các cổng nêu trên.

## FE-08-01-MOCK — preview quản trị role/privilege

Trong dev mock đã bật, mở `/admin/roles?rolePreview=v2`. Chọn một trong bốn thao tác role/privilege, đổi role hoặc xem đặc quyền CHECKER, nhập lý do và bấm “Kiểm tra yêu cầu”. `4002` là user ID tổng hợp cố định; nút “Tạo yêu cầu” bị khóa. Panel dưới dùng GET `listApprovals` lọc `ROLE_CHANGE` từ MSW, có chọn kịch bản dữ liệu mẫu/rỗng/chậm/lỗi và liên kết sang preview approval chỉ đọc. Không có POST role/approval hoặc fallback BE. Preview độc lập, không chứng minh quyền phiên hay step-up. [[digitalbanking-docs/docs-frontend/evidence/FE-08-01-MOCK/2026-11-21-cd07f27/run-01.md]].
> Đồng bộ 23/11/2026: mock `/api/v1/auth/login` trả session 200 tức thì đã bỏ vì BE v1.1.0 yêu cầu MFA. Request v1 login chưa có handler sẽ fail closed; preview session fixture và mock auth v2 vẫn phục vụ xem UI, không chứng minh BE. Chi tiết [[digitalbanking-docs/docs-frontend/evidence/FE-FND-02-V1/2026-11-23-282de76/run-01.md]].

## M4 — kiểm staff GET trên BE v1 cục bộ

Chạy FE với `VITE_API_MODE=api`, `VITE_API_BASE_URL=/api/v1` và Vite proxy trỏ BE QA v1; không bật MSW. Đăng nhập tài khoản QA tổng hợp bằng MFA qua SMS fixture. OPERATIONS/ADMIN mở `/staff/approvals` sau login, AUDITOR mở `/staff/audit`. Menu staff gồm customer/account exact-ID, approval metadata, fraud list/item và audit list/detail theo role; BE vẫn quyết định quyền từng GET. Nhập `customerId` fixture có thật để xem hồ sơ/tài khoản; không dùng số điện thoại. Đăng xuất và đăng nhập role khác để kiểm cache/route. Không ghi mật khẩu, OTP hoặc cookie vào tài liệu/screenshot.

Lát đọc này chưa có phone search, approval/fraud mutation hoặc audit export. QA script và kết quả từng lần chạy nằm tại [[digitalbanking-docs/docs-frontend/evidence/FE-REL-V1-M4/2026-11-27-b368888/run-01.md]]; chỉ coi M4 đạt khi browser critical flow và dữ liệu có scope/masking được ghi pass, không suy từ fixture/list rỗng.

## GAP-02 — xem bước xác minh người nhận v1

Source GAP-02 dùng OpenAPI 1.2.0 trên /api/v1; cần build BE mới và chạy Flyway V26, không dùng image QA cũ. Khởi động QA synthetic theo hướng dẫn BE, mở FE dev:api, đăng nhập CUSTOMER rồi chọn “Xác minh người nhận” hoặc mở /customer/transfers/new. Nhập số tài khoản QA người nhận 000000000012, bấm Xác minh: kỳ vọng tên đầy đủ từ BE và số che; Xem lại chỉ mở bước kiểm tra, Gửi lệnh vẫn disabled GAP-08/09. Sửa số nhận phải xóa tên/kết quả; thử số không tồn tại và tài khoản LOCKED để thấy cùng thông báo chung; sau quota 10/user/phút cần chờ Retry-After. Không dùng tài khoản thật hoặc ghi credential/OTP vào screenshot.

Config quota APP_RECIPIENT_RESOLVE_PER_USER_PER_MINUTE=10, APP_RECIPIENT_RESOLVE_PER_IP_PER_MINUTE=30, APP_RECIPIENT_ENABLED=true; remoteAddr lấy từ kết nối thật, server không tin forwarding headers. Tên chỉ memory, không persist/query-cache. Bước này chưa chứng minh transfer/step-up/recovery hoặc đóng M5. Lệnh/kết quả thực tế ở M5/run-02; đây là hướng dẫn tái lập, không phải browser evidence đã đạt.

## GAP-09 — kiểm tra kết quả theo reference

Sau khi chạy QA BE và FE dev:api rồi đăng nhập CUSTOMER, mở /customer/transfers/recovery hoặc menu “Kiểm tra kết quả chuyển tiền”. Nhập reference của giao dịch QA trong scope của user, bấm kiểm tra để gọi GET /api/v1/transfers/{reference} một lần; không có lookup-by-key hoặc auto resend. Link lịch sử dùng màn M3 hiện có. PENDING hoặc lỗi/missing không có nghĩa FAILED; Retry-After hợp lệ khóa GET tới thời gian server cho thử lại.

Guard chỉ ghi localStorage cờ db.transfer-review-required.v1 = 1, không reference/key/payload/user/PII. Khi GAP-08 nối POST phải dùng runSubmission để ghi guard trước callback mạng; hiện chưa có đường gửi v1 nên không tự tạo flag trong demo production hoặc gửi tiền để dựng bằng chứng. Reload nếu có flag sẽ cảnh báo; chỉ khai báo kết thúc đối chiếu sau khi đã xác định được kết quả đúng yêu cầu cũ. Checkbox là user declaration, không BE proof. Browser/manual/E2E theo evidence run-03, không suy từ hướng dẫn này.
## QA M5 — lượt kiểm tra 28/11/2026

Lượt này dùng Compose project riêng `banking-qa-m5`, backend18088, SMS18089, PostgreSQL15438 và FE5176 với `API_PROXY_TARGET=http://127.0.0.1:18088`, `VITE_ENABLE_MOCKS=false`. Credential disposable chỉ backend `.env` ignored; không commit hoặc in OTP/password/cookie. Mở `/customer/transfers/new` sau login customer. Chạy `node scripts/qa-m5-contract.mjs` trong backend để kiểm HTTP vectors loopback, không gọi script này lên dữ liệu thật. Node repo yêu cầu22; lượt này dùng `C:\Program Files\nodejs\node.exe` v22.14.0 vì pnpm mặc định của host trỏ runtime khác. Script không thay browser/ledger proof. Kết quả và cleanup theo M5 run-04; không suy stack luôn đang chạy.
### CORS của QA5176 — sửa lỗi 403 ngày28/11/2026

Backend `.env` local/ignored của project banking-qa-m5 phải có `APP_CORS_ALLOWED_ORIGINS=http://localhost:5173,https://localhost:8443,http://127.0.0.1:5176`. Sau đổi env, recreate backend bằng compose QA; Vite changeOrigin không xóa header Origin của browser. Mặc định compose chỉ cho localhost5173/httpslocalhost8443 nên request từ127.0.0.1:5176 từng bị403 trước controller dù credential đúng. Không dùng wildcard hoặc tắt CORS/CSRF để sửa. Đã kiểm HTTP có Origin qua Vite: login/OTP/session/accounts/logout đạt và origin ngoài allowlist vẫn403. Evidence M5 run-05; chưa là browser nghiệm thu.

### QA M6 Fraud Review

Mở `/staff/risk` ở chế độ API v1 bằng tài khoản Operations thử nghiệm có `FRAUD_REVIEW`. Chọn một cờ thử nghiệm `OPEN`, mở **Thẩm định cờ rủi ro**, đọc tác động của quyết định rồi xác nhận. Dùng các cờ tổng hợp riêng cho ALLOW, BLOCK, ESCALATE và CLOSE. Sau ESCALATE, cờ còn có thể chọn quyết định tiếp. Các trạng thái ALLOWED, BLOCKED, CLOSED chỉ đọc. Admin/Auditor có `FRAUD_READ` xem trạng thái từ danh sách và chi tiết. User Customer thử direct URL theo kiểm tra điều hướng staff.

Nếu hai phiên thẩm định cạnh tranh, kiểm UI đọc lại đúng cờ sau 409. Khi kết quả gửi chưa xác định, dùng **Đối chiếu cờ với hệ thống** và kiểm không có POST tự động. Với dữ liệu thử nghiệm, đối chiếu `FRAUD_FLAG_REVIEWED` và kiểm dư, ledger, trạng thái giao dịch giữ nguyên, kể cả khi chọn BLOCK. [M6 run-03](../evidence/FE-REL-V1-M6/2026-11-29-c1092cc/run-03.md).

### QA M6 Audit Export

1. Mở `http://127.0.0.1:5176/staff/audit` sau đăng nhập `qa-auditor`. Dùng thông tin đăng nhập của project QA local và lấy OTP cho `0900000024` từ hộp thư SMS QA.
2. Tra cứu một reference có dữ liệu tổng hợp. Chọn **Xuất nhật ký**, kiểm reference hiển thị trong hộp xác nhận, chọn CSV hoặc JSONL rồi bấm **Tải tệp**. Kiểm trình duyệt nhận attachment đúng phần mở rộng và file có bản ghi trong phạm vi.
3. Đặt giới hạn 1 với bộ lọc khớp ít nhất hai bản ghi để kiểm hướng dẫn 413. Mở lại bằng `qa-admin` để kiểm nút xuất không xuất hiện. Nếu BE trả 429, chờ đến mốc hiển thị theo `Retry-After` rồi thử lại.
4. Từ thư mục backend, `node scripts/qa-m6-audit-export.mjs <reference-QA>` kiểm CSV/JSONL, hash C2, 413/400 và Admin 403 qua API. Mỗi lần chạy dùng hạn mức xuất của user QA. [Phiếu M6 run-02](../evidence/FE-REL-V1-M6/2026-11-29-b368888/run-02.md).

Script [qa-m6-browser.mjs](../evidence/FE-REL-V1-M6/2026-11-29-c1092cc/qa-m6-browser.mjs) tái lập JSONL/413 rồi đến Fraud Review trên stack riêng. Cổng, biến môi trường, fixture và cách chạy lại theo [M6 run-04](../evidence/FE-REL-V1-M6/2026-11-29-c1092cc/run-04.md).

### QA M7 trên artifact production cục bộ

## GO-LIVE security dependencies — 05/12/2026

Dựng project Compose `banking-qa-m7` với BE/SMS/PostgreSQL ở cổng 18090/18091/15439 và origin được phép `http://127.0.0.1:5178`. Build frontend production, đặt `API_PROXY_TARGET=http://127.0.0.1:18090` rồi chạy `vite preview --host 127.0.0.1 --port 5178 --strictPort`. Chạy `qa-api-smoke.py` với `QA_API_BASE` và `QA_SMS_BASE` trỏ đúng project mới để tạo fixture. Truyền `QA_PLAYWRIGHT_MODULE` tới entry ESM của Playwright đã cài và chạy `node qa-m7-browser.mjs` theo [phiếu M7](../evidence/FE-REL-V1-M7/2026-11-29-c1092cc/run-01.md). Mật khẩu QA và token mailbox lấy từ kênh riêng. Script xác nhận review flag và tải CSV, nên mỗi lượt cần fixture disposable còn cờ OPEN và còn quota export.

Để xem bố cục OTP mới, mở `http://127.0.0.1:5178/login` và đăng nhập bằng tài khoản QA. Sau challenge, Chrome hiển thị nửa phải mới với đồng hồ và dãy ô OTP. Mã lấy từ SMS mailbox QA cổng 18091 theo [hướng dẫn BE](../../docs-backend/deployment/qa-backend-local.md). [Ảnh và kiểm chứng desktop/mobile](../evidence/FE-01-01-OTP-UI/2026-11-29-c1092cc/run-01.md).

Dashboard mới tại `/customer` mặc định che số dư. Bấm mắt để mở/che. Thẻ **Giao dịch gần đây** mặc định tiền đi, dấu hỏi đổi sang tiền nhận. Chỉ lấy tối đa năm giao dịch COMPLETED của account đang chọn. Tài khoản QA chưa có giao dịch nhận sẽ hiện trạng thái rỗng. [Ảnh và kết quả Home UI](../evidence/FE-02-01-HOME-UI/2026-11-29-c1092cc/run-01.md).

### Kiểm tra form chuyển nội bộ sau chỉnh UI 30/11/2026

Tại QA FE `http://127.0.0.1:5178`, đăng nhập customer bằng tài khoản QA, mở **Chuyển tiền**, chọn nguồn. Nhập số nhận QA `000000000012`, bấm Tab hoặc chuyển sang ô số tiền: tên sẽ tự hiện từ API. Không cần bấm Xác minh. Sửa số nhận phải xóa tên ngay và khóa Tiếp tục; số không đủ định dạng báo lỗi khi rời ô. Nhập số tiền theo ví dụ `2000.00`, nội dung và bấm **Tiếp tục** để xem lại. Chỉ bấm xác nhận gửi nếu muốn tạo giao dịch QA thật. Form không có số hạn mức mỗi lần/còn lại ngày hoặc chú thích triển khai; màn Hạn mức riêng vẫn là màn nghiệp vụ.

Kiểm chứng tự động không gửi tiền: đặt `APP_QA_PASSWORD`, `QA_SMS_TOKEN` từ kênh QA riêng và `QA_PLAYWRIGHT_MODULE` trỏ entry Playwright đã cài, chạy `node digitalbanking-docs/docs-frontend/evidence/FE-03-01-TRANSFER-UI/2026-11-30-c1092cc/qa-transfer-ui.mjs` từ root repo. Script đăng nhập/OTP QA, tra người nhận, xem lại và chụp ảnh 1440/768/360. Không ghi secret vào source/tài liệu. [Kết quả và ảnh](../evidence/FE-03-01-TRANSFER-UI/2026-11-30-c1092cc/run-01.md).

30/11/2026 / nhập tiền run-02: tại form chuyển tiền v1, có thể nhập `20000`, không cần tự gõ `.00`. Sau khi nguồn/người nhận hợp lệ, bấm Tiếp tục sẽ thấy `20.000,00 ₫`; FE chuẩn hóa payload thành `20000.00`. Số 0/âm không được gửi. Hướng dẫn `2000.00` trước đây vẫn hợp lệ nhưng không còn bắt buộc với số tiền nguyên. [Phiếu kiểm tra](../evidence/FE-03-01-TRANSFER-UI/2026-11-30-c1092cc/run-02.md).

### Passcode QA v1 — 30/11/2026

Nguồn và kết quả: [phiếu chạy](../evidence/FE-01-02-PASSCODE/2026-11-30-c1092cc/run-01.md), [BE handoff](../../docs-backend/workofteam/passcode-2026-11-30-handoff.md), [Security handoff](../../docs-common/design/passcode-security-2026-11-30-handoff.md). Feature mặc định tắt. Override `digitalbanking-backend/compose.passcode-qa.yaml` chỉ bật trên project QA local có profile local và cookie HTTP rõ ràng; không dùng override này cho production.

QA hiện tại: Compose banking-qa-m7, BE18090/SMS18091/PostgreSQL15439, FE5178. Rebuild FE API với mocks=false; rebuild BE cùng override passcode sau compose.yaml và compose.qa.yaml. Biến BACKEND_PORT/POSTGRES_PORT/QA_SMS_PORT phải khớp project; không dùng cổng mặc định từ .env cho project khác. Giữ volume hiện tại, Flyway thêm V27; phiên cũ UNKNOWN cần login password+OTP lại.

Đăng nhập customer QA bằng mật khẩu+OTP, bấm Bảo mật. Đặt tên thiết bị, Đăng ký thiết bị này, nhập OTP mới và tự đặt/nhập lại passcode6–8 chữ số. Đăng xuất thường vẫn giữ đăng ký; login có lựa chọn Đăng nhập bằng passcode. Trong phiên passcode, Bảo mật yêu cầu login password+OTP lại trước đổi/đặt lại/quên thiết bị. Đổi/đặt lại hủy tất cả đăng ký cũ và session passcode; Quên thiết bị hủy session gắn thiết bị. Khi transfer yêu cầu step-up trên thiết bị đã đăng ký, nhập passcode hoặc Dùng mã OTP; điều kiện cần step-up vẫn do BE quyết định.

Backend API smoke: từ thư mục backend chạy `node scripts/qa-passcode-smoke.mjs`. Chỉ chấp nhận127.0.0.1, đọc QA secret từ môi trường hoặc .env ignored. Script tạo một giao dịch tổng hợp10000001.00VND qa-sender→qa-receiver, kiểm replay, kiểm fallback nhưng không gửi giao dịch thứ hai, rồi thu hồi device riêng của script. Không chạy vào môi trường thật hoặc coi cookie của HTTP client test là cookie đã kiểm qua browser. Mỗi lượt dùng quota/OTP hiện có và thay số dư QA tổng hợp.

### Xem biên nhận v1 — P1 / 03/12/2026

Sau khi gửi chuyển tiền tại `/customer/transfers/new`, biên nhận terminal hiển thị mã, trạng thái, số tiền VND, thời điểm tạo và tài khoản nguồn/nhận đã che từ response server. FAILED 422 có mã nhưng thiếu chi tiết sẽ đọc GET theo mã một lần; nếu không đọc được, giữ kết quả thất bại và dùng link Lịch sử/Đối chiếu hiện có. Chưa kiểm lại browser/API thật trong lượt P1 này; không lấy các URL QA nêu trên làm bằng chứng server đang chạy. Kiểm riêng component bằng Node 22.14.0: `node node_modules/vitest/vitest.mjs run src/features/transfers/v1/TransferReceipt.test.tsx` từ thư mục frontend. MSW trong test chặn request không có handler; không thêm mock nghiệp vụ/runtime production. [Phiếu chạy](../evidence/FE-03-02-RECEIPT/2026-12-03-c1092cc/run-01.md).

### Xem Staff tra cứu v1 — P1 / 03/12/2026

Trong host v1 `dev:api`, sau login staff có quyền Operations/Admin/Auditor, mở menu Tra soát giao dịch (`/staff/transactions`) hoặc Tra cứu tài khoản (`/staff/accounts`). Danh sách account của customer có link chi tiết. Nhập customerId/accountId từ nguồn QA được phép; không hỗ trợ phone search khi GAP-03 còn mở. Giao dịch có bộ lọc trạng thái/chiều/số tiền và thời điểm ISO có múi giờ (ví dụ `2026-12-01T00:00:00+07:00`), trang 20 dòng, mã reference có thể tra trực tiếp. Chọn dòng và Về danh sách giữ bộ lọc/page. Chi tiết account có link lịch sử theo accountId. URL local và BE đang chạy chưa được kiểm trong lượt này.

Test MSW tổng hợp: `node node_modules/vitest/vitest.mjs run src/features/staff/v1/StaffLookup.test.tsx` từ frontend; server test đặt `onUnhandledRequest: error`, không dùng BE. Không có handler runtime mới hoặc fixture production. [Evidence](../evidence/FE-04-01-STAFF-LOOKUP/2026-12-03-c1092cc/run-01.md).

### Kiểm thử P1 Audit search v1

Từ digitalbanking-frontend dùng Node 22: node node_modules/vitest/vitest.mjs run src/features/audit/v1/AuditSearch.test.tsx src/features/audit/v1/audit-export.test.ts src/features/staff/v1/V1StaffWorkspace.test.tsx --maxWorkers=1. MSW test-only, onUnhandledRequest=error, dữ liệu tổng hợp, không gọi BE. UI v1 thuộc /staff/audit sau đăng nhập staff; không có v1 browser mock demo mới trong task này. Preview ?auditPreview=v2 vẫn là màn độc lập cũ. Không có URL preview đang chạy được xác minh trong lượt này.

### P2 API thật — run-03 / 03/12/2026

Người điều hành cho tích hợp trước, UI sẽ duyệt tổng thể sau. Vite API tại `http://127.0.0.1:5178/login`, proxy18090, mocks=false. Đăng nhập staff Operations/Admin rồi menu **Tạo và duyệt thay đổi**, route `/staff/maker-checker`. Actor/CSRF lấy từ session, không dùng selector actor hoặc OTP mẫu. QA dùng `qa-admin` maker, `qa-checker` checker; exact targetUserId phải lấy từ danh sách QA thực. UI/mock5186 vẫn là preview riêng.

Smoke HTTP QA từ backend: `node scripts/qa-maker-checker-smoke.mjs` hoặc `--limit-only`; chỉ hardcode loopback banking-qa-m7, đọc secrets từ env/.env ignored và không in secret/cookie/OTP. Script tạo approval, thêm rồi thu hồi AUDITOR/CHECKER cho qa-maker; áp hạn mức QA5000000.00/20000000.00 cho qa-sender rồi tạo/reject đề xuất khác. Đây là thay đổi dữ liệu QA tổng hợp thực, không chạy vào production; giá trị không phải trần production. Kết quả/phạm vi browser theo [run-03](../evidence/FE-05-02-MAKER-CHECKER/2026-12-03-c1092cc/run-03.md).

### Xem P2 maker–checker UI/mock v1 — run-02

Từ frontend dùng Node 22: `node node_modules/vite/bin/vite.js --mode mock --host 127.0.0.1 --port 5186 --strictPort`. Mở `http://127.0.0.1:5186/?makerCheckerPreview=v1` (đã kiểm HTTP/browser ở run-02). Production không bật mock; API thật được nối ở run-03 bên trên.

Actor QA: Admin A 4001 tạo, Admin B 4003 duyệt; Operations C chỉ limit, Auditor không mở P2, Admin đích 4002 không tự duyệt ROLE_CHANGE. Chọn loại limit hoặc role/privilege; ID QA mẫu customer 2001, target user 4002. Nhập Money hai decimals, review rồi gửi; OTP tổng hợp `123456`. Đổi actor sau khi proposal PENDING, chọn dòng, đọc nội dung, chọn APPROVE/REJECT, review và OTP. Không coi actor fixture là phiên/quyền BE thật.

Kịch bản `lost-response` được chọn trước lần POST sẽ commit mock rồi mất phản hồi; nút retry dùng lại key/body. `forbidden` khóa/xóa dữ liệu; `stale` dành cho decision; `rate-limit` đợi 2 giây; `policy` trả 422 cho limit mà không tạo trần numeric giả. Kịch bản là one-shot dù selector vẫn hiện lựa chọn cũ. Web Locks phải được hỗ trợ. Sau unknown/reload/đổi actor mà còn cờ, đọc lại list/detail, đánh dấu đã đối chiếu và xác nhận trước thao tác mới; list rỗng không tự xóa cờ. Reload reset dữ liệu MSW memory, không chứng minh persistence/backend.

Kiểm P2 và shared client: `node node_modules/vitest/vitest.mjs run src/features/approvals/v1 src/shared/api/client.test.ts src/features/approvals/v2/approval-api.test.ts --maxWorkers=1`. MSW test `onUnhandledRequest=error`; worker runtime có catch-all API error, không fallback BE. [Run-02](../evidence/FE-05-02-MAKER-CHECKER/2026-12-03-c1092cc/run-02.md).

### Kiểm thử P2 approval metadata v1 — run-01

Từ frontend: `node node_modules/vitest/vitest.mjs run src/features/staff/v1/V1StaffWorkspace.test.tsx src/features/approvals/v2/approval-api.test.ts --maxWorkers=1`. Adapter thư mục v2 được host v1 tái dùng với baseUrl v1 có sẵn; không đổi API version. Trong phiên staff Operations/Admin, route `/staff/approvals/:approvalId` có checker/thời điểm/ghi chú và nút Cập nhật trạng thái. Lượt run-01 chưa có browser mới và chưa mở mutation; preview riêng run-02 mô tả ở trên. [Readiness](../management/22-p2-maker-checker-readiness.md).

## FE-FND-03-UIUX — 04/12/2026

Để review component v1 bằng MSW tổng hợp: từ `digitalbanking-frontend`, chạy `node node_modules/vite/bin/vite.js --mode mock --host 127.0.0.1 --port 5191 --strictPort`. Mở `http://127.0.0.1:5191/customer?uiuxPreview=v1`; các URL passcode/staff/slow/empty và giới hạn handler ghi rõ trong management/23. Host chỉ bật DEV + VITE_ENABLE_MOCKS=true; unhandled API error, không gọi BE. Khi reload sau router điều hướng cần thêm lại query preview. Không dùng host này gửi transfer; chưa có handler mutation transfer.

Nếu pnpm shim gặp `ERR_PNPM_ABORTED_REMOVE_MODULES_DIR_NO_TTY` và gọi install dù node_modules đã có, có thể chạy trực tiếp công cụ local: `node node_modules/typescript/bin/tsc -b`, `node node_modules/eslint/bin/eslint.js . --max-warnings=0`, `node scripts/check-api.mjs`, `node node_modules/prettier/bin/prettier.cjs --check src scripts vite.config.ts tsconfig.json package.json index.html eslint.config.js`, `node node_modules/vitest/vitest.mjs run --maxWorkers=1 --minWorkers=1`, `node node_modules/vite/bin/vite.js build`. Không tự cài lại hoặc đổi lockfile chỉ để bỏ qua lỗi shim. Sau build, `node scripts/audit-ui-bundle.mjs` đo entry+auth+static JS và lazy features; không thay đo network/CWV. Phạm vi triển khai và kiểm chứng tại [[digitalbanking-docs/docs-frontend/management/23-uiux-improvements.md]]; lệnh/kết quả thật tại [[digitalbanking-docs/docs-frontend/evidence/FE-FND-03-UIUX/2026-12-04-c1092cc/run-01.md]]. Cho phép triển khai trong chat 04/12 không thay phê duyệt UI cuối hoặc FE-TEST-03; API thật/merge vẫn theo task nguồn.


ws8.23.0 thay8.22.2 trong dải dependency jsdom; pnpm cập nhật lockfile, không thêm ws trực tiếp hoặc override. Native audit toàn graph442 dependency đạt0 advisory; full6 gate282/282 sau bổ sung CCCD (frontend-national-id-01). Production audit trước đó0 được kiểm lại trên bản freeze cuối.
## QA rule và SystemOne theo DEC-AI-03

Mở http://127.0.0.1:5184/login, dùng qa-sender và fixture mật khẩu/OTP của môi trường local. Chọn tài khoản nguồn đuôi 0011, đích 000000000014, số tiền 350000.00 và mục đích tùy chọn. Review hiện cảnh báo rule trước lượt bổ sung SystemOne. Muốn xem bỏ cảnh báo, sửa amount thành 150000.00, quan sát kết quả rule và lượt SystemOne bổ sung. Chuyển hoàn tất tới đích này khiến nó thành đích quen cho lượt sau. Mục đích của giao dịch đã tạo được xem ở lịch sử/chi tiết.

Stack run-08 dùng advisory-v2-postgres tại 25542, advisory-v2-sms tại 28181 và backend 28180. Config QA vẫn ở build/advisory-llm/local-qa để dùng lại fixture. Key SystemOne lấy từ backend/.env đã gitignore. Tên thư mục là dấu vết của lần thử trước. [Phiếu run-08](../evidence/FE-REL-V1-AI-ADVISORY/2026-12-05-b514ffe/run-08.md)

### Truy vết Advisory cho Admin/Staff (`/staff/advisory`)

1. Sau khi `qa-sender` mở màn xem lại giao dịch (hoặc xác nhận một giao dịch và bỏ dở/sửa một nháp khác), đăng xuất và đăng nhập `qa-admin` (OTP từ SMS QA `0900000021` hoặc user admin QA tương ứng).
2. Mở `/staff/advisory` (menu **Truy vết advisory**, tách biệt với **Cờ rủi ro**).
3. Lọc theo `assessmentId`, `draftId`, `customerId`, `status`, `classifierStatus`, `evaluationPhase`, `correlationId`, `transferReference` hoặc khoảng thời gian UTC.
4. Chọn một bản ghi để đối chiếu hai lượt `RULE_ONLY` và `COMBINED` cùng `draftId`, snapshot ngưỡng/policy/model/prompt, mục đích tự khai (`SELF_DECLARED`), thời gian xử lý vs thời điểm đánh giá, lý do kết luận và liên kết giao dịch (nếu nháp đã xác nhận thành công).

## FE-FND-03-UI-REFRESH — 05/12/2026

Preview UI refresh sau login tại http://127.0.0.1:5191/customer?uiuxPreview=v1 bằng node node_modules/vite/bin/vite.js --mode mock --host 127.0.0.1 --port 5191 --strictPort. Login preview giữ giao diện cũ. Không confirm transfer trên host uiuxPreview vì không có POST handler; dùng suite controller/component cho submit. DEV+explicit mocks, unhandled error không fallback BE. Lệnh/gates/browser blocker ghi trong evidence. Chi tiết source/phạm vi tại [[digitalbanking-docs/docs-frontend/management/25-banking-ui-refresh.md]]; kết quả thật tại [[digitalbanking-docs/docs-frontend/evidence/FE-FND-03-UI-REFRESH/2026-12-05-c1092cc/run-01.md]].
## Ghép MVP FE–BE ngày 08/12/2026

Bản tích hợp dùng OpenAPI 1.5.0 và Flyway V39. CI chạy trên codex/fe-be-v1-integration. Toolchain CI theo .node-version và pnpm10.34.9, lệnh cài pnpm install --frozen-lockfile và gate pnpm check. QA API/browser dùng MSW tắt và stack synthetic riêng. Đổi actor sau logout phải chờ xác nhận 204 từ BE trước khi reload để kiểm thu hồi phiên. [[digitalbanking-docs/docs-frontend/evidence/FE-REL-V1-M7/2026-12-08-mvp-integration/run-01.md]].


## Đồng bộ workspace10/12/2026 — integration8e7429eb

C:/project/cloude đã pull fast-forward tới8e7429eb, OpenAPI1.9.0/FlywayV1–V40. Các đoạn version1.5/V39 ở trên là nhật ký mốc trước. Xem [phiếu đồng bộ và bản sao công việc local](../evidence/FE-REL-V1-LOCAL-SYNC/2026-12-10-8e7429eb/run-01.md).

Để test API thật, trong digitalbanking-frontend cài dependency theo frozen lockfile và dùng pnpm dev:api --host localhost; pnpm dev mặc định chạy mode mock. Dùng origin/CORS và API_PROXY_TARGET đúng môi trường được cấp. Rebuild/restart BE/FE đang chạy sau khi cập nhật source. Lượt đồng bộ này giữ .env, không khởi động lại runtime, chạy migration hoặc xác nhận manual test đạt.

Toolchain Windows10/12/2026: đã cài pnpm10.34.9 tại user npm prefix; PowerShell mới dùng pnpm.cmd để gọi CLI. Frozen install đã đạt trên source8e7429eb, xem [phiếu pnpm](../evidence/FE-REL-V1-LOCAL-SYNC/2026-12-10-8e7429eb/run-02-pnpm.md). API_PROXY_TARGET dùng URL http://127.0.0.1:18080 không thêm dấu gạch chéo ngược.

## Self phone/accountNumber — 12/12/2026

Dev mock v1: /customer?uiuxPreview=v1, /customer/profile?uiuxPreview=v1 và /customer/accounts/3001?uiuxPreview=v1 dùng fixture ownerProfile/ownerAccount/ownerAccounts tổng hợp (SĐT0901234123/STK000000003001). /customer/profile?uiuxPreview=v1&uiuxState=profile-no-phone kiểm phone=null → Chưa cập nhật. Chỉ dev/test MSW, không fallback BE. uiuxRole=staff giữ masked account detail và403 cho self profile/accounts. Schema v2 Draft không đổi. Tài liệu/receipt kiểm chứng: evidence/FE-02-01-SELF-FULL-NUMBERS/2026-12-12-4ddaf17c/run-01.md. Không dùng fixture để suy ra quy tắc BE hoặc OTP thật.

## Preview thông tin giao dịch — 12/12/2026

Chạy pnpm dev:mock --port 5199 tại digitalbanking-frontend; mở /customer/history?uiuxPreview=v1 hoặc /customer?uiuxPreview=v1 để xem +xanh/−đỏ theo chiều, account detail để xem BackButton. UIUXPreview hiện không có handler v1 detail nên không suy ra detail API thật từ host này. Bài browser trong evidence FE-04-01-TX-READABILITY dùng response GET detail tổng hợp bám TransactionDetail qua fetch stub riêng của bài test, kiểm debit/credit/internal, fraction/chuỗi dài1440/768/360; không thêm handler runtime hoặc fallback BE. Hướng dẫn tái lập: node digitalbanking-docs/docs-frontend/evidence/FE-04-01-TX-READABILITY/2026-12-12-31798035/browser-check.cjs từ repo root, Playwright local tại .tmp/ai-v4-tools như các phiếu trước; chưa integration/hosted acceptance.


## FE-STAFF-RESPONSIBILITIES — 13/12/2026

Kiểm tra staff bằng phiên QA phù hợp tại /staff/approvals và /staff/maker-checker. Auditor mở /staff/audit. Để tái lập ảnh tổng hợp, chạy Vite development cổng 5196 theo phiếu, chạy browser.cjs từ repo root trong môi trường Windows có Playwright như phiếu. Script intercept toàn bộ /api/ trong browser context riêng. Không dùng URL dev không có fixture làm bằng chứng mock. Preview makerCheckerPreview=v1 dùng MSW trong chế độ mock cho luồng hạn mức/vai trò. [Phiếu và ảnh](../evidence/FE-STAFF-RESPONSIBILITIES/2026-12-13-31798035/run-01.md). Chờ người dùng review UI.

## Giao diện nhân viên bằng tiếng Việt · 13/12/2026

Từ digitalbanking-frontend chạy `node node_modules/vite/bin/vite.js --mode development --host 127.0.0.1 --port 5196 --strictPort`. Từ gốc repo, khi đã có Playwright và Chromium theo đường dẫn trong browser.cjs, chạy `node digitalbanking-docs/docs-frontend/evidence/FE-STAFF-VI/2026-12-13-31798035/browser.cjs`. Kịch bản chặn service worker và mọi yêu cầu /api/, chỉ cấp dữ liệu tổng hợp cho các GET đã khai báo. Kiểm tra nhãn và tràn ngang ở 360, 768, 1440 px. Không dùng kết quả này để xác nhận API thật. [Phiếu kiểm tra](../evidence/FE-STAFF-VI/2026-12-13-31798035/run-01.md).


## Số tài khoản và điều hướng khách hàng · 13/12/2026

Trong digitalbanking-frontend, dùng PowerShell đặt `$env:VITE_ENABLE_MOCKS='true'` và chạy `node node_modules/vite/bin/vite.js --mode development --host 127.0.0.1 --port 5196 --strictPort`. Mở `/customer?uiuxPreview=v1` để kiểm tra với MSW. Từ gốc repo có Playwright trong .tmp/ai-v4-tools, chạy `node digitalbanking-docs/docs-frontend/evidence/FE-02-01-ACCOUNT-VISIBILITY/2026-12-13-31798035/browser.cjs` để kiểm tra nút mắt ở 1440/768/360 px, hồ sơ, bảo mật và số trong các bộ chọn. Dữ liệu kiểm thử tổng hợp. [Phiếu kiểm tra](../evidence/FE-02-01-ACCOUNT-VISIBILITY/2026-12-13-31798035/run-01.md).

## Local QA — PIN giao dịch v1 (V41)

Khởi động lại BE trên volume hiện tại để Flyway áp V41. Với Compose QA tổng hợp, dùng `docker compose -f compose.yaml -f compose.qa.yaml up -d --build` từ thư mục backend cùng biến QA đã cấp. Với Spring Boot + Vite, chạy BE với profile local và `pnpm dev:api`, `VITE_ENABLE_MOCKS=false`, proxy trỏ đúng backend. Tính năng mặc định bật. Để tắt khẩn cấp, truyền `APP_TRANSACTION_PIN_ENABLED=false` vào tiến trình hoặc container backend rồi khởi động lại.

Demo: đăng nhập `qa-sender` bằng mật khẩu QA và OTP từ hộp SMS QA. Chọn nguồn đuôi 0011, đích `000000000012` (`qa-receiver`) và chuyển 50.000 VND bằng PIN demo `123456` nếu PIN chưa đổi. Với giao dịch 10.000.000 VND, kiểm tra trước số dư và hạn mức hiệu lực tối thiểu 10.000.000 VND/lệnh, sau đó nhập thêm OTP. LocalQaSeed cấp hạn mức 20.000.000 VND/lệnh và 50.000.000 VND/ngày cho fixture mới. Sau demo có thể đổi PIN trong **Bảo mật**.

Tại bước xác nhận PIN chuyển tiền, thử nhập mã bắt đầu bằng số 0, xóa một chữ số rồi nhập đủ 6 số. Kiểm tra mỗi ô chỉ hiện dấu chấm và nút xác nhận bật khi đủ 6 số. Chọn **Quay lại** để hủy và kiểm tra mã được xóa khi mở lại.

Để kiểm tra bộ đếm PIN mà không cần khóa tài khoản thật, chạy `pnpm test src/features/transfers/v1/M5TransferPage.pin.test.tsx` trong thư mục frontend. Test dùng đồng hồ giả lập để kiểm tra số lượt sau khi hết khóa, chặn nút và submit form trong thời gian `Retry-After` (số giây hoặc ngày giờ HTTP), sau đó cho phép thử lại thủ công.

### Cảnh báo v4 trên CD và QA · 14/12/2026

Thay hướng dẫn hai lượt DEC-AI-03. CD truyền cờ cho Vite khi build và cho hai biến Compose khi triển khai SSH. Máy chủ cần dùng compose.yaml đã cập nhật. Nếu triển khai EC2 riêng, cần bật cả APP_TRANSFER_ADVISORY_ENABLED=true và APP_TRANSFER_ADVISORY_SCENARIOS_ENABLED=true trong môi trường backend rồi tạo lại service. Bật riêng route sẽ trả UNAVAILABLE cho v4. SystemOne chỉ bật trên máy chủ có cấu hình đã duyệt và secret riêng. Khi tắt provider, rule vẫn đánh giá.

Với backend QA đã seed và cổng proxy tương ứng, chạy từ FE:

```sh
VITE_ENABLE_MOCKS=false VITE_ADVISORY_SCENARIOS=true pnpm build
node scripts/check-advisory-build.mjs
API_PROXY_TARGET=http://127.0.0.1:18080 pnpm preview --port 5173
```

Kiểm tra một POST v4 khi bấm Tiếp tục. Tham khảo [dữ liệu và thời hạn C3](../../docs-backend/modules/fraud/demo/BE-AI-07-cases-and-demo.md) và [phiếu E2E](../evidence/FE-REL-V1-AI-ADVISORY/2026-12-14-5c4e302d/run-01.md). Lệnh build thường vẫn tắt chức năng khi không cấu hình.
