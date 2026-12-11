# BE-AI-01 — Nghiên cứu Khả thi AI/ML Hỗ trợ Phát hiện Gian lận (`Fraud AI/ML Feasibility`)

> **Hồ sơ lịch sử — không dùng làm trạng thái main hiện hành.** Giữ quyết định, kế hoạch, blocker và kết quả theo ngày/commit của lần gốc; các phần đã được code mới thay thế không còn là yêu cầu/chờ triển khai hiện tại. Từ12/12/2026 đọc [bản hiện hành](README.md) và [danh mục đối chiếu](../../../reconciliation/document-register.md).

> **Bản hiện hành 05/12/2026:** [Common design/06](../../../docs-common/design/06.%20transfer-advisory.md), [triển khai/review BE-AI-03](BE-AI-03-implementation-and-review.md) và [verification BE-AI-03](BE-AI-03-verification-report.md) là nguồn mô tả runtime Rule + SystemOne, purpose/velocity và trace V31. Các mục bên dưới giữ lịch sử nghiên cứu/lần chạy trước. Nhận định “SystemOne chưa nối”, “chỉ fixture”, “ML runtime” hoặc đề xuất ba mức/payload cũ không phải trạng thái hiện hành; không dùng bảng score cũ để tuyên bố hiệu quả. User đã cho dùng dữ liệu user trong chat, review Security/Privacy phát hành vẫn mở.

> **Dự án:** Digital Banking MVP
> **Mã tài liệu:** `BE-MOD-FRAUD-02` (`Task: BE-AI-01`)
> **Phiên bản:** 1.0
> **Ngày cập nhật:** 18/11/2026
> **Trạng thái:** Hoàn thành thiết kế khung nghiên cứu (Hạng mục nghiên cứu offline ngoài phạm vi luồng tiền `T2` của MVP)
> **Owner:** Thịnh · **Reviewer:** Vũ (`transfer`), Đạt (`admin`, `identity`), Phương (`common`)
> **Nguồn tham chiếu:** [[digitalbanking-docs/docs-common/11. Resource & Staffing Plan.md]] (§5), [[digitalbanking-docs/docs-common/design/03. fraud-detection-rules.md]], [[digitalbanking-docs/docs-backend/modules/fraud/BE-FRD-01-rules-and-review.md]], [[digitalbanking-docs/docs-backend/modules/common/CURRENT-STATE.md]]

---

## 1. Mục tiêu và Giới hạn Phạm vi (`Non-Goals`)

Định nghĩa khung đánh giá thử nghiệm ngoại tuyến (`offline evaluation`) cho mô hình chấm điểm rủi ro AI/ML trên tập dữ liệu giả lập (`synthetic dataset`), đặt cạnh bộ quy tắc tất định `BE-FRD-01`:
- **Giới hạn bắt buộc trong MVP:** Không đưa mô hình AI/ML hoặc lời gọi mạng tới dịch vụ chấm điểm bên ngoài vào giao dịch chuyển tiền `T2`; không thay thế các bước kiểm tra bắt buộc về xác thực, hạn mức, idempotency hay bộ quy tắc tất định `BE-FRD-01`; không thêm thư viện ML nặng vào gói runtime của ứng dụng trong giai đoạn MVP.

---

## 2. Ranh giới Dữ liệu và Bảo mật

- Tập dữ liệu thử nghiệm phải là dữ liệu giả lập hoàn toàn (`NFR-032`), không chứa PII thật, số tài khoản, mật khẩu, PIN, OTP, session token hay văn bản mô tả tự do.
- Tuyệt đối không gửi dữ liệu giao dịch hoặc hồ sơ khách hàng ra dịch vụ AI/LLM bên ngoài.
- Mọi đầu ra của mô hình chấm điểm (nếu thử nghiệm) đều được coi là dữ liệu không tin cậy (`untrusted input`), phải kiểm tra schema, khoảng giá trị (`0.0`–`1.0`), phiên bản mô hình (`modelVersion`) và luôn có cơ chế quay về (`fallback`) bộ quy tắc tất định `BE-FRD-01`.

---

## 3. Phương pháp Đánh giá Offline

- Phân tách tập dữ liệu huấn luyện / kiểm định / kiểm thử theo khách hàng và theo mốc thời gian để chống rò rỉ dữ liệu tương lai (`data leakage`).
- So sánh trực tiếp với baseline quy tắc `BE-FRD-01` trên cùng bộ dữ liệu và phiên bản cấu hình.
- Ghi nhận các chỉ số: `Precision`, `Recall`, `False Positive Rate (FPR)`, độ trễ trích xuất đặc trưng (`feature extraction latency`), độ trễ suy luận (`p50`/`p95`) và hành vi khi thiếu đặc trưng hoặc quá hạn thời gian chờ (`timeout`).

---

## 4. Hợp đồng Giao tiếp Dự kiến cho Giai đoạn Mở rộng (`Post-MVP`)

```java
public interface FraudRiskScoringPort {
    Optional<FraudRiskScore> score(FraudRiskInput input);
}
```

Cổng này chỉ mang tính chất tham khảo bổ trợ (`advisory`) cho giai đoạn sau MVP; khi quá hạn chờ hoặc lỗi định dạng sẽ tự động bỏ qua và giữ nguyên kết quả của `FraudRuleEvaluator`.

---

## 5. Trạng thái triển khai advisory trước chuyển tiền (04/12/2026)

Đã triển khai một endpoint advisory tách biệt, mặc định tắt, nằm ngoài luồng `T1`/`T2`: xem [[BE-AI-01-advisory-implementation-status.md]].

- Chỉ dùng rule tất định trên lịch sử giao dịch do Backend tự tính; không có model ML hay SystemOne nào được nối vào runtime.
- Thiếu lịch sử trả `INSUFFICIENT_HISTORY`; scorer thiếu/lỗi trả `UNAVAILABLE`. Không có score hay xác suất trong phản hồi.
- Chưa có dataset gán nhãn, chưa hiệu chuẩn ngưỡng/trọng số, chưa có phê duyệt privacy để gửi dữ liệu ra dịch vụ ngoài. Vì vậy chưa có kết luận nào về hiệu năng phát hiện gian lận.
- `POST /transfers` không đọc kết quả advisory; không có policy chặn mới.

Ngày 05/12/2026 đã thêm pipeline nghiên cứu ca giả danh ngân hàng và xác minh SynSEPA. Nhãn tập trung cuối năm, thiếu ca dương ở train và validation, nên chưa đánh giá được model theo thời gian. Xem [ma trận nguồn, số liệu và điều kiện mở lại](BE-AI-01-app-scam-offline-evaluation.md).

---

## 6. Change Log

| Phiên bản | Ngày | Thay đổi |
|---|---|---|
| `v0.1`–`v0.2` | 11–12/11/2026 | Khởi tạo khung đánh giá khả thi AI/ML ngoại tuyến và ranh giới bảo mật dữ liệu. |
| `v1.0` | 18/11/2026 | Chuẩn hóa văn phong kỹ thuật tiếng Việt. |
| `v1.1` | 04/12/2026 | Ghi nhận trạng thái triển khai advisory trước chuyển tiền; giữ nguyên các non-goal về dữ liệu, model và luồng tiền. |
