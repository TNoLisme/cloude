# GAP-09 — Quyết định FE theo contract BE hiện hữu

Ngày 28/11/2026. Người dùng ủy quyền trong chat ưu tiên BE và tự chốt phần FE chưa có quyết định để xử lý GAP-09. DEC-INT-023 ghi nguồn ủy quyền này; không suy BE/BA/Security đã trực tiếp ký.

## Giữ khả năng BE đang có

GET /api/v1/transfers/{reference} cho status/receipt khi đã biết reference; GET /transactions và /transactions/{reference} cho lịch sử trong scope server. BE-INT-10 có recovery server. Không có lookup-by-key và không giả định history chứa idempotency key hoặc chứng minh tương quan duy nhất từ số tiền/thời gian/đích.

Không thay endpoint/schema, TTL/purge hoặc scheduler BE; không lưu intent/key/payload ở browser để tự replay sau reload. GAP-08 tiếp tục quyết định retry trên trang còn sống.

## Cách FE xử lý

1. Trước callback gửi mutation ở GAP-08 sau này, phải ghi bền cờ không chứa dữ liệu và kiểm lại ghi được. Cờ localStorage duy nhất db.transfer-review-required.v1 = 1; mọi giá trị khác rỗng cũng coi cần xác minh. Không chứa user, key, payload, tên, số tiền/số tài khoản, reference, token/CSRF/OTP hoặc timestamp.
2. Web Locks cùng origin serialize admission/ack; đang có flag hoặc lock busy không mở attempt mới. Flag là guard UX, không là giao dịch/idempotency server. Browser/storage/lock lỗi thì chặn admission thay vì gửi mà mất guard.
3. Trong một attempt còn memory, reference chỉ ghi từ phản hồi đã xác thực/validate của attempt đó. GET theo reference lấy kết quả; COMPLETED/FAILED đúng binding mới tự xóa flag. PENDING và lỗi GET, kể cả 403/404, luôn giữ cần xác minh.
4. Reload/đóng trang/đổi phiên làm mất memory reference/key/payload. Flag vẫn giữ, không tự hết hạn và không bị xóa khi logout; user tiếp theo chỉ thấy thông báo chung, không dữ liệu người trước. Tab khác và browser restart cùng storage vẫn thấy flag; profile/incognito/thiết bị khác không được bảo đảm bởi guard local.
5. Có reference do user biết thì GET thủ công; chưa biết thì dẫn lịch sử đã có. Không tự ghép một dòng theo amount/time thành attempt cũ. History rỗng hoặc lỗi không có nghĩa giao dịch thất bại.
6. Sau đối chiếu kết quả yêu cầu cũ bằng lịch sử/tra soát, user có thể đánh dấu “Tôi đã xác định được kết quả…” rồi chủ động kết thúc đối chiếu. Đây là khai báo manual, không là kết quả BE và không thực hiện/hủy/hoàn tiền. UI không cho kết thúc dựa trên PENDING hiện đang thấy; không tự gửi lại sau acknowledge.
7. GET chỉ một lần mỗi click, không tự retry/poll/budget mới trong GAP-09. Không lấy 24h hoặc đồng hồ browser làm kết luận giao dịch chưa xảy ra.

## Storage và bảo mật

Phân loại flag là metadata cảnh báo không chứa định danh/tài chính; ngoại lệ có giới hạn cho FE-SEC-03 dưới ủy quyền người dùng. Không mở quyền persist dữ liệu recovery nhạy cảm. Có thể bị script/client xóa hoặc sửa nên không là security boundary. Không coi clear storage, mất flag hoặc user acknowledge là bằng chứng tài chính.

API role/ownership vẫn do BE; FE GET không mở thêm scope. Cancel/clear kết quả khi đổi reference hoặc session, không render raw Problem detail. Xóa memory context khi phiên mất; không log raw reference input, key hoặc payload.

## Mức hoàn thành và phần nối sau

GAP-09 có thể chốt phương án và cung cấp guard/read UI độc lập trước GAP-08. Trước khi bật gửi tiền, GAP-08 bắt buộc dùng guard cho callback mutation và chỉ đăng ký reference/terminal từ response đúng attempt. Chưa nối POST thì chưa thể tuyên bố E2E timeout→reload→recovery, FET-07 hay toàn M5 đạt.

Evidence thực tế: [[digitalbanking-docs/docs-frontend/evidence/FE-REL-V1-M5/2026-11-28-b368888/run-03.md]].

Bàn giao BE: [[digitalbanking-docs/docs-backend/modules/transfer/GAP-09-frontend-recovery-handoff.md]]. Bản ghi metadata cho Security: [[digitalbanking-docs/docs-common/design/GAP-09-frontend-recovery-review.md]]. Không ghi owner ký duyệt hoặc release gate đã đạt.
