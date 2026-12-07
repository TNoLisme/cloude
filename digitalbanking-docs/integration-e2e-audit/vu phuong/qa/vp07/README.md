# VP-07 · Step-up và mất phản hồi sau commit

Runner dùng Chrome và **BE thật**, không có response giả hoặc MSW. Dùng bộ dựng QA [VP-03](../vp03/README.md), JAR từ revision hiện tại, **private state và DB mới**. Không chạy lại vào DB đã gửi tiền: tổng ngày có thể kích hoạt thêm OTP ngoài vector của lượt này. Cổng 18190/18191/15534/5189 phải thuộc stack riêng được giao. Đợi `stack.py up` exit 0 trước khi chạy browser; runner kiểm backend healthy và hash JAR.

Từ root worktree, sau khi dựng stack và chạy Vite API mode theo VP-03:

```sh
VP03_PLAYWRIGHT_MODULE=/absolute/path/to/playwright/index.mjs \
  node 'digitalbanking-docs/integration-e2e-audit/vu phuong/qa/vp07/browser.mjs' \
  "$VP07_STATE" "$VP07_EVIDENCE/browser-01"
```

Playwright ghim **1.62.1**, Chrome channel `chrome`, headless, viewport 1440×900, timezone Asia/Ho_Chi_Minh. Tạo output mới cho mỗi lượt; runner từ chối ghi đè. Exit 0 khi mọi assertion đạt, 1 khi assertion/runner lỗi. `result.json` giữ lỗi và các ca đã chạy; không coi một timeout của runner là Pass hoặc tự kết luận lỗi sản phẩm.

Các ca:

- Double click 10M → 428; chụp DB trước T1; OTP sai 401 rồi OTP đúng; continuation cùng key/body.
- Gửi 2.000,01 VND; `route.fetch()` gửi request thật tới BE, đợi 201 và chụp DB sau commit, rồi `route.abort()` bỏ response. UI Unknown, retry thủ công nhận exact replay 201; DB chỉ có một hiệu ứng tiền.
- Gửi 1.000,01 VND và bỏ response sau commit; reload/tab mới không tự gửi. Thử tạo intent mới từ tab mới bị guard chặn. Tra GET 404 không thành FAILED; GET terminal thủ công sau reload không tự gỡ cờ vì mất binding. Logout và đăng nhập actor khác vẫn giữ cảnh báo.
- Mỗi giao dịch đối soát balance/ledger/movement/idempotency/reservation/usage/audit/outbox bằng [SQL chỉ đọc VP-03](../vp03/snapshot.sql). Nối correlation/request ID của mọi response quan sát được với log BE.

Tổng tiền synthetic của một lượt đạt: **10.003.000,02 VND**, ba transfer. Fixture `LocalQaSeed` cấp 50M số dư, CUSTOMER 20M/lệnh/50M/ngày; không thay policy default production hoặc giả bằng chứng maker–checker. Các ca boundary tổng ngày, proof binding/expiry, 10 request đồng thời, replay 422, TTL/purge và retry clock được kiểm riêng bằng PostgreSQL/FE tests của VP-07.

Key/body/OTP chỉ ở memory; evidence chỉ lưu hash để đối chiếu, reference, metadata request và snapshot đã lọc. Không xuất HAR, cookie, CSRF token hoặc mailbox response. Ảnh che input password/OTP/account number. Dừng Vite và `stack.py down "$VP07_STATE"` sau khi lưu bằng chứng; giữ volume để điều tra, không reset stack dùng chung.
