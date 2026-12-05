# GAP-08 / M5 — quyết định triển khai và bàn giao

Ngày 28/11/2026, nhánh `codex/fe-be-v1-integration`, nền `b368888`; kết quả áp dụng working tree, chưa phải commit/release. Phiếu: `evidence/FE-REL-V1-M5/2026-11-28-b368888/run-04.md`.

## Quyết định và nguồn

Người phụ trách FE chốt qua chat “tôi đồng ý với đề xuất đó của bạn hãy thực hiện theo”: thực hiện GAP-08 và nối M5 theo BE/common. Sau câu hỏi ngân sách retry, ghi nhận sự đồng ý với đề xuất tối đa **3 lần retry POST thủ công trong 15 phút từ lần gửi đầu**, đo monotonic trên trang; không auto retry. Verify OTP thành công rồi tiếp tục cùng intent không tính retry lỗi. Đây là quyết định FE của người dùng; không ghi là chữ ký chuyên môn trực tiếp của BE/Security.

Nguồn nghiệp vụ: common `07. API contracts.md` §5.2–5.4, Security, OpenAPI 1.2.0 `/api/v1` (bổ sung recipient GAP-02, giữ semantics transfer v1.1.0), BE `TransferController` và `TransferCreateOutcome`. Không thay TTL tối thiểu 24h từ terminal hoặc binding actor/key/hash đã có. Không thêm endpoint lookup-by-key.

## Hành vi đã triển khai

| Tình huống | FE |
|---|---|
| Bắt đầu | Form ACTIVE/VND, Money string dương hai số lẻ, description tối đa 255; chuyển tài khoản của tôi theo accountId hoặc trong ngân hàng sau recipient resolve. Lấy hạn mức BE, BE vẫn quyết định khi gửi. |
| Xem lại / xác nhận | Giữ key và payload bất biến trong memory; Web Lock bao trùm logical attempt; ghi cờ GAP-09 trước request. Không có storage/lock thì khóa gửi. |
| 428 | Render challenge TRANSFER_STEP_UP; verify `{challengeId,method:"OTP",otp}`; đúng OTP gửi lại chính key/body. Không coi là giao dịch đã tạo. Chưa triển khai FIDO/PASSCODE. |
| OTP sai/hết hạn/khóa | Không giả remainingAttempts; hết hạn/khóa không tiếp tục verify; resend theo metadata/cooldown BE. OTP xóa khỏi input khi gửi, không persist. |
| 201 COMPLETED | Hiện reference/receipt; xóa cờ chỉ với binding attempt và terminal hợp lệ; invalidate account/limits/query. Refresh lỗi không đổi kết quả tiền. |
| 422 FAILED có reference | Hiện thất bại có căn cứ, giữ mã hỗ trợ; replay không biến thành thành công. Lỗi pre-T1 rõ ràng khác terminal receipt. |
| 409 in-progress / 429 | Tôn trọng Retry-After; chỉ retry thủ công cùng key/body và ngân sách. Conflict không cho retry. |
| Mất response/network/5xx | Unknown, giữ cờ, không key mới. Nếu biết reference cho GET thủ công; không tự poll. |
| 202 | Chỉ parser phòng vệ cho PENDING hợp schema/reference; không hiển thị thành công. Runtime BE hiện không phát 202: không sửa BE để kích hoạt async. |
| Reload/logout/rời trang | Hủy request phía FE, xóa key/body/reference/OTP trong controller, giữ cờ không dữ liệu; đối chiếu history/GET/tra soát theo GAP-09. Abort FE không chứng minh rollback BE. |
| Hết ngân sách | Chỉ đọc/đối chiếu; không xoay key để gửi lại. Không suy “không tìm thấy” thành thất bại. |

Route tích hợp: `/customer/transfers/new`, dùng `M5TransferPage`, sidebar “Chuyển tiền”. Màn mock v2/legacy giữ riêng; thiết kế UI cuối chưa được coi đã duyệt. Adapter recipient có chế độ embedded tái sử dụng; không sao chép lookup contract.

## Kiểm chứng và giới hạn

- API thật QA disposable đã đạt login DB_SESSION/session/CSRF, recipient/limits, 201 + exact replay, correlation header mới/body cũ, 409 changed-body, GET reference; 428 → OTP sai 401 → OTP đúng 200 → cùng key/body 201 + replay, logout.
- QA baseline LARGE_VALUE chỉ flag HIGH, `auto_block=false`; không suy 10 triệu tự trả FRAUD_BLOCKED. Terminal 422/ledger/concurrency được kiểm bằng PostgreSQL integration tests và phải đọc kết quả thực tế trong phiếu.
- 202 runtime không được công bố hỗ trợ chỉ vì parser/test fixture đạt.
- FE full240/240 + final delta29/29 đạt, build đạt. BE broad97/101, rerun24/26: schemaV26 đã pass; stress20executor funded10/20 lặp lại lock/statement timeout. Chưa đổi timeout runtime hoặc miễn gate, đã hỏi user chốt hướng kiểm thử khôi phục cùng intent theo BE.
- Browser chưa đạt: lần kiểm tra Chrome bị automatic review từ chối vì cửa sổ đang hiển thị LMS ngoài scope. Đã yêu cầu người dùng mở tab banking riêng. Không tạo screenshot hoặc kết quả browser giả.
- Chưa nghiệm thu M5, chưa merge main/push. M4 vẫn theo trạng thái kiểm thủ công riêng.

## Bàn giao BE và Security

Đọc riêng `docs-backend/modules/transfer/GAP-08-M5-runtime-handoff.md` và `docs-common/design/GAP-08-M5-security-review.md`. Chúng ghi đúng thay đổi BE, phạm vi bảo vệ FE và các gate còn mở; không yêu cầu đổi hợp đồng để chạy demo.
