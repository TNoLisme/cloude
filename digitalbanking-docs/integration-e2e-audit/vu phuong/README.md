# Bộ task triển khai sau audit

Ngày lập: 03/12/2026. Phạm vi và lịch theo [kế hoạch một tuần](WEEK-PLAN.md); nguồn lỗi là [audit nhóm 00–08](../README.md) và [kiểm tra baseline ngày 03/12](../evidence/preparation-2026-12-03-bdee2c9/run.md). Trạng thái triển khai và bằng chứng được cập nhật theo từng task bên dưới. Số ngày là cửa sổ phối hợp, không phải cam kết một người hoàn thành tất cả phần phát triển còn thiếu trong bảy ngày.

## Cách dùng

Giao từng task bằng mã và file, ví dụ: “Thực hiện VP-10 theo `vu phuong/tasks/VP-10.md`, đọc nguồn được dẫn, chỉ sửa trong phạm vi task và bàn giao evidence”. Bắt đầu **VP-01 → VP-02**, đồng thời chuẩn bị VP-03/VP-22/VP-23. Ưu tiên trực tiếp của bạn là **VP-06–VP-12**; phối hợp VP-13 để nghiệm thu Limit qua FE.

`VP-*` là task sửa/triển khai/kiểm chứng sau audit; `E2E-*` là ca nghiệm thu hiện có. Không thay ID ca E2E hoặc sửa kết quả cũ thành Pass. Khi nhận task, kiểm tra lại revision và hiện trạng trước khi quyết định cần sửa code hay chỉ chạy lại.

## Danh sách task

P1/P2 trong bảng là thứ tự triển khai; Severity của defect vẫn theo Test plan §9. Trạng thái cập nhật tại đây khi có kết quả thật.

| Task | Nội dung | Ngày dự kiến | Ưu tiên | Phụ thuộc để nghiệm thu | Trạng thái |
|---|---|---|---|---|---|
| [VP-01](tasks/VP-01.md) | Ghim baseline, QA và dữ liệu | 1 | P1 | Không | Hoàn thành QA local — [evidence](../evidence/VP-01/2026-12-03-184921-bdee2c9/run.md) |
| [VP-02](tasks/VP-02.md) | Gỡ lỗi fixture migration và phục hồi gate BE | 1 | P1 | VP-01 | Hoàn thành gate BE — 2.439/2.439; [kết quả](VP-02-RESULT.md) |
| [VP-03](tasks/VP-03.md) | Lưu runner browser, đối soát và ma trận evidence | 1, mở rộng xuyên tuần | P1 | VP-01 | Runner ban đầu đã kiểm chứng, chờ review. Biên nhận còn Fail ở VP-06. [Evidence](../evidence/VP-03/2026-12-04-145514-952044a/run.md) |
| [VP-04](tasks/VP-04.md) | Sửa OTP resend 429 khóa nhầm verify | 2, song song | P1 | VP-01, VP-03 | Chrome QA đạt cho CUSTOMER/ADMIN, chờ review. [Evidence](../evidence/VP-04/2026-12-04-151122-952044a/run.md) |
| [VP-05](tasks/VP-05.md) | Phiên, CSRF và logout đa tab | 2, song song | P1 | VP-01, VP-03; chốt phần contract còn mâu thuẫn | Logout v1 đã kiểm chứng Chrome QA, chờ review. Audit bền theo VP-18. [Evidence](../evidence/VP-05/2026-12-04-152109-952044a/run.md) |
| [VP-06](tasks/VP-06.md) | Validation, transfer cùng/khác chủ và biên nhận | 2 | P1 | VP-01, VP-03 | Biên nhận đã sửa, Chrome QA và validation đạt, chờ review. [Evidence](../evidence/VP-06/2026-12-04-153010-952044a/run.md) |
| [VP-07](tasks/VP-07.md) | Step-up, idempotency và mất phản hồi | 2–3 | P1 | VP-06; VP-04/05 cho hồi quy browser cuối | PostgreSQL/FE/Chrome QA đã kiểm chứng, chờ review. [Evidence](../evidence/VP-07/2026-12-04-182900-0a41ee5/run.md) |
| [VP-08](tasks/VP-08.md) | Đồng thời, ledger và rollback | 3 | P1 | VP-01, VP-02 | PostgreSQL183/183 và 5 vòng stress30/30 đã kiểm, chờ review. [Evidence](../evidence/VP-08/2026-12-04-184503-e1251f6/run.md) |
| [VP-09](tasks/VP-09.md) | Recovery, fencing và restart tiến trình thật | 3 | P1 | VP-01, VP-08 | Hai JVM/scheduler/restart/browser đã kiểm, chờ review. [Evidence](../evidence/VP-09/2026-12-04-191046-3aa2157/run.md) |
| [VP-10](tasks/VP-10.md) | Thực thi trần Limit và fail-closed | 1 chuẩn bị, 4 nghiệm thu | P1 | VP-01, VP-02 | BE/HTTP PostgreSQL đạt, chờ review. [Evidence](../evidence/VP-10/2026-12-04-200928-276cdf1/run.md) |
| [VP-11](tasks/VP-11.md) | Provision CUSTOMER default và backfill | 1 chốt contract, 4 nghiệm thu | P1 | VP-10; contract lifecycle, VP-18 cho audit kích hoạt | Fixture QA đạt; lifecycle/backfill bị chặn. [Evidence](../evidence/VP-11/2026-12-04-202715-b0ed564/run.md) |
| [VP-12](tasks/VP-12.md) | Usage, biên ngày, cutover và race cấu hình | 4 | P1 | VP-08, VP-10, VP-11 | PostgreSQL 141/141 và Chrome QA cutover đạt, chờ review. [Evidence](../evidence/VP-12/2026-12-04-203933-3e3a349/run.md) |
| [VP-13](tasks/VP-13.md) | FE maker–checker hạn mức | 2–4, song song | P1 | VP-02/03/04/05/10/11/12 | FET-09 Chrome/API QA và PostgreSQL đạt. [Evidence](../evidence/VP-13/2026-12-04-212756-4dd6c11/run.md) |
| [VP-14](tasks/VP-14.md) | Customer/history và tra cứu staff | 5 | P1 | VP-01, VP-03; VP-23 cho scope chưa rõ | Chrome QA 46 response, FE 270/270, BE 108/108. [Evidence](../evidence/VP-14/2026-12-04-215431-428562b/run.md) |
| [VP-15](tasks/VP-15.md) | FE role/privilege và thu hồi phiên | 2–5, song song | P1 | VP-02/03/04/05; VP-23 cho nguồn target | Chrome/API QA đạt bốn thao tác; target production theo VP-23. [Evidence](../evidence/VP-15/2026-12-04-220832-4a52adf/run.md) |
| [VP-16](tasks/VP-16.md) | Version rule Fraud 50M và kiểm biên | 1 chuẩn bị, 5 nghiệm thu | P1 | VP-01; VP-10/11 cho transfer 50M thực | V27, 130/130 BE và Chrome/API QA đạt. [Evidence](../evidence/VP-16/2026-12-04-221521-1dd27fa/run.md) |
| [VP-17](tasks/VP-17.md) | FE review fraud theo quyền | 5, song song | P1 | VP-03/04/05/16; VP-18 cho C3 cuối | Chrome QA, 271/271 FE, 51/51 BE. C3 giao VP-18. [Evidence](../evidence/VP-17/2026-12-04-222346-470e62a/run.md) |
| [VP-18](tasks/VP-18.md) | Audit bền AUTH và ma trận C1/C2/C3 | 1–5, song song | P1 | VP-01, VP-02 | AUTH và các C3 đã kiểm đạt; VP25 mở lại thiếu POST Admin C3 mức High. [Evidence](../evidence/VP-18/2026-12-04-223333-f698ddc/run.md) |
| [VP-19](tasks/VP-19.md) | Audit UI, filter, detail và export | 5, song song | P1 | VP-01, VP-03, VP-18 | Chrome/API QA, FE 272/272, BE 74/74. [Evidence](../evidence/VP-19/2026-12-04-224530-99077fb/run.md) |
| [VP-20](tasks/VP-20.md) | Notification retry và log từng lần gửi lỗi | 5 | P1 | VP-01; VP-06/18 cho kiểm tích hợp | Timeout/restart/log và tiền đạt; VP25 mở lại batch lease/attempt:10 FAILED trước gateway. [Evidence](../evidence/VP-20/2026-12-04-225433-205aa95/run.md) |
| [VP-21](tasks/VP-21.md) | Contract, status lỗi và correlation header | 1 rà, 5 sửa/kiểm lại | P1 | VP-01, VP-02 | 31 operation khớp công bố; 11 ca HTTP đúng một header. FE 272/272, BE 54/54. [Evidence](../evidence/VP-21/2026-12-04-230910-c741a88/run.md) |
| [VP-22](tasks/VP-22.md) | Runner, fixture và thực thi D5 | 1 chuẩn bị, 6 chạy tải | P1 | Đường tiền, audit, notification và policy đủ điều kiện theo file | QA local đạt 12.000/12.000 target, 200/200 mixed và toàn vẹn DB/hash. [Evidence](../evidence/VP-22/2026-12-04-231922-0b4c1dd/run.md) |
| [VP-23](tasks/VP-23.md) | Chốt scope mở và tách việc còn thiếu | 1 chốt, theo dõi xuyên tuần | P1 | Nguồn và người điều hành/owner tương ứng | BRL-003 đã sửa/kiểm. [VP-23A–G](tasks/VP-23-followups.md) ghi các quyết định còn chặn. [Evidence](../evidence/VP-23/2026-12-04-233459-bfbaae3/run.md) |
| [VP-24](tasks/VP-24.md) | D4, HTTPS, triển khai và restore drill | 1 chuẩn bị, 6 kiểm | P1 | VP-04/05/18/21; môi trường và scope đã chốt | Demo HTTPS/DR đã kiểm, chờ review; SEC-06 còn mở. [Evidence](../evidence/VP-24/2026-12-05-000818-6304243/run.md) |
| [VP-25](tasks/VP-25.md) | Hồi quy, traceability và báo cáo nghiệm thu | 7 | P1 | Kết quả hoặc lý do chặn của VP-01–VP-24 | Báo cáo hoàn tất, chờ review; sản phẩm NO-GO. [Evidence](../evidence/VP-25/2026-12-05-003539-07112ff/run.md) |

Phụ thuộc trong bảng là điều kiện đóng task; phần đọc nguồn, thiết kế, fixture hoặc test cô lập có thể làm sớm theo từng file. Không đợi tới ngày 6 mới viết runner D5 hoặc tới ngày 5 mới bắt đầu FE staff. VP-23 không chặn toàn dự án: chỉ chặn phần hành vi chưa có quyết định.

## Quy trình chung cho mọi task

1. Đọc `AGENTS.md`, nguồn của task và [Modules contract](<../../docs-common/design/05. Modules contract.md>). Task FE đọc thêm README/tracker/feature/standards/design và lifecycle FE. Không dùng code hiện có để tự đổi yêu cầu.
2. Ghim FE/BE SHA, working tree, OpenAPI version/hash, migration/rule/config, timezone, QA project/seed/port. Dùng dữ liệu synthetic và môi trường riêng; không reset DB dùng chung hoặc ghi credential vào evidence.
3. Tạo phiếu trước khi chạy tại `integration-e2e-audit/evidence/<VP-ID>/<RUN-ID>/run.md` theo [mẫu](../templates/task-run.md). Ghi lại ca E2E/FET/AC liên quan; nếu test fail, tìm nguyên nhân trước khi sửa.
4. Triển khai đúng phạm vi. Nếu dependency thiếu contract, nêu phương án thay thế, ghi vào Modules contract; hỏi người điều hành phần còn mơ hồ và ghi quyết định vào [DECISIONS](../../../DECISIONS.md). Dùng mock đúng contract cho kiểm đơn lẻ; đóng E2E bằng provider thật và PostgreSQL/browser thích hợp.
5. Kiểm tra tự động phù hợp, chạy lại ca gốc, review diff và cập nhật docs/feature/design/tracker tương ứng. Mọi ca tiền phải đối soát transfer/idempotency/balance/ledger/usage/reservation/audit/outbox, không chỉ HTTP 201.
6. Bàn giao thay đổi, lệnh và exit code, expected/actual, artifact đã lọc, phần còn thiếu và điều kiện mở lại. Không đổi expected chỉ để xanh, bỏ architecture gate, rewrite evidence cũ hoặc tự đánh dấu đã được duyệt/merge.

Tiêu chí hoàn thành chung: acceptance của task có evidence đúng mức chứng minh, kiểm liên quan đạt, docs đồng bộ, review theo quy trình và không còn defect chặn phạm vi. Task có thể bàn giao kết quả audit nhưng vẫn chưa hoàn thành triển khai nếu một ca bắt buộc còn Fail/Blocked. Trạng thái thực hiện `Chưa bắt đầu / Đang làm / Bị chặn / Chờ review / Hoàn thành` tách khỏi kết quả ca `Pass / Fail / Blocked / Chưa chạy / Hoãn có căn cứ`.

## Chính sách dùng xuyên suốt

Theo DEC-AUDIT-001/002: CUSTOMER default **5M/lệnh, 20M/ngày** được lưu thật; trần cấu hình **50M/lệnh, 100M/ngày** inclusive; OTP **≥10M/lệnh hoặc tổng dự kiến ngày >20M**; Fraud LARGE_VALUE **≥50M**. Đây là yêu cầu đích, chưa tự chứng minh runtime đã đổi. Với 50M+0,01, test rule ở evaluator; transfer theo trần sản phẩm phải bị Limit từ chối.

## Lịch khi chỉ có một người

Làm VP-01/02, chuẩn bị VP-03/22/23; tập trung VP-06–12 và phối hợp sửa VP-04/05/18 vì ảnh hưởng an toàn luồng tiền. Sau đó kiểm phủ VP-14–21, dành ngày 6 cho VP-22/24 và ngày 7 cho VP-25. Các feature mới lớn chưa kịp làm giữ Fail/Blocked và giao lại có owner, không tự chuyển Must thành Hoãn.


## GO-LIVE final — frozen application f06c50a

Gate kỹ thuật ngoài cloud/AI đạt trên frozen application f06c50a: backend2520/2520,line coverage90.35%/branch72.88%;frontend6gate286/286;16/16original journeys;FIDO/default/hold15checks,CCCD/Account9checks;axe15states0violations,native200%/keyboard/focus với bounds và stable CDP surfaces;slow Notification50SENT/0FAILED;recovery full+precommit,HTTPS/DR và20RPS600s+mixed/reconciliation đạt. All/prod FE audit0,127JAR libs0OSV advisory. Các Should hoãn chỉ theo DEC-GOLIVE-006; không giảm Must.

Kết quả hiện hành: [digitalbanking-docs/integration-e2e-audit/evidence/GO-LIVE/2026-12-05-163222/run.md](../evidence/GO-LIVE/2026-12-05-163222/run.md). Đây là kết luận kỹ thuật Single-bank/Core Simulated/synthetic, không human sign-off, cloud/AI acceptance hoặc actual deployment. Các báo cáo NO-GO/Blocked cũ giữ nguyên theo revision và được thay bằng matrix/evidence mới trong phạm vi đã xử lý.
