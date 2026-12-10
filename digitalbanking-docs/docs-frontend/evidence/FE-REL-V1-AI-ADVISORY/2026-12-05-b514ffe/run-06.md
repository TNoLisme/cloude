# Phiếu chạy task FE-REL-V1-AI-ADVISORY / run-06

## 1. Định danh và đầu vào

| Trường | Giá trị |
|---|---|
| Ngày / người thực hiện | 05/12/2026, Asia/Bangkok · Codex |
| Task cha / con | [FE-REL-V1-AI-ADVISORY](../../../management/03-work-tracker.md), BE-AI-01 |
| FE / BE SHA và working tree | Nền `b514ffe`. Cả hai dùng working tree dirty, gồm các thay đổi đã có trước lượt này. |
| Môi trường | Vite API mode `5184`, Spring `28180`, PostgreSQL QA `25542`, mailbox QA `28181`. |
| Contract | OpenAPI v1.3.0, SHA-256 `53b8e8e55e8e27fc646a33ede2205cc6b57ec698053ff8e4961a02706950a7b8`. |
| Mức chứng minh | Source, test backend, FE DOM với API thật, catalog công khai SystemOne. |
| Nguồn đã đọc | AGENTS, FE README, tracker, roadmap, lifecycle, FE-03, CUST-TRANSFER, FE-TEST-03, BRD `CON-010`, Modules contract, OpenAPI, BE-AI-01, [System One API](https://docs.system-one.dev/en/docs/api). |

## 2. Kiểm tra sẵn sàng

| Phụ thuộc | Căn cứ và ảnh hưởng | Quyết định người dùng | Tiếp tục |
|---|---|---|---|
| Nguồn phân loại | Run-05 thêm Qwen/Ollama cục bộ. | Chat ngày 05/12/2026: “t đâu cần llm dâu vì llm là bước nhẽ ra dùng systemone mà”. | Gỡ đường gọi cục bộ. Rule tiếp tục cấp cảnh báo QA. |
| ML dùng ngay | SynSEPA có 0 ca dương trong train và validation, 299 ca trong holdout. Đánh giá đã dừng trước fit. Không tìm thấy trọng số hoặc artifact được xác minh cho ca giả danh ngân hàng trong repo/cache nghiên cứu. | Cùng chat: “t kh muốn train lại” và “nếu k có thì dùng system one và rule thôi”. | Tạm gác ML. |
| SystemOne | Có client giới hạn hai fixture tổng hợp và catalog công khai có model hỗ trợ `noul`. Cấu hình QA hiện hành thiếu key và model. | Cùng chat chọn SystemOne làm hướng phân loại AI. Chưa có xác nhận của Security/Privacy cho dữ liệu suy ra từ giao dịch runtime hoặc quyết định ngưỡng kết hợp. | Kiểm chứng adapter riêng. Phần nối runtime còn mở theo Modules contract và `CON-010`. |

## 3. Thay đổi và kịch bản

- Gỡ bean, cấu hình và lời gọi Ollama khỏi BE. Kiểm chứng adapter SystemOne dùng Bearer, chỉ nhận scenario tổng hợp và có test hosted opt-in. Phần advisory công khai giữ contract hiện hành.
- Kiểm tra QA chỉ đọc cho thấy tài khoản nguồn `0011` có năm khoản hoàn tất đến `0012` và hai khoản đến `0013`. Seed thêm đích `0014` ở QA advisory, hỗ trợ cả DB đã seed. Giữ nguyên lịch sử cũ. Nhập `350000.00` đến `000000000014` để xem cảnh báo, rồi sửa còn `150000.00` để kiểm tra cảnh báo biến mất.
- Lần chạy FE đầu tiên gặp lỗi bootstrap sau khi Gradle ghi lại JAR mà JVM QA đang dùng. Chuyển QA sang bản sao JAR theo hash trước khi chạy lại. Lần kế tiếp nhận diện đúng việc đích `0013` đã có trong lịch sử, sau đó cập nhật demo sang `0014`.

## 4. Đối chiếu hoàn thành

| Đầu ra | Expected | Actual | Kết quả | Evidence |
|---|---|---|---|---|
| BE advisory, quyền, quota, rule, adapter SystemOne | Hành vi advisory hiện hành đạt, test hosted chỉ chạy khi opt-in. | 63 đạt, 1 hosted skip. | Pass | `./gradlew.bat test --tests '*TransferRiskAssessment*' --tests '*PreTransferAdvisoryServiceTest' --tests '*PreTransferRuleScorerTest' --tests '*AdvisoryScoreCombinerTest' --tests '*AdvisoryRateLimitTest' --tests '*SystemOneSynthetic*' --console=plain` |
| SystemOne hosted | Kiểm chứng API tính điểm cho hai fixture cố định. | `GET /v1/models` đọc được catalog. POST hosted chưa chạy vì thiếu `SYSTEM_ONE_API_KEY` và `SYSTEM_ONE_MODEL`. | Blocked | `SystemOneSyntheticClientTest.hostedSystemOneScoresFixedSyntheticScenarios` |

## 5. Tài liệu và review

Đã đồng bộ DEC-AI-01, Modules contract, BE-AI-01, FE-03, CUST-TRANSFER, hướng dẫn local QA và tracker. Yêu cầu chat xác định hướng kỹ thuật. Review UI, browser critical flow, đo tải, nghiệm thu tích hợp và merge còn mở.

## 6. Kết quả lần chạy

QA đang dùng rule. SystemOne cần key/model QA để thử hai fixture cố định. Tích hợp runtime cần phạm vi dữ liệu ra ngoài và chính sách sử dụng điểm được chốt. Hướng đã chọn không cần huấn luyện lại ML.
