# Phiếu chạy task FE-REL-V1-AI-ADVISORY / run-02

## 1. Định danh và đầu vào

| Trường | Giá trị |
|---|---|
| Ngày / người thực hiện | 05/12/2026, Asia/Bangkok · Codex |
| Task cha / con | [FE-REL-V1-AI-ADVISORY](../../../management/03-work-tracker.md), [BE-AI-01](../../../../docs-backend/modules/fraud/archive/BE-AI-01-fraud-feasibility.md) |
| FE SHA / working tree | `b514ffe27260cd22c2d38a595f8757aa57795d44`, `yuiyL`, dirty từ trước, index rỗng trước/sau. Code FE hiện có được kiểm chứng theo working tree. |
| BE SHA / môi trường | Cùng nền. Gradle dùng Java 21 và PostgreSQL 16 Testcontainer cô lập. JAR QA hiện có SHA-256 `01be477151b21d7d10a12cb87b3e7db516da7b6b6763e3c8ec2700ddc8d1013e`. |
| Contract | OpenAPI v1.3.0, `assessTransferRisk`; SHA-256 YAML `53b8e8e55e8e27fc646a33ede2205cc6b57ec698053ff8e4961a02706950a7b8` |
| Mức chứng minh | Đọc source, unit/component, MockMvc, SQL adapter trên PostgreSQL thật, smoke mở browser đến login, replay nghiên cứu synthetic |
| Nguồn đã đọc | FE README, tracker/M5, roadmap và vòng đời task, FE-03, CUST-TRANSFER, FE-TEST-03, standards API/Auth, BE-AI-01 và verification, thiết kế Transfer/Fraud/Security, Modules contract, BRD/SRS, OpenAPI v1 |
| Phạm vi được phép | Yêu cầu trong chat 05/12/2026 cho nghiên cứu và advisory ngoài T1/T2. Người điều hành giao tự phân tích và đề xuất dựa trên docs nghiệp vụ. [Trích quyết định](../../../../../DECISIONS.md#bổ-sung-05122026--điều-kiện-nghiên-cứu-app) |

## 2. Kiểm tra sẵn sàng

| Phụ thuộc / GAP | Căn cứ và ảnh hưởng | Quyết định / trạng thái | Có được tiếp tục? |
|---|---|---|---|
| Định nghĩa ca APP, nhãn, mức cảnh báo nhầm | BRD/SRS có rule/flag và review Ops. `fraud_flag` thiếu kết luận APP có căn cứ và chỉ quan sát giao dịch từng gắn cờ | Chat 05/12 giao tự đề xuất. Đề xuất ca giả danh ngân hàng, mốc nhãn và ngân sách cảnh báo nhầm đã ghi, chưa có nghiệp vụ phê duyệt | Có cho nghiên cứu và đánh giá lookup, chưa bật ML |
| Nguồn dữ liệu và quyền dùng | BE-AI-01/NFR-032 quy định synthetic. Repo có fixture/seed cho kiểm thử, chưa tìm thấy nguồn hồ sơ APP nội bộ được duyệt | SynSEPA có license và hash, nhưng train/validation thiếu ca dương. FCA Synthetic APP cần xác minh quyền truy cập và schema | Có cho PoC synthetic, chưa có holdout đủ điều kiện |
| QA và phiên CUSTOMER | Vite cổng 5173 mở được từ browser. Deep link chuyển tiền dẫn tới login khi chưa có phiên | Không có phiên QA hợp lệ trong browser dùng cho lần chạy. Script test không mở đường vòng network/DevTools | Chưa đạt browser review/advisory-to-DB |

## 3. Thay đổi và kịch bản

- Viết trước test cho trích feature cùng sender/đích, biên `[from, to)`, timestamp trùng, giới hạn mẫu, false positives, điểm sai/thiếu và split thiếu nhãn. Xác nhận lỗi thiếu module; sau đó test gate thiếu lớp và test loại IBAN lần lượt tái hiện lỗi trước khi chỉnh pipeline. Thêm `ml/evaluate_app_advisory.py`, dùng dữ liệu synthetic đã pin hash, huấn luyện trong bộ nhớ nếu đủ lớp và chỉ xuất kết quả tổng hợp. Không có thay đổi Java, React hay OpenAPI trong lần này.
- Truy vết source `M5TransferPage` → `PreTransferAdvisoryPanel` → `assessTransferRisk` → session/CSRF và `CUSTOMER` + `TRANSFER_CREATE` → kiểm ownership qua `AccountQuery` → kiểm đích ACTIVE → `TransactionHistory.advisory` → JDBC trên bảng Transfer → rule. Draft đổi thì hủy/bỏ kết quả cũ. Với đủ lịch sử, rule cảnh báo khi người nhận vắng và amount ≥ 3× median. Thiếu mẫu trả `INSUFFICIENT_HISTORY`; với rule không cảnh báo và hai scorer rỗng, server trả `UNAVAILABLE`.
- Process đang có từ trước: Java PID `3000` ở `28080`, Vite PID `19560` ở `127.0.0.1:5173`; `advisory-live-postgres` ở `127.0.0.1:25432` và `advisory-live-sms` ở `127.0.0.1:28081`. JAR đối chiếu 24 class advisory/liên quan với output Gradle và config đóng gói trùng byte. `jcmd 3000 GC.class_histogram -all` có một instance controller, configuration và advisory service, xác nhận advisory đã được khởi tạo trong QA. Cờ mặc định trong cấu hình repo là `false`. Bàn giao ghi Vite proxy về `28080`; lượt này mở được app nhưng chưa chứng minh proxy với request advisory đã xác thực.

## 4. Đối chiếu hoàn thành

### Backend

```powershell
.\gradlew.bat test --tests '*TransferRiskAssessment*' --tests '*TransferAdvisory*' --tests '*PreTransferRuleScorerTest' --tests '*PreTransferAdvisoryServiceTest' --tests '*AdvisoryScoreCombinerTest' --tests '*AdvisoryRateLimitTest' --tests '*JdbcTransactionHistory*' --tests '*SystemOneSynthetic*' --no-daemon
```

`BUILD SUCCESSFUL`. XML có 15 suite, 69 pass, 0 fail/skip, gồm 47 test mục tiêu và 22 test boundary do build chạy kèm. `JdbcTransactionHistoryPostgreSqlIntegrationTest` hiện có 3 test pass, gồm kiểm aggregate, sample cap và query plan. Con số 4/4 trong bàn giao cũ thuộc lần chạy trước. MockMvc và PostgreSQL adapter là hai mức bằng chứng riêng.

### Frontend

```powershell
node --version
node ./node_modules/vitest/vitest.mjs run src/features/transfers/v1 src/features/accounts/v1/V1CustomerDashboard.test.tsx
node ./node_modules/typescript/bin/tsc -b
node ./node_modules/eslint/bin/eslint.js . --max-warnings=0
```

Node 22.14.0 x64, ZIP chính thức kiểm SHA-256 theo `SHASUMS256.txt`, unpack trong thư mục build cục bộ. Vitest 6/6 file và 34/34 test pass, gồm panel 5/5. Typecheck và lint exit 0. Dùng entry point trực tiếp của các công cụ trong `node_modules` với Node nói trên.

### OpenAPI

```powershell
node scripts/check-api.mjs
node ./node_modules/vitest/vitest.mjs run src/shared/api/contracts.test.mjs src/features/accounts/v1/customer-read-contract.test.mjs
```

Node 22.14.0, generated type v1/v2 khớp hợp đồng, test hợp đồng 3/3 pass.

### Python và replay SynSEPA

```powershell
python -m unittest discover -s ml -p 'test_*.py'
python ml/evaluate_app_advisory.py build/advisory-synsepa/synsep_full_dataset.csv
```

11/11 test pass, gồm 8 pipeline và 3 Isolation Forest có sẵn. CLI xuất `BLOCKED`, exit 2 vì train và validation có 0 ca dương. Holdout có 299 ca dương. Không huấn luyện model trên CSV, không xuất metrics hay weights. [Kết quả và protocol](../../../../docs-backend/modules/fraud/archive/BE-AI-01-app-scam-offline-evaluation.md)

### Browser và API thật

Mở `/customer/transfers/new` trên `127.0.0.1:5173` bằng browser trong app. Quan sát khôi phục phiên rồi chuyển sang `/login`, không có phiên CUSTOMER. Đóng tab kiểm thử. Advisory tới DB, session/CSRF với browser và critical flow M5 chưa được kiểm chứng trong lần này. Không gửi giao dịch. Không đổi thiết lập mạng, DevTools hoặc QA seed.

## 5. Tài liệu và review

| Hạng mục | Kết quả |
|---|---|
| Feature / design | FE-03 và CUST-TRANSFER mô tả hành vi hiện có; không đổi contract hay copy trong app |
| Tracker / GAP | Dòng FE-REL-V1-AI-ADVISORY ghi mức chứng minh riêng, không đóng FE-REL-V1-M5 |
| Review UI / tích hợp / PR | Chưa có phê duyệt mới |
| Readiness / merge | Đang kiểm chứng, chưa đạt FE-TEST-03. Không stage/commit/push |

## 6. Kết quả lần chạy

Hoàn thành đối chiếu nghiệp vụ và pipeline nghiên cứu; chưa tìm thấy nguồn nhãn nội bộ phù hợp. Đã đề xuất ca giả danh ngân hàng kèm tiêu chí gán nhãn, cửa sổ quan sát và ngân sách cảnh báo nhầm để review. Rule-only đã kiểm bằng nhóm test mục tiêu. Để lại Java, Vite và hai container QA có sẵn cho lượt kiểm browser tiếp theo. Các lần chạy test/evaluation của lượt này đã kết thúc, PostgreSQL Testcontainer do test tạo đã dừng. Không thao tác trên DB/container ngoài stack QA của advisory.
