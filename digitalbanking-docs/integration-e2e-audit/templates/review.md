# Báo cáo review tích hợp và E2E

Ngày review, phạm vi, FE/BE SHA hoặc image digest, OpenAPI version/hash và môi trường QA. Link tới [ma trận yêu cầu](../TRACEABILITY.md) và các phiếu đã dùng.

## 1. Kết luận theo nhóm

| Nhóm | Đủ theo BRD/SRS và thiết kế? | Chạy được E2E? | Thiếu sót hoặc lỗi ưu tiên | Phiếu và ảnh đại diện |
|---|---|---|---|---|
| <nhóm> | <đủ/thiếu/chưa xác định, BR/FR/AC> | <đạt/chưa đạt/chưa đủ bằng chứng, mức kiểm> | <điểm cần review> | <link ảnh thật và phiếu> |

## 2. Kết quả theo yêu cầu và demo

| BR/FR/AC/NFR hoặc D1–D5 | Mức ưu tiên | Ca và phán định | Bằng chứng tại revision | Phần chưa kiểm hoặc lý do hoãn |
|---|---|---|---|---|
| <ID> | <theo nguồn> | <task / ca / trạng thái> | <ảnh hoặc API/BE report có link> | <phạm vi / owner / quyết định> |

Tách từng vế của AC khi trạng thái khác nhau. Kiểm có dòng cho từng yêu cầu trong phạm vi và mỗi demo bắt buộc. Ghi rõ ca chịu giới hạn môi trường hoặc dùng bằng chứng từ revision khác.

## 3. Việc còn mở và người phụ trách

| Việc | Loại và mức độ | Yêu cầu/ca bị ảnh hưởng | Tái lập và bằng chứng | Owner / điều kiện mở lại |
|---|---|---|---|---|
| <phát hiện> | <thiếu chức năng/lỗi/Blocked> | <ID> | <link> | <việc tiếp theo> |

## 4. Người dùng review

- Luồng cần xem trước, ảnh kết quả và đường dẫn tới report xác minh.
- Câu hỏi cần chốt kèm đoạn BRD/SRS/thiết kế mâu thuẫn hoặc đầu vào còn thiếu.
- Kết luận theo gate SRS §10.4, Test plan §8 và FE-TEST-03, kèm người/ngày/nguồn khi có review thực tế.
