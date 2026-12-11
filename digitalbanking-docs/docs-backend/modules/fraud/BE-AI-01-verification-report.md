# BE-AI-01 — Báo cáo Kiểm chứng Nghiên cứu Khả thi AI/ML Hỗ trợ Fraud

> **Hồ sơ lịch sử — không dùng làm trạng thái main hiện hành.** Giữ quyết định, kế hoạch, blocker và kết quả theo ngày/commit của lần gốc; các phần đã được code mới thay thế không còn là yêu cầu/chờ triển khai hiện tại. Từ12/12/2026 đọc [bản hiện hành](README.md) và [danh mục đối chiếu](../../../reconciliation/document-register.md).

> **Bản hiện hành 05/12/2026:** [Common design/06](../../../docs-common/design/06.%20transfer-advisory.md), [triển khai/review BE-AI-03](BE-AI-03-implementation-and-review.md) và [verification BE-AI-03](BE-AI-03-verification-report.md) là nguồn mô tả runtime Rule + SystemOne, purpose/velocity và trace V31. Các mục bên dưới giữ lịch sử nghiên cứu/lần chạy trước. Nhận định “SystemOne chưa nối”, “chỉ fixture”, “ML runtime” hoặc đề xuất ba mức/payload cũ không phải trạng thái hiện hành; không dùng bảng score cũ để tuyên bố hiệu quả. User đã cho dùng dữ liệu user trong chat, review Security/Privacy phát hành vẫn mở.

> **Dự án:** Digital Banking MVP · **Owner:** Thịnh
> **Mã tài liệu:** `BE-MOD-FRAUD-02-REPORT`
> **Phiên bản:** 1.1
> **Ngày cập nhật:** 04/12/2026
> **Trạng thái:** Khung nghiên cứu vẫn `Planned`; advisory rule-only đã có bản cài đặt mặc định tắt (xem §3)
> **Đặc tả công việc:** [BE-AI-01-fraud-feasibility.md](BE-AI-01-fraud-feasibility.md)

---

## 1. Ma trận Đánh giá Dự kiến (`Evaluation Matrix`)

| Hạng mục | Phương pháp thực hiện | Kết quả mong đợi | Trạng thái |
|---|---|---|---|
| Kiểm kê dữ liệu giả lập (`Synthetic Data Inventory`) | Rà soát các trường đặc trưng từ `FraudTransferSnapshot` | Chỉ sử dụng các trường số học/thời gian đã ẩn danh, không chứa PII thật | **Planned** |
| So sánh với Baseline Quy tắc (`Rule Baseline Comparison`) | Chạy đối chiếu offline với `FraudRuleEvaluator` (`BE-FRD-01`) | Báo cáo đầy đủ `Precision`, `Recall`, `FPR` và độ trễ `p50`/`p95` trên cùng tập fixture | **Planned** |
| Kiểm thử chịu lỗi & Fallback | Giả lập timeout, đầu ra rỗng hoặc sai định dạng | Luôn quay về kết quả của bộ quy tắc tất định mà không làm gián đoạn luồng xử lý | **Planned** |
| Khả năng tái lập (`Reproducibility`) | Chạy lại với cùng `seed`, phiên bản cấu hình và mã băm tập dữ liệu | Cho ra kết quả và chỉ số thống kê giống hệt nhau | **Planned** |

---

## 2. Kết luận Hiện hành

Trong phạm vi phát hành **Digital Banking MVP**, hệ thống sử dụng 100% **In-Process Deterministic Rule Engine (`BE-FRD-01`)** theo đúng quyết định kiến trúc `AD-11` (`06. System architecture.md` §3.2) và `DEC-TRF-009`. Nghiên cứu `BE-AI-01` được giữ làm tài liệu định hướng cho giai đoạn mở rộng sau MVP.

---

## 3. Trạng thái kiểm chứng bản cài đặt advisory (04/12/2026)

Chi tiết đầy đủ và giới hạn tại [[BE-AI-01-advisory-implementation-status.md]].

| Hạng mục | Bằng chứng thực tế | Trạng thái |
|---|---|---|
| Endpoint advisory tách riêng, mặc định tắt | `TransferRiskAssessmentHttpTest` (MockMvc), `TransferAdvisoryConfigurationTest` (bean chỉ đăng ký khi bật cờ) | **Pass ở mức thành phần** |
| Authorization và ownership | MockMvc: ẩn danh 401, thiếu quyền 403, từ chối ownership trước khi đọc history | **Pass ở mức MockMvc** |
| Rule thiếu lịch sử / người nhận mới / số tiền bất thường | Unit test ngưỡng và boundary | **Pass (unit)** |
| Tổng hợp lịch sử trên PostgreSQL | `JdbcTransactionHistoryPostgreSqlIntegrationTest`: adapter SQL trên PostgreSQL 16 Testcontainer, dữ liệu synthetic | **Pass ở mức adapter** |
| ML runtime / SystemOne | Không nối; SystemOne chỉ nhận fixture synthetic | **Chưa triển khai** |
| Dataset gán nhãn, hiệu chuẩn trọng số | Không có | **Blocked** |
| Không đổi `POST /transfers` | Test thành phần xác nhận panel không gửi transfer; chưa có E2E browser | **Pass một phần** |

Không có kết quả Precision/Recall/FPR hay độ trễ suy luận nào được đo, vì chưa có model nào chạy trong runtime. Mọi tuyên bố hiệu năng phát hiện gian lận vẫn ngoài phạm vi bằng chứng hiện có.

## 4. Kiểm chứng ngày 05/12/2026

- [Đánh giá ngoại tuyến ca giả danh ngân hàng](BE-AI-01-app-scam-offline-evaluation.md) bổ sung đối chiếu năm nguồn dữ liệu và giao thức rule-only, model-only, hybrid. SynSEPA đã xác minh nguồn/phép dùng cho nghiên cứu synthetic và SHA-256. CLI trả `BLOCKED` vì train và validation có 0 ca `impersonation`. Chưa có metrics, ngưỡng, calibrated weights hay artifact đủ điều kiện triển khai.
- Gradle nhóm mục tiêu báo `BUILD SUCCESSFUL`, XML ghi 69 test pass, gồm 3 test adapter PostgreSQL 16 ở source hiện tại. Node 22.14.0 đạt 34/34 test frontend, 3/3 test hợp đồng, typecheck, lint và OpenAPI v1/v2. Python 11/11, gồm 8 test pipeline và 3 test Isolation Forest. [Lệnh và mức bằng chứng](../../../docs-frontend/evidence/FE-REL-V1-AI-ADVISORY/2026-12-05-b514ffe/run-02.md).
- JVM QA có instance controller advisory và rule service; cấu hình repo vẫn mặc định tắt. Browser QA mở tới trang đăng nhập; endpoint thật với phiên CUSTOMER và luồng review chưa được xác nhận. SystemOne và scorer ML tiếp tục rỗng trong cấu hình web.
