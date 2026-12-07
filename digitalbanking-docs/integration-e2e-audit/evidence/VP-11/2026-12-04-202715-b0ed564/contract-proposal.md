# Đề xuất VP-11 — Cấp CUSTOMER default

**Căn cứ ngày 04/12/2026.** Người dùng yêu cầu “tuân theo SRS BRD”. BRD §6.7 và SRS §2.8/UC-011 quy định default bền vững 5.000.000,00 VND/lệnh và 20.000.000,00 VND/ngày, quy trình cấu hình maker–checker và audit. Dùng workflow đã mô tả trong BP-005/UC-011 cho phần vận hành có thể kiểm bằng QA. SRS/BRD chưa chỉ định sự kiện hoặc caller tự động kích hoạt Customer, quyền chạy backfill production và cơ chế áp dụng chỉ khi chưa có config ở mọi tình huống race.

## Phương án theo BP-005 và UC-011 — Maker–checker

- Bắt đầu sau khi có Customer bền vững và đủ điều kiện xử lý. Customer mất điều kiện trước khi duyệt thì dừng xử lý và đối chiếu lại. Giữ điều kiện money path hiện có và chỉ cho phép chuyển tiền sau khi config CUSTOMER đã commit, đang hiệu lực và có audit C2.
- Quy trình vận hành gọi proposal và APPROVE qua Admin hiện có. Limit sở hữu write qua `LimitConfigMutationPort`. Dùng hai nhân sự có quyền maker/checker và proof nhạy cảm theo hợp đồng. Không mở endpoint Customer mới. Chốt owner tiếp nhận trigger/batch và thẩm quyền thực thi trước tích hợp lifecycle.
- Mỗi thao tác giữ cùng idempotency key/payload khi retry. Operation cấp ban đầu chỉ nhận khách chưa có cấu hình CUSTOMER trong phạm vi đã chốt. Lock cùng customer guard với quyết định hạn mức và T2, đọc lại trạng thái/coverage/pending dưới khóa. Một customer có đúng một kết quả cấp đầu. Lượt thua race đối chiếu config hoặc approval đang thực hiện trước khi retry. Idempotency theo actor/key hiện có không tự chống hai intent của hai maker khác nhau.
- Duyệt dùng chung transaction với activate Limit, approval, proof, idempotency và `LIMIT_CHANGE_APPROVED` C2. Audit lỗi phải rollback toàn bộ bước APPLY. Cấu hình có ID, version, effective window và approval provenance thật. Chỉ dùng timestamp primary theo contract cutover hiện hành.

## Phương án cần hợp đồng mới — Cấp tự động trong transaction kích hoạt

Customer và Limit có caller điều phối nội bộ có quyền rõ ràng, giữ cùng transaction và audit C2. Limit vẫn sở hữu write và kiểm customer guard. Cần chốt action/payload C2 cho SYSTEM, lock order của activation và provenance schema. Schema §4.5.1 bắt buộc ACTIVE có người duyệt, thời điểm duyệt và người duyệt khác người tạo. Nhánh tự động cần migration forward-only hoặc mô hình provenance được owner phê duyệt. Việc dùng tài khoản hệ thống giả làm maker/checker hoặc tạo approval giả không đáp ứng yêu cầu truy vết. Hiện cũng chưa có hợp đồng write/transition Customer theo Modules §6.5.

## Preview và dữ liệu QA

1. Owner Limit lập danh sách chỉ đọc tại một mốc DB primary. Chọn fixture tổng hợp có trạng thái ACTIVE và hoàn toàn chưa có lịch sử CUSTOMER limit, rồi tách các case đang PENDING, có lịch sử dị thường, gap/overlap hoặc đang chờ cutover để đối chiếu thủ công. CUSTOMER đã có config hiệu lực được giữ lại cùng version và usage. ACCOUNT rows được kiểm riêng.
2. Với fixture tổng hợp, dùng maker/checker thật qua flow canonical đang có để tạo và duyệt 5M/20M. Sử dụng hai actor có quyền và không thay các row/config khác. Ghi GET trước, PENDING, sau APPLY và audit/proof/idempotency đã lọc. Case cố ý thiếu row vẫn trả effective null và Transfer từ chối tạo nghĩa vụ theo gate hiện có.
3. Mỗi lô production cần dry run và quyền được duyệt. Trước apply phải đọc lại key, eligibility và lịch sử dưới guard, từ chối ghi đè hoặc tạo lịch hiệu lực chồng nhau. Sau interruption kiểm trạng thái approval/config bền trước khi đi tiếp. Không xóa config đã có hiệu lực để rollback. Dừng lô, đối chiếu theo approval ID và xin quyết định sửa forward qua workflow duyệt.
4. QA rollback bằng transaction lỗi audit hoặc DB test cô lập. Acceptance production cần evidence C2 của VP-18, xác nhận quyền backfill và browser GET đúng row/version. Lượt QA này không cấp cấu hình cho dữ liệu production.

## Điều kiện còn mở

Trước khi mở production, owner Customer và Limit cần chỉ định sự kiện/caller lifecycle, authority backfill và chốt điều kiện “chỉ cấp lần đầu” dưới customer guard. Contract hiện tại bảo vệ optimistic version và idempotency trong mỗi intent. Nó vẫn cho phép tạo một thay đổi mới với key khác sau khi default đã ACTIVE. Cần VP-18 xác nhận C2 cho activation.
