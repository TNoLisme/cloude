# Phiếu chạy FE-01-02-PASSCODE / run-01

## 1. Định danh và đầu vào

30/11/2026 Asia/Bangkok, Codex. Người dùng yêu cầu trong chat: “giúp tôi hoàn thiện triển khai các luồng passcode còn thiếu”. Nền codex/fe-be-v1-integration@c1092cc; working tree có 56 dòng thay đổi trước lượt này, gồm M6/M7, sửa UI và số tiền, chưa commit. Không reset/checkout/ghi đè thay đổi trước đó.

Đã đọc AGENTS.md; FE README, tracker FE-01-02/GAP-04, feature FE-01/03, standards auth/security và API, lifecycle/template/roadmap; BE README và BE-ID-IMP-09; DEC-ID-008/009/012; Common API §2.1/3.8/6/8.1, Security, Modules contract §5.5; OpenAPI v1 1.2.0 và trạng thái draft v2. Code tham chiếu PasscodeController/PasscodeLoginService, StepUpVerificationRequest/Controller, OtpChallengeService, FE transfer-api.

## 2. Kiểm tra sẵn sàng

Yêu cầu triển khai cả FE/BE được ghi nhận. DEC-ID-009 vẫn chặn positive login vì chưa có đăng ký/chứng minh sở hữu/hết hạn/thu hồi thiết bị và credential lifecycle. AGENTS.md mục 3 yêu cầu hỏi trước phần phụ thuộc quyết định mở. DEC-ID-008 bắt buộc OTP cho password login; không tự đổi chính sách này khi thêm passcode. FE-SEC-03 hiện không cho persist credential; không tự ghi secret vào localStorage/sessionStorage.

Người dùng đã chốt trong chat 30/11/2026: “Chốt PC-D01 dùng cookie thiết bị 30 ngày (đề xuất)”; “Ưu tiên passcode trên thiết bị đã đăng ký (đề xuất)”; “Mở rộng additive trên /api/v1 (đề xuất)”. Đã ghi DEC-ID-PASSCODE-20261130 và đồng bộ Common API, Security, Database, Modules contract, Audit và OpenAPI 1.3.0 trước code. Đây là quyết định triển khai của người điều hành, không ghi là có review độc lập của BE/Security.

## 3. Thay đổi và kịch bản

Đã triển khai source: migration V27; proof cookie DB_DEVICE/hash/expiry/version; đăng ký, đặt lại, thu hồi thiết bị với session password+OTP và OTP mới; login passcode; PASSCODE step-up và đổi sang OTP giữ binding/budget/expiry. Feature flag mặc định tắt; bật HTTP chỉ khi profile local/test/qa và explicit override. Không sửa migration cũ, ledger, threshold, RBAC hoặc yêu cầu OTP cho password login.

FE v1 có màn bảo mật/passcode, login nhanh theo device context, shared step-up và chuyển tiền chọn method theo challenge BE. Không persist credential ở storage hoặc query cache. V2/mock cũ không bị tự nâng thành runtime passcode. Staff approval v1 vẫn chỉ đọc; đã hỏi phạm vi mở action staff hay chỉ shared API/helper, còn chờ trả lời trước phần phụ thuộc.

## 4. Đối chiếu hoàn thành

Kết quả đã quan sát (các lượt sau sẽ bổ sung kết quả cuối):

- `gradlew.bat test --tests ...PasscodeHttpPostgreSqlIntegrationTest`: lần đầu 9 setup errors vì spy đặt trên transactional proxy; sửa test dùng ultimate target, chạy lại **9/9 đạt** với PostgreSQL/HTTP thật. Sau đó bổ sung durable audit login và các sửa nhỏ, đang kiểm lại; không dùng kết quả cũ thay lượt kiểm mới.
- Regression auth/session/architecture/audit: **128 tests, 2 failures**. Một assertion CANCELLED challenge đòi503 trái BE-ID-IMP-08 (dispatch503, verify CANCELLED409); sửa test xác nhận cả state và409. Một assertion migration chỉ tới25; cập nhật baseline26/27 và các migration suite liên quan. Lượt kế compileTestJava lỗi constructor AuthController test; đã cập nhật dependency mới.
- Một lượt Gradle trùng khi worker trước còn chạy lỗi không xóa được `build/test-results/test/binary/output.bin`; không coi là lỗi nghiệp vụ hoặc pass. Đợi worker gốc xong trước chạy tiếp.
- FE subset AuthFlow/session/passcode/transfer-controller: **50/50 đạt** ở lượt trước. `api:check` v1/v2 sau generate **đạt**. TypeScript bắt3 option `exact` không hỗ trợ trên getByRole trong test mới; đã bỏ option dư, đang kiểm lại.
- Chưa kiểm browser với backend mới, chưa QA deploy V27 hoặc kiểm HTTPS/cookie production. Chưa đóng task cha hoặc tuyên bố mọi luồng đã đạt.

## 5. Tài liệu và review

Kế hoạch tại management/21-passcode-implementation-plan.md. Ba quyết định thiết kế đã chốt; handoff BE và Security tách riêng, ghi rõ thay đổi và giới hạn. Review owner độc lập, duyệt UI cuối và mốc merge chưa có trong lượt này.

## 6. Kết quả lần chạy

**Đang triển khai/kiểm chứng**, chưa hoàn thành FE-01-02. Passcode đã có source FE/BE theo quyết định mới; FIDO enrollment/provider vẫn ngoài phạm vi và chưa đóng GAP-04 toàn bộ. Không commit/push/merge trong lượt này khi chưa có yêu cầu cho mốc đó; giữ nguyên các thay đổi task khác trong working tree.

### Cập nhật giữa lượt

- Chốt scope staff từ chat: “Hoàn thiện API/shared step-up; giữ staff chỉ đọc hiện tại (đề xuất)”, ghi DECISIONS; không còn chờ câu trả lời này.
- Regression BE `gradlew.bat test` với PasscodeHttpPostgreSqlIntegrationTest/DeviceMfaLoginHttpIntegrationTest/IdentityRestErrorMappingTest/SessionCustomerAccountReadPostgreSqlIntegrationTest và `*MigrationPostgreSqlIntegrationTest`: **130 tests, 0 failures**; PASSCODE riêng11 test. Đã thêm tests expiry sau VERIFIED, bind purpose/hash/session, ràng buộc DB và startup Secure guard sau lượt này; cần lượt kiểm mới.
- FE full Vitest lần1: **271 tests, 269 đạt, 2 lỗi** do hai assertion version contract1.2.0 chưa đổi1.3.0. Đã sửa version; retest hai file contract + shared step-up mới **7/7 đạt**. Lượt full cuối đang chạy. Lint toàn FE đạt; TypeScript đạt sau sửa option test; format đã sửa file test mới, cần kiểm cuối.
- Build FE production mocks=false đạt; cảnh báo chunk lớn và annotation zod vẫn có, không đổi bundler để giấu cảnh báo.
- QA Compose banking-qa-m7 rebuild image riêng passcode-qa-c1092cc, giữ volume/cổng18090/18091/15439 và origin FE5178. V27 đã áp, banking_app có quyền operation; sau đó thêmV28 để làm chặt CHECK UNKNOWN, không sửa migration đã áp. QA hiện đã cóV28.
- `node scripts/qa-passcode-smoke.mjs` **đạt** trên runtimeV27 với banking_app thật: đăng ký freshOTP, logout giữproof, thiếuproof403, loginPASSCODE200, một transfer tổng hợp10000001.00VND tớiqa-receiver, replay201 cùngreference `TXN42332578X0K4IKDZJGZ7`, fallback cùngID/budget/expiry và verifyOTP. Không submit transfer thứ2. Device riêng script đãthu hồi, logout và xóa cookiejar memory. V28 không được ghi ngược là đã chạy ở lượt API này.
- Browser IAB qua công cụ CUA: reload productionFE→loginpassword202→OTP→customer→Bảo mật; thấy danh sách rỗng, nút đăng ký chỉ bật sau tênthiếtbị; source flag/context/role hoạt động thật. Chưa nhập credential mới trên browser hoặc chứng minh lifecycle/loginPASSCODEbrowser. Quy tắc công cụ yêu cầu user tự nhập credential mới khi bàn giao thao tác; API test không thay bằng chứng browser.
- `gradlew.bat check` toàn repo đang chạy; phát hiện failures ở admin/context HTTP/passcodeHistory và test x-runtime-status cũ. Chưa kết luận mọi failure là baseline hoặc đã đạt toàn repo. Đã cập nhật x-runtime-status opt-in theo contract và cấu hình quota cao riêng testHistory để kiểm credential rejection thay vì429; rate-limit runtime vẫn giữ nguyên.

## Kết quả source cuối trước bàn giao browser

- Acceptance `gradlew.bat test` toàn nhóm Identity + affected migration/HTTP/architecture/customer: **745 tests,0 failures**, 8m58s, snapshot `backend-acceptance-summary.json`.
- Sau sửa HttpDeviceProofContext để cookie malformed/duplicate không chặn fallback mật khẩu+OTP: `gradlew.bat test` chọn PasscodeHttpPostgreSqlIntegrationTest, PasscodeRuntimeValidationTest, DeviceMfaLoginHttpIntegrationTest và PasscodeHistoryPostgreSqlIntegrationTest: **72 tests,0 failures**, 4m7s. Riêng passcode HTTP/PostgreSQL15 cases. Snapshot `backend-proof-final-summary.json`.
- FE full45 files/275 tests đạt; sau nhãn reset/revoke component passcode5/5 đạt. TypeScript, lint, format và build production cuối (asset index-CRH-SGUG.js) đều đạt. Không mở rộng test lại khi chỉ cập nhật tài liệu kết quả.
- QA source cuối đã rebuild/healthy, schema28; GET public context với DB_DEVICE=invalid trả available=true,registered=false,device=null. Image/schema và context thật ở `qa-runtime-summary.json`. Không ghi token/passcode/OTP vào các JSON evidence.
- Full BE check2446/78 failures snapshot cũ: nhóm29 lỗi được sửa/test lại trong acceptance; 49 failures/8 suites chưa sửa/retest, ghi `regression-open-items.md` và management/20. Không coi full repo check hoặc M7 đạt.
- Browser bản build cuối: password202→OTP→customer→Bảo mật thành công; ảnh thật `passcode-settings-qa.jpg`. Chưa agent nhập credential mới hoặc bấm hoàn tất enrollment. Đây không phải duyệt UI cuối. Khi bàn giao, user phải tự nhập/nhập lại passcode và tự submit theo quy tắc công cụ; không xin/ghi passcode vào chat/evidence.
- HEAD vẫnc1092cc, working tree142 dòng status (bao gồm cả task trước và source/docs mới); không reset hoặc stage/commit/push/merge. `git diff --check` đã đạt, chỉ cảnh báo Git đổi LF→CRLF theo cấu hình Windows.

Trạng thái lần chạy: **source FE/BE và API QA có kết quả; chờ browser credential lifecycle và regression toàn repo**, không đóng FE-01-02/GAP-04, không tự nghiệm thu hoặc ghi BE/Security review thay owner. Bản đọc kết quả chính: `result.md`; handoff riêng BE/Security đã liên kết từ đó.

### Browser visual audit trước manual credential entry

Đã nhập tên thiết bị QA và mở operation REGISTER qua UI, thấy OTP mới, countdown từ server, hai ô passcode trống và nút Xác nhận bị khóa. Ảnh đầu phát hiện selector `.field > span` đè display của wrapper Input.Password làm icon mắt xuống dòng; sửa giới hạn `span:first-child` cho label text và rebuild. Chưa tạo credential, chưa tự submit. Ảnh xác nhận sau sửa sẽ ghi cùng tên passcode-enrollment-qa.jpg; chỉ dùng ảnh thật sau khi đã quan sát, không coi ảnh đầu là UI đã duyệt.

### Mốc bàn giao nhập credential trên browser

Ảnh sau sửa selector đã quan sát đúng icon mắt bên phải input: [màn bảo mật](passcode-settings-qa.jpg), [form đăng ký trước nhập secret](passcode-enrollment-qa.jpg). FE build sau visual audit đạt, asset index-BxGM2eWi.js; chỉ CSS đổi sau các tests, không đổi API/nghiệp vụ. Browser reload giữ phiên OTP, mở REGISTER mới và hiển thị countdown/OTP/passcode/confirm; chưa có credential được tạo. Operation trước reload không complete, để hết hạn theo server; không dùng nó làm enrollment thành công.

Chuẩn bị bàn giao tài khoản qa-sender tại http://127.0.0.1:5178/security/passcode, tên thiết bị Trình duyệt QA của tôi. Chỉ OTP hiện có được điền trước; hai ô credential mới giữ trống. Công cụ browser yêu cầu user tự nhập credential mới, nhập lại và tự submit; không ghi passcode/OTP vào evidence. Còn chờ user thao tác và trả quyền điều khiển để kiểm bước tiếp, không coi request takeover là đã đăng ký thành công. Chưa kiểm responsive/mobile hoặc HTTPS thực tế của màn mới.
