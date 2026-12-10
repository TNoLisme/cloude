# Điều tra timeout Admin

Timeout lịch sử xảy ra khi xin proof cho checker thứ hai, trước barrier race. Có bằng chứng sleep/wake trùng khoảng trống HTTP29,598 giây; gián đoạn host là yếu tố môi trường có căn cứ. Chưa có trace client lịch sử để khẳng định tuyệt đối nhân quả cho từng request hoặc kết luận transport churn là nguyên nhân.

## Vị trí lỗi đã xác minh

Dựng lại file Admin từ HEAD `bdee2c9` và patch fixture đã lưu; SHA256 khớp input của lượt lỗi `88539fda7e188317079c2623d80f80b82c812d3daf8f528b330f919e788c3367`. Stack trace line188 trỏ `String secondProof = proof(path, otherToken, APPROVE, key());`. Vì vậy chữ **firstProof** trong bàn giao trước chưa chính xác. Failure artifact cũ giữ nguyên; [kết quả đối chiếu source](admin-stack-source.json).

Không phải timeout ở barrier hoặc lúc hai checker cùng approve; chưa có bằng chứng lỗi atomicity/maker–checker từ failure này. Request deadline vẫn20s.

## Timeline đối chiếu, Asia/Ho_Chi_Minh

| Mốc | Quan sát |
|---|---|
|19:32:20 |Power log: Idle Sleep |
|19:32:22 |Power log: Wake |
|19:32:22,383 |HTTP step-up verify hoàn tất200 |
|19:32:51 |Power log: DarkWake |
|19:32:51,981 |HTTP approve-challenge hoàn tất428; server latency1398ms |
|19:33:35–36;19:35:24 |Có thêm Maintenance Sleep/Wake trong lượt chạy |

Khoảng cách giữa hai HTTP completion là29,598s, vượt deadline client20s, trong khi latency server1398ms. Tổng lượt có wall378,638646s so với elapsed monotonic243,93s, chênh134,709s. Power log và HTTP timestamps hỗ trợ suy luận suspension ảnh hưởng tiến trình/clock/deadline; không có client start/correlation trước timeout để chứng minh chính xác từng khoảng chờ. [Timeline machine-readable](admin-timeline.json), [power events allowlist](admin-power-events.json), [HTTP lịch sử](../2026-12-03-190647-bdee2c9/final-fixture-gate/admin-http-log.json).

## Xử lý và kết quả đã quan sát

- Dùng chung HttpClient không cookie jar, connect deadline5s và request deadline20s; giảm tạo/đóng selector, executor và connection pool cho từng API call. Đây là hardening transport, không phải kết luận root cause đã được thực nghiệm A/B.
- Diagnostic chỉ chứa UUID correlation, route cố định, request count/timeout count và timing; không ghi token, OTP, body hoặc địa chỉ nhận.
- Runner macOS giữ máy thức bằng `caffeinate -i` trong phạm vi tiến trình. Guard gắn thêm theo PID cho phần cuối full gate đầu; các lượt sau dùng wrapper từ đầu. Cấu hình sleep lâu dài không đổi.
- Năm DB/JVM mới: mỗi vòng2 ca race roles/limits +22 ArchUnit đều Pass,90 HTTP requests/0 timeout, max897ms, clock-gap tối đa1ms. [Từng vòng](admin-repeats.json).
- Full gate đầu sau sửa: Admin30/30,220 HTTP requests/0 timeout, max371ms, clock-gap1ms; toàn gate còn một lỗi fixture Notification được giữ Fail. [Summary](backend-check/summary.json). Kết quả full gate cuối xem [phiếu chung](run.md).

Nếu tái diễn, dùng diagnostic correlation mới để đối chiếu HTTP/SMS/DB và power events trước khi quy lỗi business hoặc đổi deadline. Không lấy rerun Pass thay bằng chứng nguyên nhân lịch sử.
