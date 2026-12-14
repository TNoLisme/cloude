# Rà soát nghiệp vụ của Thịnh — Fraud, Advisory, Audit và Notification

> Ngày: 12/12/2026 · Baseline đối chiếu: `16884b60` + thay đổi docs chưa commit.
> Trạng thái: hồ sơ rà soát và hướng dẫn đọc; không phải quyết định nghiệp vụ mới hay biên bản phê duyệt.

## 1. Mục tiêu, phạm vi và nguồn

Chuẩn bị bảo vệ theo chuỗi nhu cầu → yêu cầu → luồng nghiệp vụ → thiết kế → hợp đồng → bằng chứng. Phạm vi gồm Fraud T2, cảnh báo trước xác nhận Rule + SystemOne, Audit, và Notification ở các điểm liên quan. Không thay đổi code, dữ liệu, cấu hình provider hoặc các chính sách đã chốt; không chạy lại web/DB trong đợt này.

Cách tổ chức tham khảo [task hợp đồng của Vũ](../modules/transfer/tasks/BE-TRF-01.md): nêu phạm vi, thứ tự nguồn, phụ thuộc, rủi ro, kết quả kỳ vọng và điều kiện đóng. Không lấy số test xanh làm chữ ký duyệt nghiệp vụ. Các báo cáo cũ giữ đúng revision/môi trường, không sửa kết quả lịch sử.

Thứ tự nguồn: [BRD](../../docs-common/02.%20BRD.md), [SRS](../../docs-common/03.%20SRS.md), [Database](../../docs-common/04.%20Database%20design%20%26%20analysis.md), [API](../../docs-common/07.%20API%20contracts.md) → thiết kế common → đặc tả module → evidence. [DECISIONS](../../../DECISIONS.md) ghi quyết định thay đổi. Source dùng để phát hiện sai lệch, không tự biến hiện trạng code thành yêu cầu đã duyệt.

## 2. Phần việc và hai luồng phải tách

[Phân công gốc](../../docs-common/11.%20Resource%20%26%20Staffing%20Plan.md) giao Thịnh Fraud, Audit, Notification, AI mở rộng và phối hợp Admin. Phân công người trình bày slide mới không tự thay owner triển khai trong hồ sơ dự án. Không nhận toàn bộ Transfer, Admin, Ledger hay Cloud là công việc cá nhân.

| Luồng | Ai dùng, mục tiêu | Kết quả | Không làm |
|---|---|---|---|
| Advisory trước Confirm | Khách hàng; nhắc kiểm tra bất thường trước chuyển | NONE/YELLOW/RED; có thể có câu hỏi C2/C5; trace best-effort cho staff | Không tạo fraud flag, không chặn tiền, không thay OTP/Limit |
| Fraud trong T2 | Operations; phát hiện rule match và rà soát | Fraud flag có rule/version/evidence; quyết định cho Transfer áp dụng | Không tự ghi balance/ledger; review sau giao dịch không hoàn tiền |
| Audit | Vận hành/Auditor theo quyền; trả lời ai làm gì, lúc nào, với giao dịch nào | Nhật ký nghiệp vụ, liên kết truy vết, kiểm tra toàn vẹn | Không phải bộ phát hiện gian lận, không chứng minh dữ kiện ban đầu chắc chắn đúng |
| Notification | Khách hàng; nhận OTP và kết quả chuyển tiền | OTP qua gateway; kết quả qua outbox | Không phải banner AI; lỗi SMS sau commit không đảo giao dịch |

### Luồng Fraud và hậu kiểm

Transfer kiểm quyền, số dư, hạn mức và OTP theo luồng chung. Sau khi tiếp nhận intent, T2 đánh giá Fraud trước ghi nợ/ghi có. LARGE_VALUE/HIGH_FREQUENCY mặc định gắn cờ rồi tiếp tục. Nếu giao dịch hoàn tất, biến động tiền, ledger, cờ, audit bắt buộc và outbox được phối hợp trong transaction tương ứng; T3 mới gửi thông báo bên ngoài.

Operations đọc cờ OPEN/UNDER_REVIEW, xem rule/version/dữ kiện và quyết định ALLOW/BLOCK/ESCALATE/CLOSE. Quyết định cập nhật cờ cùng audit. `BLOCK` ở màn hậu kiểm không đảo giao dịch đã COMPLETED. Auto-block trước hạch toán là cơ chế khác: schema V21 chỉ cho cấu hình với UNUSUAL_PATTERN; rule này không bật mặc định. Phạm vi xử lý điều tra, phong tỏa hoặc hoàn tiền ngoài nghiệp vụ đã có không được tự suy ra từ chữ BLOCK.

### Luồng Advisory

Khách nhập nháp; backend tự lấy dữ liệu đã được phép đọc, tính rule và có thể gọi SystemOne bằng aggregate được giới hạn. V4 dùng điểm provider hợp lệ để quyết định mức cuối; điểm thấp có thể bỏ warning của rule. Nếu provider không có điểm hợp lệ thì dùng rule fallback. Confirm và OTP không chờ đánh giá hay đáp án. Trace phục vụ giải thích, không có bảo đảm ghi mọi lượt như audit bắt buộc.

## 3. Bản đồ truy vết để mở tài liệu khi được hỏi

| Câu hỏi nghiệp vụ | Nguồn yêu cầu | Nguồn chi tiết / bằng chứng |
|---|---|---|
| Vì sao cần phát hiện/rà soát bất thường? | BRD BR-035–037; SRS FR-044–048, UC-010, AC-026/027 | [Thiết kế Fraud](../../docs-common/design/03.%20fraud-detection-rules.md); [đặc tả module](../modules/fraud/tasks/BE-FRD-01-rules-and-review.md) |
| Đếm bao nhiêu lượt, khoảng nào? | BRD §6.7; SRS §2.13.5 | Thiết kế Fraud §6.3; [BE-INT-07](integration%20modules/BE-INT-07-verification.md) |
| Ngưỡng Fraud có mâu thuẫn OTP/Limit? | BRD/SRS defaults; DEC-AUDIT-001 | [VP-16](../../integration-e2e-audit/evidence/VP-16/2026-12-04-221521-1dd27fa/run.md); [FINAL](../../docs-common/design/FINAL-2026-12-05.md) |
| Ai được xem/duyệt, quyết định tác động gì? | SRS FR-048; API §8.7 | Thiết kế Fraud §7; [VP-17](../../integration-e2e-audit/evidence/VP-17/2026-12-04-222346-470e62a/run.md) |
| AI có nằm trong MVP không? | BRD §1.5, SRS mục Extension, DEC-AI-03…06 | [Thiết kế Advisory](../../docs-common/design/06.%20transfer-advisory.md); [ma trận kiểm chứng](../../docs-common/design/07.%20transfer-advisory-scenarios-acceptance.md) |
| C1–C5 có ý nghĩa gì? | Thiết kế Advisory §3 | [Giải thích case/demo](../modules/fraud/demo/BE-AI-07-cases-and-demo.md); đây là guide, không nguồn duyệt mới |
| Bằng chứng kiểm AI là gì? | Ma trận Advisory | [Chỉ mục](../modules/fraud/tasks/evidence/BE-AI-verification-index.md); [browser tích hợp 09/12](../../docs-frontend/evidence/FE-REL-V1-AI-ADVISORY/2026-12-09-yuiyl-integration/report.md) |
| Vì sao cần Audit khi đã có lịch sử? | BRD BR-024–028; SRS FR-034–038, UC-012, AC-018–022/034 | [Thiết kế Audit](../../docs-common/design/01.%20audit-traceability.md) |
| Giữ dữ liệu thế nào? | BRD BR-041; SRS FR-053; DEC-FINAL-004 | [Retention hiện hành](../modules/audit/tasks/BE-AUD-03-retention-legal-hold.md); [FINAL-FIX](../../integration-e2e-audit/evidence/FINAL-FIX/2026-12-05-140548/run.md) |
| OTP khác thông báo chuyển tiền thế nào? | BRD BR-033/034; SRS FR-041–043, AC-025 | [Notification](../modules/notification/tasks/BE-NOT-01-transactional-outbox.md); [BE-INT-08](integration%20modules/BE-INT-08-verification.md) |

## 4. Những số liệu và điều kiện dễ nhầm

- Default customer limit: 5 triệu/lần, 20 triệu/ngày. Trần sản phẩm và giới hạn đã được duyệt không phải hạn mức mặc định của mọi khách hàng.
- Step-up: từ 10 triệu/lần hoặc tổng dự kiến ngày vượt 20 triệu. Đây là xác thực bổ sung, không phải kết luận gian lận.
- LARGE_VALUE baseline: từ 50 triệu; muốn đi hết tới Fraud phải đủ số dư và hạn mức được duyệt. Không hứa tài khoản mặc định chuyển được 50 triệu.
- HIGH_FREQUENCY: hơn 5 intent trong 600 giây; lần thứ 6 mới khớp. Đếm intent T1 đã commit, có cả PENDING/FAILED; retry/replay không tạo intent mới thì không tăng count.
- Lịch sử Advisory dùng COMPLETED, không phải cùng tập đếm với HIGH_FREQUENCY T2.
- Điểm 0.700/0.900 là ngưỡng QA có version, chưa được hiệu chuẩn; 0.90 không có nghĩa chắc chắn gian lận 90%.
- `C1` trong catalog Audit là nhóm sự kiện tiền tệ; `C1` trong Advisory là case khoản lớn tới đích mới. Hai hệ ký hiệu khác nhau.
- Tối thiểu 5 năm là chính sách dự án; không suy đây là chứng nhận đáp ứng mọi luật ngân hàng. MVP giữ nguồn, không có endpoint purge sau năm thứ 5.

## 5. Sai lệch đã sửa trong đợt này

| Nhóm | Sai lệch | Sửa theo căn cứ đã có |
|---|---|---|
| Fraud review | Notes bắt buộc 1–1000, mã lỗi khác API, thiếu NOWAIT | Notes tùy chọn tối đa 500; FRAUD_FLAG_ALREADY_CLOSED; ghi rõ BLOCK hậu kiểm |
| Fraud schema/ownership | Kiểu/nullability và CHECK không khớp catalog/migration; đọc thẳng Transfer; mô tả unique quá rộng | Đồng bộ phần đã đối chiếu V15/V21 và catalog; dùng projection; không giả DB constraint |
| Fraud tích hợp | Header chờ T2, ngưỡng 50M còn chờ V27, public port cũ | Dẫn BE-INT-07/VP-16; public port hiện hành; nêu rõ lỗi phục hồi có điều kiện |
| Audit | Quy trình chính vẫn purge/checkpoint cũ dù header FINAL | Copy-only, V30 audit_archive_checkpoint, hold ACTIVE chặn toàn archive |
| Audit/log | C4 bị hiểu như luôn ghi audit bền; khóa chuỗi sai mô tả | Tách log/metric C4 và audit C1/C2; khóa chuỗi hiện hành |
| Advisory evidence | Các trang hiện hành chỉ kể run-06, bỏ sót browser tích hợp | Dẫn report 09/12 và giới hạn provider double; không tạo hosted E2E giả |
| Lịch sử | BE-AI-03 và kế hoạch retention cũ dễ bị coi là hiện hành | Gắn trạng thái lịch sử, giữ kết quả gốc |
| Notification/SRS | Header chờ ghép, migration/kênh và OpenAPI cũ | Dẫn tích hợp, V16/V22, SMS simulated phạm vi release; SRS trỏ OpenAPI 1.9.0 |

Không xóa tài liệu nghiên cứu AI cũ: có giá trị giải thích lựa chọn bị loại, nhưng không dùng để mô tả hệ thống hiện hành. Không di chuyển hàng loạt file evidence hoặc nhân bản bảng ngưỡng sang tài liệu mới.

## 6. Quyết định thiết kế và giới hạn của phiên bản demo

| Vấn đề | Quyết định | Lý do và căn cứ |
|---|---|---|
| Điểm AI khác kết quả rule | Với điểm hợp lệ, dùng điểm để chọn mức cuối. Dưới 0,70 thì bỏ cảnh báo của rule. Thiếu điểm hợp lệ thì dùng kết quả rule. | Bản nháp chỉ cần một mức để hiển thị. Giữ kết quả rule dự phòng giúp vẫn đánh giá được khi dịch vụ ngoài gián đoạn. DEC-AI-04 quy định cả ngưỡng và trường hợp dự phòng. |
| Vai trò của AI | Advisory là phần mở rộng trước xác nhận. Khách vẫn có thể tiếp tục chuyển tiền. | Khách có cơ hội kiểm tra lại giao dịch. Quyền quyết định chuyển tiền, xác thực và hạn mức thuộc luồng Transfer. Xem BRD §1.5, DEC-AI-04 và thiết kế Advisory. |
| Quyết định BLOCK sau giao dịch | Operations ghi kết quả xử lý cờ. Giao dịch đã hoàn tất giữ nguyên. | Đối tượng thẩm định là cờ. Hoàn tiền hoặc phong tỏa cần nghiệp vụ và thẩm quyền riêng. SRS FR-048, thiết kế Fraud §7. |
| Ghi chú và chuyển cấp | Người thẩm định phải chọn quyết định; ghi chú là tùy chọn, tối đa 500 ký tự. ESCALATE đưa cờ về UNDER_REVIEW. Quy trình demo dừng ở trạng thái này cho đến khi Operations tiếp tục xử lý. | Quyết định có cấu trúc để tra cứu và audit. Ghi chú bổ sung tình tiết từng ca. MVP không cam kết thời hạn xử lý, tự phân người nhận, mở lại cờ cuối hay tự thông báo khách sau hậu kiểm. API §8.7 và BE-FRD-01 §5. |
| Lỗi Audit lúc ghi kết quả tiền | Nếu toàn bộ T2 hoàn tác, giữ PENDING để đối soát. | T1 đã ghi nhận lệnh. Chỉ kết thúc khi có căn cứ an toàn cho kết quả cuối. SRS §2.12.1 và DD-CON-11. |
| Phạm vi lưu giữ | Chính sách Audit và legal hold áp dụng theo từng lớp dữ liệu đã nêu. Trace Advisory phục vụ giải thích theo quyền và được ghi khi có thể. | Nhật ký bắt buộc và trace có mục đích khác nhau. Không gán số năm lưu của Audit cho trace khi nguồn chưa quy định. DEC-FINAL-004 và thiết kế Advisory. |

**Điều kiện ngoài phạm vi demo.** Việc hiệu chuẩn ngưỡng bằng dữ liệu có nhãn, phê duyệt sử dụng dữ liệu thật, thời hạn lưu trace trên production và xác minh phiên bản đang chạy trên web là các đầu việc riêng. Bằng chứng kỹ thuật và người có thẩm quyền xác nhận được ghi theo từng mốc trong hồ sơ nghiệm thu.

## 7. Nghiệm thu đợt rà docs và bàn giao

Tiêu chí đợt này: chỉ sửa docs có căn cứ; tách current/history; liên kết đúng phạm vi bằng chứng; không đổi quyết định hoặc test results cũ. Kiểm `git diff --check`, đọc lại các đoạn sửa và kiểm đích của liên kết Markdown tương đối mới/thay đổi. Không chạy test backend/frontend vì không sửa mã; không coi thao tác đó là runtime acceptance.

Bước tiếp theo: Thịnh đọc luồng và bảng nguồn ở §§2–4; nhóm xử lý quyết định mở ở §6. Sau đó mới chuẩn bị slide ngắn và chọn một luồng demo trên URL thật cùng tài khoản/fixture được phép. Chưa thực hiện slide hay demo web ở đợt rà tài liệu này.

## 8. Hỏi đáp theo một tình huống giao dịch

Giả sử khách gửi lệnh thứ sáu trong mười phút, cùng customer, đủ số dư và hạn mức, mỗi lần là một intent riêng đã được tiếp nhận. Dùng tình huống này để giải thích đặc tả trên giấy. Khả năng tái hiện với dữ liệu của web triển khai cần kiểm riêng.

| Thầy hỏi | Cách giải thích | Mở tài liệu nào |
|---|---|---|
| Vì sao gắn cờ khi sáu lệnh đều nhỏ? | Quy tắc tần suất đo số intent, độc lập với quy tắc giá trị lớn. Biên dưới của cửa sổ 600 giây bị loại, biên trên được tính. Năm intent chưa vượt ngưỡng. Bấm lại cùng yêu cầu và được phát lại kết quả cũ cũng chưa tạo intent thứ sáu. | SRS FR-044–048, §2.13.5 và thiết kế Fraud §6.3 |
| Có cờ mà khách vẫn thấy chuyển thành công, hệ thống sai ở đâu? | HIGH_FREQUENCY mặc định yêu cầu hậu kiểm. Transfer vẫn có thể hoàn tất khi các kiểm soát tiền và Audit đều đạt. Operations xem dữ kiện cùng phiên bản rule đã áp dụng, kể cả khi cấu hình sau này đổi. | BRD BR-035–037, BE-FRD-01 §3 và hợp đồng module §11.2 |
| Admin có quyền cao, vì sao không bấm BLOCK được? | Quyền thẩm định thuộc Operations. Admin và Auditor có quyền đọc cờ. BLOCK đổi cờ sang BLOCKED và ghi ai quyết định. Trạng thái COMPLETED cùng bút toán đã ghi vẫn giữ nguyên. ESCALATE đưa cờ sang UNDER_REVIEW để tiếp tục xử lý. | [Tích hợp Admin §3–4](../modules/admin/BE-ADM-01-fraud-audit-integration.md), [Security, ma trận quyền](../../docs-common/design/04.%20security.md) |
| Nhân viên vừa bấm BLOCK mà ghi nhật ký thất bại thì sao? | Thay đổi cờ và audit quyết định phải cùng thành công. Nếu ghi audit thất bại, quyết định hậu kiểm bị hoàn tác. Giao dịch chuyển tiền trước đó đã kết thúc trong một lần xử lý khác. | BE-ADM-01 §3.1 và BE-FRD-01 §5, sự kiện FRAUD_FLAG_REVIEWED |
| Cũng lỗi ghi nhật ký, nhưng lỗi xảy ra ngay khi chuyển tiền thì sao? | T1 đã lưu intent. Nếu audit bắt buộc ở T2 lỗi và toàn bộ T2 rollback, số tiền chưa dịch chuyển và intent vẫn PENDING để đối soát. Chỉ trả FAILED khi có căn cứ kết thúc an toàn. | [Thiết kế nhất quán, DD-CON-11](../../docs-common/design/02.%20consistency-concurrency.md), SRS FR-019/022 và AC-034 |
| Vì sao gửi SMS lỗi mà không hoàn tiền? | T2 đã ghi kết quả tiền và yêu cầu gửi thông báo cùng nhau. Sau commit, T3 mới giao thông báo cho cổng SMS. Phần được thử lại là việc gửi. OTP dùng để xác thực trước đó đi qua gateway sau khi lưu challenge. | BRD BR-033/034, SRS AC-025 và BE-NOT-01 |
| Làm sao phân biệt sự cố vận hành với quyết định của nhân viên? | Lỗi đánh giá Fraud có thể tạo log và bộ đếm sau khi phục hồi an toàn. Việc nhân viên đổi cờ phải có bản ghi audit bền vững. Khi điều tra một lượt xử lý, lần theo correlation ID. | Thiết kế Fraud §8, §10 và [runbook Cloud §9.2](../../docs-common/12.%20Cloud%20Deployment%20%26%20Runbook.md) |

**Khi được hỏi về quy trình làm tài liệu.** Bắt đầu bằng BRD để chỉ ra người dùng và nhu cầu, sang SRS để chỉ ra hành vi có thể kiểm tra. Sau đó mở thiết kế hoặc hợp đồng để giải thích điều kiện, quyền và kết quả khi lỗi. Cuối cùng mới mở đúng evidence có môi trường và phiên bản. Liên kết truy vết chứng minh các tài liệu khớp nội dung. Muốn chứng minh thứ tự thực hiện thực tế, cần lịch sử phiên bản hoặc biên bản duyệt có ngày. Bản sửa ngày 12/12 là lần đối chiếu sau triển khai.

**Vị trí tài liệu.** BRD giữ mục tiêu và phạm vi release, SRS giữ luồng và tiêu chí chấp nhận, design giữ quy tắc liên module, đặc tả module giữ trách nhiệm và quyền thao tác. Guide C1–C5 và ma trận QA phục vụ hai người đọc khác nhau. Nếu thầy hỏi vì sao tồn tại cả hai, mở guide để giải thích tình huống rồi dùng ma trận để chỉ biên và kết quả kỳ vọng. Các report test giữ nguyên ở revision đã chạy.

### Kiểm tra bản bổ sung ngày 12/12/2026

- Nền `16884b60`, working tree đã có sửa đổi nghiệp vụ trước lượt kiểm tra. Yêu cầu của Thịnh trong chat ngày 12/12 là kiểm docs trước, tham khảo cách Vũ tổ chức tài liệu và chuẩn bị giải thích khi bảo vệ.
- Đã sửa sơ đồ SRS §2.12.1, tổng quan Fraud (đối chiếu catalog §4.7 và migration V15), tổng quan Notification (đối chiếu BR-033 và BE-NOT-01), thêm đường dẫn ở chỉ mục công việc nhóm và bộ hỏi đáp §8.
- `git diff --check` trả mã 0, Git có cảnh báo chuyển LF/CRLF. Kiểm đích file của 160 liên kết Markdown tương đối trong 20 file tài liệu đang thay đổi bằng Python/pathlib, không phát hiện đích thiếu. Phép kiểm này không xác minh anchor, wikilink, phê duyệt hay hành vi trên web triển khai.

### Chỉnh lại thư mục nghiệp vụ ngày 12/12

Fraud giữ 7 file Markdown ở cấp chính và chuyển 13 hồ sơ cũ vào archive. Audit giữ 3 cặp đặc tả/bằng chứng cùng chỉ mục. Notification giữ 1 cặp đặc tả/bằng chứng cùng chỉ mục. Bỏ danh sách lớp Java, số test cũ và nhật ký sửa fixture khỏi phần giới thiệu. Các bản kiểm chứng vẫn tra được theo task. Kiểm đích của 402 liên kết Markdown trong các module và các tham chiếu liên quan bằng Python/pathlib, có đủ đích.

### Tách thiết kế, triển khai và kiểm chứng

Theo yêu cầu tiếp theo của Thịnh, các module dùng README làm trang tra cứu, design.md mô tả quyết định nghiệp vụ và tasks chứa đặc tả triển khai. Báo cáo kiểm riêng nằm ở tasks/evidence. Hướng dẫn trình diễn Advisory nằm trong fraud/demo. Kế hoạch bàn giao run-06 được đưa vào fraud/archive cùng các mốc lịch sử, giữ một cấp thư mục. Kế hoạch kiểm BE-AUD-03 được đổi tên theo mục đích và dẫn tới kết quả FINAL-FIX. Đợt này đối chiếu đích file của 264 tham chiếu Markdown và wikilink thuộc phạm vi kiểm, tất cả đều tồn tại. git diff --check đạt. Đây là thay đổi tài liệu.

### Đối chiếu sau review độc lập ngày 12/12

Theo yêu cầu của Thịnh trong chat, đã sửa trách nhiệm đếm intent, khóa chuỗi Audit và chú thích bằng chứng rollback T2 của Notification. Thiết kế Advisory nêu đánh đổi khi điểm thấp bỏ cảnh báo rule. Thiết kế Notification dẫn ca lỗi OTP và lỗi SMS kết quả trong BE-INT-08. README Fraud dẫn tới bằng chứng theo ba thời điểm. Các hồ sơ archive dễ nhầm đã có nhãn lịch sử. Nền 16884b60, working tree có thay đổi trước lượt này. Đã kiểm 91 đích liên kết tương đối trong 13 tài liệu, đích heading mới và testcase rollback trong JUnit backend-check-success của VP-02. Kết quả thuộc lượt chạy đã lưu.

### Chuẩn hóa nội dung theo mẫu Transfer ngày 13/12/2026

Yêu cầu của Thịnh trong chat bao gồm cả sườn mục và nội dung trong file. Đã đối chiếu các loại hồ sơ trong Transfer: thiết kế, task 01–07, kế hoạch, các nhóm matrix/proposal/verification/handoff và ops. Ba module dùng thiết kế bảy nhóm mục, có tasks/README theo dõi phụ thuộc, sáu task có nguồn/dependency/đầu việc/AC và heading chuyên môn, bốn report thành phần có phạm vi/môi trường/revision/expected/actual/giới hạn. Các mã đầu việc bổ sung phục vụ truy vết tài liệu, không thay tên test lịch sử. Giữ nguyên các số liệu đã lưu; bản gốc chưa có SHA thì ghi thiếu dữ kiện. Kiểm 215 đích file tương đối thuộc phần hiện hành đều tồn tại. Không chạy test ứng dụng trong lượt chỉnh cấu trúc này.
