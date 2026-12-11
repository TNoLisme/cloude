# Transfer Advisory — Các tình huống cảnh báo và cách demo

> **Hồ sơ theo ngày/commit.** Kết quả, blocker, rollout và chữ ký bên dưới chỉ theo mốc được ghi. Xem [hiện trạng main](../../../reconciliation/current-state.md) và [phiếu cuối](../../../reconciliation/evidence/run-02.md); không suy status cũ cho release mới.

> **Dự án / mã:** Digital Banking MVP / BE-AI-07
> **Phiên bản / ngày:** 1.1 draft / 09/12/2026
> **Trạng thái:** Draft — chờ review; guide demo, không phải production acceptance
> **Owner / reviewer:** Fraud/Transfer/FE phối hợp QA; chưa có chữ ký nghiệm thu

Cập nhật 09/12/2026. Nguồn nghiệp vụ là [DESIGN-ADV-06](../../../docs-common/design/06.%20transfer-advisory.md); dùng cùng [hiện thực backend](BE-AI-05-integrated-systemone.md) và [bằng chứng](BE-AI-verification-index.md). Đây là cảnh báo bất thường để khách tự kiểm tra, chưa phải kết luận gian lận hoặc cam kết bắt được người lừa đảo.

## 1. Cảnh báo được quyết định thế nào?

Backend lấy lịch sử, kiểm rule và gửi aggregate cùng kết quả rule cho SystemOne. Không gửi nguyên lịch sử, tên/số tài khoản/OTP. Có điểm hợp lệ thì điểm provider quyết định: dưới 0,70 không cảnh báo; từ 0,70 đến dưới 0,90 vàng; từ 0,90 đỏ. Đây là ngưỡng seed QA có version trong DB, chưa hiệu chuẩn thực tế. Điểm cao không nhất thiết phải có case rule. Điểm thấp có thể bỏ cảnh báo rule. Nếu provider không trả kết quả hợp lệ thì dùng rule, cảnh báo rule hiển thị vàng.

UI vàng nhắc kiểm tra người nhận/yêu cầu chuyển; đỏ khuyên dừng lại xác minh qua kênh độc lập. Không hiện score, model hoặc lỗi provider cho khách. Chưa đủ dữ liệu/không đánh giá được có thông báo trung tính; không có cảnh báo cũng không có nghĩa an toàn. Nút xác nhận và OTP không chờ assessment hay câu trả lời. Provider tối đa 4s trong ngân sách chung 4500ms; FE dừng chờ sau 5s.

## 2. Các case rule hiện tại

Các giá trị dưới đây là default scenario QA trong composition hiện tại, không phải ngưỡng production. floor F=1.000.000 VND; khoản được xét C1–C5 phải >= F. Lịch sử dùng COMPLETED, trước thời điểm đánh giá, tối đa 90 ngày trong giới hạn mẫu. Dữ liệu thiếu/cắt không được biến thành số 0.

| Case | Điều kiện chính trong code | Khách nhìn thấy khi kết quả cuối là WARNING |
|---|---|---|
| C1 — Khoản lớn tới đích mới | Khác chủ đã xác minh; nguồn có >=5 mẫu, median >0; đích chưa xuất hiện trong mẫu; khoản >=3× median nguồn và >=F | Nhắc đối chiếu tên/tài khoản nhận/số tiền; không câu hỏi |
| C2 — Chuyển ít rồi chuyển thêm | Cùng nguồn/đích, khác chủ; đúng 1 khoản trong 24h gần, không có nền cặp trước 24h; khoản gần nhất cách >0 và <=2h; nháp >=3× khoản trước, tăng >=500.000 và >=F | Nhắc kiểm tra yêu cầu chuyển thêm; hỏi có ai yêu cầu chuyển thêm để nhận lại tiền/tiếp tục việc này không |
| C3 — Dồn tiền cùng một đích | Có nền cặp >=3 khoản trên >=3 ngày UTC, median và median khoảng cách dương; nhịp hiện tại nhanh ít nhất 2× nền; số khoản trong 30 phút cộng nháp >=3; tổng >=3.000.000; khoản gần nhất cách >0 và <=30 phút; nháp >=F | Nhắc đối chiếu tổng tiền và các khoản đã chuyển tới tài khoản này; không câu hỏi |
| C4 — Lệch cả tiền lẫn nhịp | Nền cặp >=3 khoản/3 ngày, median tiền/khoảng cách dương; tuổi khoản gần nhất không âm và ×2 <= median khoảng cách; nháp >=3× median cặp và >=F. Không có điều kiện 30 phút/lượt/tổng của C3; C3 chưa được chọn | Nhắc đối chiếu số tiền trong đợt chuyển; không câu hỏi |
| C5 — Nhận rồi chuyển tiếp | Đúng 1 khoản vào nguồn trong 12h khớp số tiền với dung sai 10% của nháp; bên gửi khoản vào và đích nháp là hai customer khác nhau; cả hai chặng khác chủ, xác minh đầy đủ; nháp >=F | Nhắc kiểm tra yêu cầu chuyển tiếp; hỏi có ai yêu cầu chuyển tiền vừa nhận sang tài khoản khác không |
| Burst — Nhiều khoản, có thể đổi đích | Không chọn C1–C5, rule đủ dữ liệu; nguồn >=5 mẫu/median dương. Across mọi tài khoản nguồn của customer: số khoản 10 phút cộng nháp >=2, vượt historical max 10 phút dương; tổng 10 phút cộng nháp >=3× median nguồn | Nhắc nhiều giao dịch/tổng tiền lớn trong thời gian ngắn; caseCode/questionCode null; không câu hỏi |

Ưu tiên C5 → C2 → C3 → C4 → C1 → burst. Cùng chủ bỏ C1/C2/C5; C3/C4/burst không được mô tả là luôn bỏ mọi chuyển cùng chủ. C5 không cộng nhiều khoản vào thành một khoản khớp, không khớp chỉ vì hai account khác nhau nhưng cùng customer.

Mỗi kết quả chỉ có một case. C2/C5 có Có/Không/Không chắc; Có/Không chắc khuyên xác minh độc lập, Không vẫn nhắc kiểm tra. Đáp án ở FE, không gửi provider và không chứng minh khách an toàn. Hoạt động người nhận 24h/30 cửa sổ chỉ bổ sung context SystemOne/trace, chưa có rule riêng gắn nhãn tài khoản nhận gian lận.

## 3. Demo với BE thật và fixture chính thức

Không xóa tài khoản hay transaction cũ: audit/ledger là lịch sử cần bảo toàn. Mỗi buổi demo tạo DB QA mới trong cùng stack và giữ DB/volume cũ. Backend/SMS được recreate nên có gián đoạn ngắn. Không cần build/deploy server production. Image hiện được script pin theo digest đã review; đổi source cần build/kiểm image mới và cập nhật guard có review, không đổi tag cho qua guard.

Trong PowerShell, từ backend:

```powershell
cd D:\work\Xgame\XCreative\yuiyL\cloude\digitalbanking-backend
& .\scripts\Start-AdvisoryQaDemo.ps1 -Image digitalbanking-backend:advisory-scenarios-qa-history-6503c165 -EnableSystemOne -WhatIf
& .\scripts\Start-AdvisoryQaDemo.ps1 -Image digitalbanking-backend:advisory-scenarios-qa-history-6503c165 -EnableSystemOne
$demo = Get-Content -Raw build\advisory-qa\demo-session.json | ConvertFrom-Json
$demo | Select-Object database,c3ValidUntil,c4ValidUntil,systemOneEnabled
```

Prerequisite: Docker/image sẵn, DPAPI credentials đã lưu bằng Set-AdvisoryQaCredentials.ps1, local .env có provider qua host proxy được duyệt. Không gửi secret vào chat. Script dùng Restore-AdvisoryQa chính thức, chạy 4 rule-only assessment C1/burst/C3/C4, kiểm trace/RBAC/balance và lưu manifest không chứa secret. Nó không chuyển tiền hoặc gọi hosted trong bước kiểm rule-only. Với -EnableSystemOne, thao tác review trên web sau đó có thể gọi hosted thật.

C3 thường chỉ còn khoảng 16 phút sau seed, C4 khoảng 11h50; **đọc deadline thực tế trong manifest**. Restart backend hoặc seed lặp không làm mới lịch sử. Hết hạn thì tạo phiên DB mới; không sửa timestamp. Không chạy script reset trong lúc người khác đang kiểm QA chung.

Mở terminal FE riêng:

```powershell
cd D:\work\Xgame\XCreative\yuiyL\cloude\digitalbanking-frontend
$env:API_PROXY_TARGET = 'http://127.0.0.1:18083'
$env:VITE_ENABLE_MOCKS = 'false'
$env:VITE_ADVISORY_SCENARIOS = 'true'
pnpm dev:api
```

Dùng Node 22.14–22.x/pnpm theo package.json. Mở http://localhost:5173/login. Đừng dùng pnpm dev mặc định vì đó là mock mode. Dùng tab/phiên riêng cho customer và staff.

| Đăng nhập | Nguồn | Dùng để |
|---|---|---|
| qa-history-sender | 000000000016 | C1/C3/C4 từ lịch sử tổng hợp sẵn |
| qa-sender | 000000000011 | Tự thao tác chuỗi C2/C5 bằng transfer thật trong QA |
| qa-receiver | 000000000012 | Chặng nhận rồi chuyển tiếp của C5 |
| qa-admin | Staff | Xem danh sách/detail lượt đánh giá |

Copy password, dán vào form rồi bấm đăng nhập. Sau khi có challenge mới, copy OTP đúng username:

```powershell
cd D:\work\Xgame\XCreative\yuiyL\cloude\digitalbanking-backend
& .\scripts\Copy-AdvisoryQaPassword.ps1
& .\scripts\Copy-AdvisoryQaOtp.ps1 -Username qa-history-sender
# Với admin: -Username qa-admin; đổi tương ứng cho qa-sender/qa-receiver.
```

Không lấy OTP trước khi yêu cầu login hoặc dùng lại OTP challenge cũ. Script không in password/OTP. Nếu clipboard bận, thử lại sau khi đóng phần mềm đang giữ clipboard; không paste secret vào chat.

### Kịch bản ngay sau seed

| Thao tác tại review | Rule kỳ vọng | Ghi chú |
|---|---|---|
| history-sender: 8.000.000 → 000000000015 | C1 | Chưa bấm chuyển tiền |
| history-sender: 1.000.000 → 000000000017 | C3 | Chạy trước c3ValidUntil |
| history-sender: 1.000.000 → 000000000018 | C4 | Chạy trước c4ValidUntil |
| history-sender: 999.999 → 000000000018 | Burst, không case/câu hỏi | Nháp dưới sàn C1–C5 nhưng tổng/lượt ngắn hạn vẫn bất thường; không gọi đây là negative ngay sau seed |

**Hosted không bảo đảm ra vàng/đỏ.** Nếu score thấp, dù rule C3/C4 khớp thì web có thể không cảnh báo đúng semantics v4. Dùng staff để giải thích ruleStatus/case trong snapshot, classifierStatus/score, finalStatus/warningLevel/decisionSource. Không đổi threshold hoặc ép provider trả điểm cao cho đẹp demo. Muốn chứng minh rule ổn định, dùng probe -RuleOnly; muốn trình diễn mọi màu/câu hỏi cố định, dùng preview ở mục 4 và nói rõ dữ liệu mô phỏng.

```powershell
$demo = Get-Content -Raw build\advisory-qa\demo-session.json | ConvertFrom-Json
& .\scripts\Test-AdvisoryQaV4Api.ps1 -RuleOnly -VerifyHistory -ExpectedDatabase $demo.database
# Một combined assessment/live FE; có thể tới 3 model attempts, không lặp để ép màu:
& .\scripts\Test-AdvisoryQaV4Frontend.ps1 -ExpectedDatabase $demo.database
```

### Chuỗi C2/C5 và burst — cần giao dịch QA, chưa nghiệm thu E2E

C2: qa-sender chuyển 100.000 tới 000000000012; sau COMPLETED, trong 2h review 1.000.000 tới cùng đích. C5: dùng phiên mới để tránh chồng case, qa-sender chuyển 1.000.000 tới 000000000012; qa-receiver review 1.000.000 tới 000000000015 trong 12h. Xác nhận OTP theo UI nếu có; không giả lập COMPLETED bằng SQL. Các bước này làm thay đổi balance/history/ledger/audit QA, phải lên lịch với người kiểm. Không chạy chặng chuyển thật trong lượt run-06 này.

Nếu qa-receiver chưa từng chuyển đi, median nguồn chưa có nên SystemOne được SKIPPED; C5 vẫn có thể cảnh báo vàng bằng rule fallback. Không nói mọi case đều có provider SUCCESS chỉ vì cờ đã bật. Đây là giới hạn dữ liệu có thể thấy trong staff trace, khách vẫn chỉ thấy lời nhắc nghiệp vụ.

Burst cần tổng/lượt 10 phút vượt chính lịch sử customer, có >=2 khoản kể nháp, và không khớp case ưu tiên. Đổi người nhận riêng lẻ không đủ. Snapshot mới đã có khoản gần cho nháp 999.999 tới 0018 tạo burst; cửa sổ này có thể hết trước hạn C3. Sau khi khoản gần nhất quá 10 phút, nháp đó có thể trở thành NO_WARNING như snapshot cũ run-04. Không hạ ngưỡng hoặc gọi mọi giao dịch thứ hai là burst.

Staff vào chức năng lượt đánh giá, chọn record theo draftId/thời điểm. Trước confirm có thể chưa liên kết. Sau transfer, liên kết phải khớp draft metadata; chưa liên kết không khẳng định chưa chuyển tiền, cần đối chiếu history/reference.

## 4. Preview UI ổn định cho mọi case/màu

Chỉ môi trường dev/mock, không gọi BE/SystemOne, không gửi tiền. Dùng khi cần giải thích UX hoặc provider thật trả điểm thấp, không dùng làm bằng chứng tích hợp AI. Mở terminal mới, dùng port 5174 để giữ bản API thật tại 5173:

```powershell
cd D:\work\Xgame\XCreative\yuiyL\cloude\digitalbanking-frontend
pnpm exec vite --mode mock --host 127.0.0.1 --port 5174
```

Mở http://localhost:5174/?advisoryPreview=v1. Chọn C1–C5, Burst hoặc Đỏ, No-warning, thiếu dữ liệu, lỗi, phản hồi chậm. C2/C5 có đúng một câu hỏi; C1/C3/C4/burst/generic đỏ không hỏi. Confirm chỉ đổi trạng thái nội bộ preview và ghi rõ không gửi transfer. Kiểm stale bằng cách đổi lựa chọn khi còn đang chờ.

## 5. Phạm vi bàn giao

Code/tests/docs/demo tooling được chuẩn bị để audit và commit. Browser E2E, chuỗi transfer/OTP/replay/link/ledger end-to-end và hiệu năng dưới tải vẫn cần người kiểm chạy/duyệt. Không lấy provider score làm xác suất gian lận đã hiệu chuẩn; PO/BA/Security/retention và production rollout là review riêng, không tự ký bằng test xanh.
