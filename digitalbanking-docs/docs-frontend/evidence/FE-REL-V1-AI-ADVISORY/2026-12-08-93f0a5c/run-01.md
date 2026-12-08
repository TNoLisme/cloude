# PR #21 · Kế hoạch sửa CI và truy vết advisory

## Đầu vào

- 08/12/2026, chat người điều hành: “Lên plan và xử lý cho tôi!” và “Nhớ report lại những việc đã làm vào docs”.
- Bản ghép PR: 93f0a5c. Bản audit đối chiếu: b6f220f. Worktree PR riêng và sạch khi bắt đầu. FE-REL-V1-AI-ADVISORY, FET-04–07, FE-06, ADV-REV-01/02.
- Nguồn: FE tracker/feature/standards/lifecycle, SRS, Modules contract, security, API contracts, OpenAPI và DESIGN-ADV-06. Thiết kế giữ nguyên payload và quyền đã chốt.

## Kế hoạch

1. Sửa mặc định SystemOne, kiểm migration và fixture. Giữ test phân quyền và rollback.
2. Đưa wiring Fraud về phía Fraud và xuất API đánh giá thuần dữ liệu. Giữ ArchUnit.
3. Loại thao tác ghi trace khỏi response chuyển tiền. Kiểm trường hợp bảng trace bị khóa, trace ghi muộn và đối chiếu chính xác khi tra theo reference.
4. Kiểm thử regression, lưu kết quả thực tế và cập nhật nhánh PR để review.

## Thực hiện

- Chuẩn hóa fallback models, dùng helper kiểm toàn bộ chuỗi migration canonical và thêm hai cột cần thiết cho schema candidate biệt lập.
- Fraud cung cấp PreTransferAdvisory. Transfer chỉ phụ thuộc API công khai thông qua composition root.
- V39 thêm metadata draft tùy chọn vào lần INSERT Transfer sẵn có và projection terminal. Không đổi V1–V38. Fraud đọc theo reference và nhóm trace khi staff tra cứu. Khi trùng nhiều giao dịch khớp, trả reference rỗng để tránh gán nhầm.
- Thêm hồi quy PostgreSQL cho ghi nhận trace muộn và chuyển tiền trong khi bảng trace bị khóa. Không giảm RBAC, assert tiền hoặc kiểm tra module.

- Chrome phát hiện route /staff/advisory bị đẩy về trang audit mặc định khi khôi phục phiên. Thêm đúng route này vào allowlist của staff. Giữ kiểm quyền ở workspace và API.

## Lệnh và kết quả

- Bản sửa kiểm bằng JDK 21, Gradle Wrapper 8.14.3 và PostgreSQL 16. `./gradlew --offline --no-daemon --max-workers=2 test` với bộ lọc AppPropertiesTest, TransferBoundaryTest, TransferCandidateMigrationPostgresTest, hai phương thức chuyển tiền T0/T1 và T2 đã nêu, Advisory, SystemOne và TransferRiskAssessment. Exit 0: 132 Pass, 2 opt-in SystemOne Skip, 0 Fail. Hai ca về trace khóa và trace đến muộn đạt. PostgreSQL có default grants xác nhận role banking_app chỉ có SELECT lên projection mới. [Tổng hợp JUnit](backend-targeted.json).
- Probe Flyway trên PostgreSQL 16.15 ở revision b8dcc31 áp V38 rồi nâng đúng một migration tới V39 và validate toàn bộ 39 migration. Bản 4a3f300 thu hồi quyền ghi được mặc định cấp trên view và kiểm quyền thực qua test PostgreSQL ở trên.
- Gói E2E cũ bắt đầu trên JAR chưa phải bản cuối đã dừng, không gán kết quả đó cho 4a3f300. Kết quả trên bản cuối sẽ ghi riêng.

## Trạng thái nghiệm thu

Kết quả chỉ áp dụng cho phạm vi đã thực chạy trên dữ liệu tổng hợp. Các finding ADV-REV-03/04/05, kiểm tải chung với advisory và review của owner Security/Privacy cho dữ liệu gửi SystemOne còn mở. Chưa có xác nhận merge hoặc phát hành.
