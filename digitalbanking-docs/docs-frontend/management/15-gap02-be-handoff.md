# GAP-02 — Bàn giao thay đổi BE

Ngày 28/11/2026, người phụ trách FE chốt trong chat API kiểm tra người nhận; sau đó chọn tên đầy đủ và quota PostgreSQL chia sẻ 10 lượt/phút/user, 30 lượt/phút/IP, 429 + Retry-After, 503 khi quota lỗi; nghiệp vụ không xác minh được trả 422 RECIPIENT_UNAVAILABLE. Nguồn quyết định là chat FE, chưa ghi nhận owner BE trực tiếp ký duyệt.

## Contract triển khai

Bổ sung không phá client cũ: /api/v1 giữ nguyên, OpenAPI từ 1.1.0 lên 1.2.0 (minor additive), operationId resolveTransferRecipient, POST /transfer-recipients/resolve. Body duy nhất {accountNumber: string}, pattern ^[0-9]{6,20}$, giữ số 0 đầu, không nhận field ngoài schema. Response 200 chỉ gồm recipientName (tên đầy đủ), accountNumberMasked, accountNumberLast4, correlationId. Không trả accountId/customerId, balance, trạng thái hoặc contact.

Session CUSTOMER có TRANSFER_CREATE; actor/customer binding và trạng thái actor kiểm lại server-side. Cookie POST cần CSRF, bearer-only theo chính sách chung. Không cần Idempotency-Key hoặc step-up vì lookup không có side effect tiền. Success và lỗi đều no-store. Không endpoint tìm gần đúng/danh sách.

Không tồn tại hoặc tài khoản đích không ACTIVE trả chung 422 RECIPIENT_UNAVAILABLE / “Không thể xác minh tài khoản nhận.” Không trả tên khi lookup chưa đủ điều kiện. Lỗi DB/crypto không đổi thành 422: fail closed 503/500 qua Problem chung. Request sai định dạng 400; phiên 401; quyền/CSRF 403; request quá lớn 413; content type 415; quota 429 + Retry-After.

## Tích hợp module và quota

AccountQuery.resolveDestination giữ nguyên blind index. Recipient application chỉ gọi account.api và customer.api; không đọc bảng/entity module khác. Bổ sung Customer-owned RecipientNameQuery chỉ decrypt fullName cho use case đã qua permission; không mở rộng CustomerQuery tối thiểu hoặc staff profile.

Quota nằm trong PostgreSQL, cửa sổ cố định 60 giây theo đồng hồ DB; 10/user và 30/IP, cấu hình dương. Hai key có namespace và HMAC, không giữ user/IP thô. Atomic upsert quota dùng transaction riêng, không rollback lượt gọi khi resolve thất bại. IP lấy remoteAddr; không tin header client tự gửi. Proxy topology phải được cấu hình trusted upstream trước rollout. Quota hết hạn được dọn, không mở quyền sửa account/customer/ledger. Metrics chỉ nhãn bounded outcome, không PII. Giới hạn chung hiện có vẫn áp dụng.

POST /transfers không đổi payload/binding/idempotency; vẫn tự resolve và kiểm lại đích ở thời điểm thực hiện. Lookup là snapshot để người dùng nhận diện, không phải quyền hoặc reservation. API thành công tiết lộ sự tồn tại và tên tài khoản hợp lệ có chủ đích; quota hạn chế, không loại bỏ hoàn toàn rủi ro dò tài khoản.

## FE và kiểm thử

Lát GAP-02 chỉ nhập số nhận → xác minh → xem tên và số che → bước xem lại. Sửa số tài khoản xóa xác minh ngay; response cũ bị bỏ; tên chỉ memory, không query cache/storage/URL/log. Nút gửi tiền giữ khóa GAP-08/09. Không thay mock v2 thành API v1 ngầm.

Phải kiểm 200 exact fields, leading zero, tên đầy đủ theo ngoại lệ, 400/401/403/422/429/503, CSRF, staff deny, quota đồng thời/đa instance, DB permission, no-store, không ghi transfer/ledger/challenge/idempotency/reservation; FE stale-response và đổi phiên. Kết quả thực tế tại phiếu run-02, không coi danh sách này là test đã đạt.
