# Chuyển tiền nội bộ, chống trùng và khôi phục

Nguồn [BRD](<../../docs-common/02. BRD.md>) BP-002/003, BRL-009–017, [SRS](<../../docs-common/03. SRS.md>) UC-005–008/014/015, FR-012–026, AC-006–014/033/034, [API contracts](<../../docs-common/07. API contracts.md>) §5–6, §8.3, [nhất quán và đồng thời](<../../docs-common/design/02. consistency-concurrency.md>), [FE-03](../../docs-frontend/features/FE-03-transfers.md), [màn chuyển tiền](../../docs-frontend/design/screens/CUST-TRANSFER.md) và [màn kết quả](../../docs-frontend/design/screens/CUST-RESULT.md). Kiểm các quyết định `DEC-INT-022/023/024` và [bàn giao M5](../../docs-frontend/management/19-m5-open-items-m6-handoff.md) cho GAP-02/08/09 và bằng chứng còn thiếu.

Mỗi lượt chạy ghi dùng DB QA riêng. Chuẩn bị source/đích đang hoạt động thuộc cùng chủ và khác chủ, số dư/hạn mức biết trước, reference và số dư ban đầu. Dùng fixture tạo sẵn cho ca biên. M5 đang tạm hoãn nghiệm thu trong tracker. Khi task audit được giao chạy, kiểm đúng phạm vi và ghi phán định từng ca theo evidence.

## E2E-TRF-01

**Xác minh người nhận trước khi gửi.** Operation `resolveTransferRecipient`. Dùng số tài khoản QA hợp lệ, không tồn tại và inactive theo fixture.

| Ca | Các bước và kết quả kỳ vọng | Bằng chứng |
|---|---|---|
| A | Mở form, chọn nguồn, nhập chính xác tài khoản đích và xác minh. Review hiện tên theo ngoại lệ GAP-02 và số đã che. Side effect tài chính bằng 0, response có `no-store`. | Ảnh form và review đã lọc, status/header, kiểm transfer/ledger trước và sau |
| B | Sửa số nhận trước hoặc sau khi lookup trả về. Màn xóa kết quả cũ và bỏ response đến muộn. Thử không tìm thấy và tài khoản không đủ điều kiện, UI hiện thông báo chung theo contract. | Ảnh trạng thái sau sửa và thông báo lỗi, bằng chứng request/response về sai thứ tự |
| C | Dùng ca QA đã có cho role/CSRF, quota, `429` và `Retry-After`. Khi kiểm quota chia sẻ, dùng cấu hình nhiều instance được giao. | Ảnh UI giới hạn, kết quả QA theo actor/instance, không lưu PII |

## E2E-TRF-02

**Chuyển tiền và tra kết quả.** Operation `createTransfer`, `getTransfer`, `listTransactions`, `getTransaction`, `getLimits`. Dùng policy QA có ít nhất một ca chuyển thông thường trong hạn mức.

| Ca | Các bước và kết quả kỳ vọng | Bằng chứng |
|---|---|---|
| A | Chuyển giữa hai tài khoản cùng chủ. Thực hiện nhập → review → gửi → kết quả → lịch sử. Reference, thời gian, tiền, trạng thái và dữ liệu che khớp thực tế. Đối chiếu số dư, đúng hai bút toán cân bằng, usage và audit. | Ảnh review, kết quả và lịch sử, status/correlation và đối soát BE |
| B | Chuyển nội bộ khác chủ, kiểm kết quả bên gửi, đọc lại từ phiên người nhận và cập nhật số dư. Kiểm mô tả nếu trong phạm vi Should đang áp dụng, gồm giới hạn độ dài và hiển thị an toàn. | Ảnh hai góc nhìn, reference đã lọc, đối soát số dư, history/audit |
| C | Thử số tiền sai, trùng source/destination, đích hoặc nguồn inactive, source không thuộc actor, thiếu tiền và vượt hạn mức giao dịch/ngày. FE báo đúng ngữ cảnh, BE từ chối theo hợp đồng. Đối chiếu tác dụng phụ trước và sau T1 theo AC-006/009. | Ảnh lỗi nhập và lỗi server đại diện, bảng ca/Problem code, số dư và ledger |

## E2E-TRF-03

**Xác thực tăng cường.** Operation `createTransfer`, `verifyStepUp`. Dùng actor, mailbox và fixture policy QA cho phép chuyển sau challenge mà vẫn nằm trong hạn mức. Ghi cấu hình được giao và ngưỡng thực tế dùng cho ca.

| Ca | Các bước và kết quả kỳ vọng | Bằng chứng |
|---|---|---|
| A | Từ review bấm gửi với ca yêu cầu step-up. BE trả `428 STEP_UP_REQUIRED` và UI hiển thị challenge. Xác nhận riêng lần trả 428 chưa tạo transfer/idempotency/ledger theo AC-033. | Ảnh thử thách không chứa OTP, status/correlation và evidence không side effect |
| B | OTP đúng, tiếp tục với cùng intent/key/body theo binding, nhận đúng một kết quả và một hiệu ứng tài chính. Đối chiếu UI, usage, ledger và audit với reference. | Ảnh kết quả, bằng chứng so sánh key/body tại chỗ và đối soát BE |
| C | Kiểm OTP sai/hết hạn, hủy, payload đổi, challenge không khớp hoặc đã dùng bằng các ca browser/API có sẵn. Kỳ vọng theo bảng lỗi hợp đồng và không phát sinh chuyển tiền trái phép. | Ảnh lỗi/hủy ở ca browser, API/test report và hậu điều kiện |

## E2E-TRF-04

**Gửi lặp, mất phản hồi và đối chiếu.** Dùng các ca QA đã có để trì hoãn/mất response vào đúng mốc. Ghi request đã tới BE hay chưa, trạng thái thực trước và sau khi trình duyệt mất kết quả.

| Ca | Các bước và kết quả kỳ vọng | Bằng chứng |
|---|---|---|
| A | Bấm gửi liên tiếp từ browser. Kiểm một intent. Dùng vector BE cho cùng key/payload, khác payload, đang xử lý và replay terminal. Đối chiếu `Idempotent-Replayed`, `Retry-After` và status/body theo contract, bao gồm 201/422 gốc khi áp dụng. | Ảnh đang gửi và kết quả, nhật ký đã lọc cho số request, số transfer và ledger |
| B | Gây mất response sau gửi theo cơ chế QA, thử lại thủ công trong phiên nếu phù hợp GAP-08. Ghi giới hạn retry đã chốt, cùng key/body và hành vi khi gặp in-progress hoặc conflict. | Ảnh trạng thái chưa rõ kết quả và kết quả lần kiểm lại, evidence BE một hiệu ứng |
| C | Reload, logout/đổi phiên và mở tab mới khi chưa rõ kết quả. Vào màn tra cứu, thử reference tin cậy và trường hợp chỉ có lịch sử. UI giữ cảnh báo theo GAP-09, đối chiếu qua GET/history, giữ trạng thái chưa rõ khi thiếu chứng cứ, không tự gửi lệnh mới. | Ảnh trước/sau reload, màn tra cứu, network tóm tắt và kiểm lưu trữ đã lọc |

`202` là nhánh phòng vệ FE theo DEC-INT-024 của baseline này. Ghi quan sát và so với hợp đồng/revision khi chạy. Một ca replay hoặc recovery đạt cần hậu điều kiện theo reference chứ không chỉ một ảnh kết quả.

## E2E-TRF-05

**D1–D3, nhất quán và phục hồi PostgreSQL.** Dùng [Test plan chung](<../../docs-common/09. Test plan.md>) §5, §7.2–7.4, [test BE tích hợp](<../../docs-backend/workofteam/integration modules/BE-INT-06.md>) và [phiếu M5 run-06](../../docs-frontend/evidence/FE-REL-V1-M5/2026-11-29-b368888/run-06.md). Chạy bộ kiểm thử hiện có trên DB QA riêng đúng revision. Cây kiểm thử của từng ca quyết định đầu vào, mốc lỗi và kỳ vọng.

| Ca | Các bước và kết quả kỳ vọng | Bằng chứng |
|---|---|---|
| A | D1: chạy concurrency, gồm hai ca stress T2 `INT06-03` còn fail ở lần trước. Giữ kỳ vọng số lệnh terminal, số dư, ledger, usage và kết quả dưới lock theo vector đã chốt. | Lệnh, kết quả từng tham số, JUnit/log và đối soát trước/sau |
| B | D2: chạy các vector duplicate, conflict, actor, replay/in-progress và TTL/purge. Một intent tạo tối đa một hiệu ứng tiền, terminal và phạm vi actor đúng contract. | Report idempotency đã lọc và đối soát DB |
| C | D3 kiểm credit failure sau debit, audit-write failure, timeout trước/sau claim, restart PENDING, xử lý claim/fence theo thiết kế và nhánh cần vận hành. Xác nhận rollback, không báo COMPLETED khi audit chưa bền vững, recovery giữ nguyên intent. | Report fault/restart, số dư, ledger, usage, audit, outbox/terminal và ảnh trạng thái nếu có browser journey |

Ghi đủ bất biến theo §5.1. Dùng test report BE cho ca nội bộ và liên kết với E2E-TRF-04 khi kết quả được kiểm trên UI.
