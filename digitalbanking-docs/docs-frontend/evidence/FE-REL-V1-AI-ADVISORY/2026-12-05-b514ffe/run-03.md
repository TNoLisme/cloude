# Phiếu chạy task FE-REL-V1-AI-ADVISORY / run-03

## 1. Định danh và đầu vào

| Trường | Giá trị |
|---|---|
| Ngày / người thực hiện | 05/12/2026, Asia/Bangkok · Codex |
| Task cha / con | [FE-REL-V1-AI-ADVISORY](../../../management/03-work-tracker.md), BE-AI-01 |
| FE SHA / working tree | `b514ffe27260cd22c2d38a595f8757aa57795d44`, `yuiyL`, working tree dirty từ trước, không staged |
| BE SHA / môi trường | Cùng nền. Đây là lượt lập kế hoạch, không thay đổi môi trường QA. |
| Contract | OpenAPI v1.3.0 `assessTransferRisk` và `createTransfer` |
| Mức chứng minh | Đọc source và tài liệu, ghi phê duyệt ca; test/runtime kế thừa bằng chứng run-02 |
| Nguồn đã đọc | AGENTS.md, FE README/tracker/lifecycle/roadmap, FE-03, CUST-TRANSFER, FE-API/AUTH và FE-TEST-03, tài liệu BE-AI-01 và run-02, SRS NFR-001/004 và CON-010, kiến trúc và module contract, OpenAPI v1, M5/ApiClient/JdbcTransactionHistory |
| Phạm vi được phép | User duyệt ca giả danh ngân hàng, muốn demo cảnh báo web, xử lý “song song ngầm” và yêu cầu kế hoạch chi tiết BE/FE. [Nội dung quyết định](../../../../../DECISIONS.md#phê-duyệt-ca-thực-hiện-demo-ngày-05122026) |

## 2. Kiểm tra sẵn sàng

| Phụ thuộc / GAP | Căn cứ và ảnh hưởng | Quyết định / trạng thái | Có được tiếp tục? |
|---|---|---|---|
| Ca và cách cảnh báo | Ca người gửi bị giả danh ngân hàng, lời nhắc trước xác nhận | User duyệt ca; yêu cầu chạy nền và hạn chế độ trễ ngày 05/12. Copy UX và budget đề xuất cần review | Có thể chuẩn bị mock/rule demo theo kế hoạch |
| Nguồn và nhãn APP | SynSEPA thiếu lớp dương train/validation. Repo chưa có nhãn APP được duyệt hoặc quyết định mở rộng `CON-010` | Đề xuất xác minh thêm nguồn synthetic, giữ điều kiện phê duyệt | Chưa đủ điều kiện nối ML |
| QA browser và tải chung | Run-02 tới login, chưa thấy advisory thật với phiên CUSTOMER, chưa có tải transfer + advisory | Kế hoạch nêu seed synthetic, bước kiểm browser và so baseline tải | Chưa đạt FE-TEST-03 |

## 3. Thay đổi và kịch bản

Đã ghi quyết định ngày 05/12, đồng bộ tracker, FE-03 và CUST-TRANSFER. [Kế hoạch BE/FE](../../../../docs-backend/modules/fraud/archive/BE-AI-01-advisory-implementation-status.md#8-kế-hoạch-be-fe-cho-ca-giả-danh-ngân-hàng) có luồng request, copy cảnh báo, ngân sách độ trễ đề xuất, seed tổng hợp và các mốc tích hợp.

## 4. Đối chiếu hoàn thành

| Hạng mục | Expected | Actual | Mức |
|---|---|---|---|
| Phê duyệt ca | Ghi đúng nguồn chat | Có tại DEC-AI-01 | Đã ghi nhận |
| Kế hoạch BE/FE | Chỉ ra mô-đun, thứ tự, dữ liệu, timeout, AC và test cần làm | Có kế hoạch và tiêu chí riêng cho demo rule và demo ML | Đã lập kế hoạch |
| Kiểm chứng kỹ thuật | Có bằng chứng tương ứng với thay đổi | `git diff --check` cho thay đổi docs. Không chạy lại test ứng dụng trong lượt lập kế hoạch; kết quả cũ ở [run-02](run-02.md) | Kiểm tra docs |

## 5. Tài liệu và review

Feature, design và tracker đã dẫn về kế hoạch. UI/mock, integration/API/browser, ngân sách mục tiêu, release ML và mốc merge đang chờ theo phạm vi riêng.

## 6. Kết quả lần chạy

Có thể bắt đầu mock FE và chứng minh rule demo trên QA trong lúc khảo sát nhãn ML. Lượt này ghi nhận quyết định và lên kế hoạch. Không sửa source chạy, contract, index, QA seed, tiến trình, git index hoặc commit.
