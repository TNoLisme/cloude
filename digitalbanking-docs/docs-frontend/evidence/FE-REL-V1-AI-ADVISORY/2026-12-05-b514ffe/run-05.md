# Phiếu chạy task FE-REL-V1-AI-ADVISORY / run-05

## 1. Định danh và đầu vào

| Trường | Giá trị |
|---|---|
| Ngày / người thực hiện | 05/12/2026, Asia/Bangkok · Codex |
| Task cha / con | [FE-REL-V1-AI-ADVISORY](../../../management/03-work-tracker.md), BE-AI-01 |
| SHA / working tree | `b514ffe27260cd22c2d38a595f8757aa57795d44`, `yuiyL`; dirty có từ trước và thêm thay đổi run-05; index rỗng |
| Môi trường | Stack QA tổng hợp riêng. Vite `5184`, Spring local `28180`, PostgreSQL 16 `25542`, SMS MFA fixture `28181`, Ollama 0.35.0 loopback `11434` |
| Contract | OpenAPI v1.3.0, `assessTransferRisk`/`createTransfer` và session/OTP. Schema public giữ nguyên |
| Mức chứng minh | App QA thật, HTTP qua Vite, FE DOM với API thật, browser mở trang login và Ollama GPU thật |
| Nguồn đã đọc | AGENTS, run-04, FE-03, design CUST-TRANSFER, FE-TEST-03, BE-AI-01, OpenAPI v1, model cards của Qwen, tài liệu Ollama generate |
| Phạm vi được phép | Chat 05/12/2026 yêu cầu nối BE vào FE với API thật và chạy thử LLM. [DEC-AI-01](../../../../../DECISIONS.md#qa-thật-và-thử-nghiệm-llm-cục-bộ-ngày-05122026) |

## 2. Kiểm tra sẵn sàng

| Phụ thuộc | Căn cứ và ảnh hưởng | Trạng thái |
|---|---|---|
| Phiên QA thật | Stack cũ phục vụ demo cũ, không dùng lại credentials. Stack mới seed tổng hợp, profile `local`, chỉ bind loopback | MFA/cookie/CSRF và API thật đạt |
| LLM và dữ liệu | Feasibility giới hạn synthetic và cấm gửi dữ liệu giao dịch ra dịch vụ AI ngoài; `CON-010` giữ fraud MVP theo rule | Ollama no-cloud cục bộ, opt-in QA-only. Gửi tỷ lệ so với median và cờ mới, không gửi ID/PII/OTP/memo. LLM chỉ quan sát |
| Chất lượng classifier | Các probe có trường hợp cao/thấp và đích mới/cũ | Model chưa phân biệt ở prompt đã thử. Chưa có đánh giá holdout/nhãn đại diện cho APP |

## 3. Thay đổi và kịch bản

- FE ở `5184` chạy `development`, mocks `false`, sử dụng entry `AuthApiApp` và Vite proxy `28180`. Spring biết origin `5184`, DB và SMS ở hai container cô lập. Tài khoản `qa-sender` đã tạo năm giao dịch thật trong simulator tới đích `0012` qua API. QA seed bổ sung tài khoản tổng hợp `0013` chưa xuất hiện trong mẫu, không seed ledger bằng ghi trực tiếp. Đối chiếu DB có 5 transfer `COMPLETED`, median 100.000 VND, 10 ledger entries.
- `LocalAdvisoryModel` quan sát sau khi rule đánh giá với dữ liệu đủ. Backend phản hồi ngay theo rule. Ollama chỉ ở loopback, HTTP không theo redirect, giới hạn response 4 KiB, enum kết quả chặt, 350 ms, một worker và không queue. Mô hình trả kết quả vào metric aggregate, không đưa vào `WARNING`, `POST /transfers`, OTP hay ledger. Scorer nằm ngoài T1/T2. Backend chỉ khởi tạo bean khi có profile local và đủ ba cờ QA/advisory.
- Trình duyệt mở đúng FE `5184` và thấy chuyển tới login khi chưa có phiên. Luồng đã đăng nhập được kiểm qua `AuthApiApp` thật trong jsdom, với request gửi đến Spring qua Vite và cookie jar của test nhận chính `Set-Cookie` từ server. Không dùng MSW hoặc response giả trong kiểm chứng này.

## 4. Đối chiếu hoàn thành

### Backend, FE và API thật

```powershell
# Từ digitalbanking-backend
.\gradlew.bat test --tests '*LocalAdvisoryModelTest' --tests '*TransferRiskAssessment*' --tests '*TransferAdvisory*' --tests '*PreTransfer*' --no-daemon --max-workers=2
node scripts/qa-advisory-live.mjs

# Từ digitalbanking-frontend, sau smoke để có lịch sử QA
$env:RUN_LOCAL_ADVISORY_QA='1'
node ./node_modules/vitest/vitest.mjs run src/features/auth/v1/AuthApiApp.live-advisory.test.tsx
node ./node_modules/vitest/vitest.mjs run --maxWorkers=2 src/features/transfers/v1/PreTransferAdvisoryPanel.test.tsx src/features/accounts/v1/V1CustomerDashboard.test.tsx src/shared/api/contracts.test.mjs
node ./node_modules/typescript/bin/tsc -b
node ./node_modules/eslint/bin/eslint.js src/features/auth/v1/AuthApiApp.live-advisory.test.tsx --max-warnings=0
node scripts/check-api.mjs
```

Java 21 Gradle 55 test pass, 0 fail. Node 22.14.0, FE live 1/1 và nhóm hồi quy 13/13. Typecheck, lint file mới và check OpenAPI v1/v2 pass. Test FE live đã đi qua login và SMS OTP, vào màn Chuyển tiền, tra đích, mở review, thấy lời nhắc và sửa số tiền. Test không gửi lệnh chuyển ở màn review. Smoke setup gửi năm giao dịch ở QA để dựng lịch sử.

| Nháp trong smoke HTTP qua Vite | Trạng thái API thật | Thời gian quan sát |
|---|---|---:|
| Đích mới `0013`, 350.000 VND | `WARNING`, có cả hai mã lý do hiện hành | 47 ms |
| Đích mới `0013`, sửa còn 150.000 VND | `UNAVAILABLE` theo rule-only wiring hiện tại, panel bỏ cảnh báo | 28 ms |
| Đích đã dùng `0012`, 350.000 VND | `UNAVAILABLE` theo rule-only wiring hiện tại | 31 ms |

Ba mẫu HTTP trên là smoke cục bộ, không phải p95 hoặc benchmark tải. Lượt test trực tiếp API auth thất bại ban đầu do URL fixture không phải `file` trong Vitest và bước điều hướng tới form chưa khai triển theo redirect của ứng dụng. Sửa test để đọc fixture trong test runner và bấm nút Chuyển tiền sau login; không đổi xác thực ứng dụng.

### LLM chạy thực

- Mô hình cấu hình là `qwen2.5:1.5b-instruct-q4_K_M`, 986.048.512 byte, license Apache-2.0 theo nhà phát hành, manifest SHA-256 `65ec06548149b04c096a120e4a6da9d4017ea809c91734ea5631e89f96ddc57b`, blob SHA-256 `183715c435899236895da3869489cc30ac241476b4971a20285b1a462818a5b4` khớp tập tin tải. `ollama ps` xác nhận 100% GPU GTX 1650. [Qwen model card](https://huggingface.co/Qwen/Qwen2.5-1.5B-Instruct) · [Ollama generate API](https://docs.ollama.com/api/generate)
- Probe theo prompt enum trong BE trả `N` cho cả 10 vector tổng hợp. Cold request 7.579 ms; 9 lượt warm 93–125 ms. Probe prompt `YES/NO` đối chiếu trả `YES` cả 8 ca. Bản 0.5B cũng không phân biệt nhóm, đã gỡ khỏi GPU sau kiểm tra. Không suy ra accuracy/FPR từ sample này.
- Trong lượt HTTP qua Vite, log riêng của Ollama có ba `POST /api/generate` từ loopback, một lượt không hoàn tất trong ngân sách và hai HTTP 200 khoảng 118 và 122 ms. Lượt FE live tiếp theo có hai inference loopback, một hủy và một HTTP 200 khoảng 253 ms. Cả hai lượt FE/HTTP vẫn nhận cảnh báo đúng rule, không đợi LLM. Không có traffic suy luận cloud.

## 5. Tài liệu và review

Đã cập nhật DEC-AI-01, tracker, FE-03, CUST-TRANSFER, hướng dẫn QA và trạng thái BE-AI-01. Chưa duyệt phát hành model, chưa ký mốc review UI, chưa chạy benchmark NFR 20 RPS/10 phút.

## 6. Kết quả lần chạy

QA thật `5184/28180/25542/28181` và Ollama `11434` để chạy cho người dùng xem. Cụm QA trước đó và preview cũ còn nguyên. Không stage, commit hoặc push; không ghi secrets/OTP/token vào phiếu.
