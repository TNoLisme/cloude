# Phiếu audit <TASK-ID> / <RUN-ID>

Mẫu theo [phiếu chạy FE](../../docs-frontend/templates/task-run-template.md), bổ sung đối chiếu nghiệp vụ và bằng chứng FE–BE. Lưu bản điền trong thư mục run của [evidence](../evidence/README.md).

## 1. Định danh và bản chạy

| Trường | Giá trị |
|---|---|
| Task / người chạy / thời gian | <ID, tên hoặc agent, ngày giờ Asia/Ho_Chi_Minh> |
| FE SHA / BE SHA hoặc image digest | <nguồn chính xác và working tree của bản chạy> |
| OpenAPI | <info.version, đường dẫn, SHA/hash> |
| QA / dữ liệu / giờ hệ thống | <stack, profile, origin, migration, seed, actor synthetic, timezone> |
| Browser / runner | <phiên bản, viewport, chế độ API thật, cách xác nhận QA BE> |
| Nguồn kỳ vọng | <BR/BP/FR/UC/AC/NFR/FET, mục BRD/SRS, thiết kế, operationId và quyền> |

## 2. Sẵn sàng và phạm vi

| Phụ thuộc/GAP | Đã quan sát hoặc còn thiếu | Ảnh hưởng ca | Owner / quyết định ngày và nguồn |
|---|---|---|---|
| <đầu vào> | <thực tế hoặc câu hỏi có căn cứ> | <ca có thể chạy hoặc Blocked> | <owner hoặc xác nhận thực> |

## 3. Đối chiếu đủ chức năng

| BR/FR/AC và mức ưu tiên | Kỳ vọng theo BRD/SRS và thiết kế | FE quan sát được | API/BE quan sát được | Chỗ thiếu hoặc lệch |
|---|---|---|---|---|
| <ID và Must/Should> | <nguồn, entry, quyền, kết quả> | <runtime, preview, thiếu UI hoặc nội bộ> | <operation, runtime hoặc thiếu> | <bằng chứng/câu hỏi> |

## 4. Ca kiểm và kết quả

| Ca | Dữ liệu, bước hoặc lệnh | Kỳ vọng | Thực tế và hậu điều kiện | Pass/Fail/Blocked/Chưa chạy/Hoãn | Bằng chứng |
|---|---|---|---|---|---|
| <ID task + A/B/C hoặc test ID> | <bước tái lập, tool/script và exit code> | <UI/API/BE> | <status, correlation và quan sát thật> | <kết quả và mức chứng minh> | <link ảnh thật, API, report/log, timestamp> |

Ghi lại sai lệch hoặc ảnh không chụp được cùng nguyên nhân. Với ca BE nội bộ, ghi lý do browser không áp dụng và dẫn bằng chứng BE tương ứng.

## 5. Phát hiện và bàn giao

| Phát hiện | Mức độ | Yêu cầu ảnh hưởng | Bước tái lập hoặc câu hỏi | Owner / điều kiện chạy lại |
|---|---|---|---|---|
| <thiếu chức năng/lỗi/Blocker> | <theo Test plan §9> | <BR/FR/AC> | <ca và artifact> | <hành động và owner> |

- Kết luận về độ đầy đủ và mức E2E của phạm vi task.
- Phần chưa chạy hoặc bị chặn, giới hạn evidence và việc còn mở.
- Link ảnh và report quan trọng để review nhanh.
- Quyết định hoặc review thực tế đã nhận. Nếu chưa có, ghi chờ review.
