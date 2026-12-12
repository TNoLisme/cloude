# FE-REL-V1-AI-ADVISORY / run-01 — QA runtime và browser ngày07/12/2026

## 1. Định danh và đầu vào

| Trường | Giá trị |
|---|---|
| Ngày / agent | 07/12/2026 Asia/Bangkok / Codex |
| FE/BE | HEAD6b1ada9c + dirty; không commit/stage/push |
| Nguồn | AGENTS workspace/repo; common design06/07, Modules contract, API; FE README/tracker/lifecycle; qa-backend-local; handover user |
| Phạm vi | Source/runtime, khôi phục QA theo user duyệt DB mới cùng stack/fixture thứ ba, xác minh đường login hợp lệ |
| Mức chứng minh | Class/source, source/unit/PG tests và HTTP có cookie/OTP; browser mới đến form login |

## 2. Readiness và quyết định

User ngày07/12 chọn “Duyệt DB mới cùng stack và fixture thứ ba (đề xuất)”, sau đó cho agent chạy thiết lập. Không lấy secret container, sửa hash hoặc reset volume. Đã giữ DB cũ, tạo DB mới bằng password auth của ba role; QA secret mới lưu DPAPI đã gitignore. Không thay chữ ký BA/Risk/Security hoặc FE-TEST-03.

## 3. Môi trường và thay đổi

PostgreSQL/volume `advisory-shadow-qa` giữ nguyên, BE18083/SMS18084 vào DB `advisory_scenarios_qa_20261207`. Backend image seed mở rộng đối chiếu910 class với source. Mocks tắt, scenarios bật, Node22 Vite **http://localhost:5173**, proxy18083. Origin5186 trước đó không nằm trong allowlist; dùng5173 đã được cấu hình, không sửa CORS. Không đổi code FE trong lượt này.

Seed QA thêm customer `qa-forward`/phone0900000013/account0015 qua flag, guard sáu/bảy fixture. SMS allowlist cập nhật. [Source/script/test/image/reference](../../../../docs-backend/modules/fraud/archive/BE-AI-04-runtime-verification-2026-12-07.md).

## 4. Kiểm chứng thực tế

- Backend policy/controller/assessment29 mục tiêu, guard seed/PG C5/trace10 mục tiêu ở lượt riêng, SMS2 đạt. Architecture22 mỗi lượt có overlap, không cộng như test độc nhất.
- HTTP thật bốn actor password→OTP→session; ba customer khác nhau. Một transfer fixture1M sender→receiver; receiver→forward draft trả C5/câu hỏi tương ứng. Cùng đối tác không C5, legacy schema và staff trace/CUSTOMER403 đạt. Đây là API evidence, chưa browser.
- Browser chính thức mở5186 thấy form login, tool paste báo clipboard ảo không có dữ liệu dù password đã copy Windows. Không in secret ra tool/chat để đi vòng. Sẽ dùng tab5173 để user nhập password/OTP rồi trả quyền.
- Chưa confirm/OTP transfer hoặc kiểm history qua UI. HTTP transfer fixture là durable; không phải rollback test. Không xóa volume/data cũ.

## 5. Kết luận

Task cha giữ mở. Cần user nhập secret trên UI để tiếp tục browser C1–C5; paired fixtures/provider/load/privacy và owner review chưa đủ. Không đánh dấu Hoàn thành bằng health hoặc HTTP smoke. Helper copy password/OTP trong scripts backend không echo secret; không lưu đáp án khách vào provider/audit.
