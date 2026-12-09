# FE-REL-V1-AI-ADVISORY / run-09 — Kiểm runtime image v3

## Phạm vi

Ngày 07/12/2026, tiếp nối [run-08](run-08.md). QA synthetic, không phê duyệt production. Image đang chạy `sha256:354b18762ecc3624a960086fc79e931110b4f49e17272cb92cc84bd3e6faf2d5`. Hai class `TransferRiskAssessment`, `SystemOneAdvisoryClient` và file migration V32 trích từ JAR khớp bytecode/tệp build local. Đây là đối chiếu có phạm vi, không chứng minh mọi class hoặc migration đã chạy trong DB.

## Expected / actual

| Kiểm tra | Expected | Actual |
|---|---|---|
| C1 scenarios-v2 + provider | Giữ WARNING; recommendation phản ánh score/threshold | WARNING/C1; một TIMEOUT → false và một SUCCESS 0.7464 ≥ 0.4 → true; assessment 80–81. |
| C1 scenarios-v3 + provider | Như v2, trace ghi version mới | WARNING/C1; TIMEOUT → false, SUCCESS 0.7464 ≥ 0.4 → true; assessment 90–91. Trace capability scenarios-v3, feature internal-advisory-v3, prompt internal-advisory-v4, facts scenario-facts-v2, policy scenarios-qa-v1. Explanation lần lượt RULE_WARNING_PRESERVED và RULE_AND_CLASSIFIER_WARNING. Snapshot version không chứng minh độc lập nội dung payload thực nhận ở provider. |
| C1 rule-only đồng thời | Không lỗi HTTP; giữ cảnh báo hoặc UNAVAILABLE khi hết capacity | 12 HTTP 200: 4 WARNING, 8 UNAVAILABLE; cận trên chung 534ms, không phải p95. Đây là tải đồng thời, không phải test chuỗi chuyển đổi người nhận. |
| Customer đọc staff trace list | 403 | 403. Chưa kiểm detail riêng. |
| Advisory thay đổi số dư | Không đổi | Source 16.300.000 VND trước/sau các assessment. |
| Replay transfer đã có | Cùng reference, không debit lần hai, trace liên kết | COMPLETED `TXN23417730JP9D01P1VLQ9`, debit lần này 0, 3 trace liên kết, 1145ms. Đây là replay, không phải latency tạo giao dịch mới; chưa kiểm lại ledger/audit trong lượt này. |
| C3 fixture cũ | WARNING/C3 nếu điều kiện còn thỏa | Script dừng do kết quả không phải WARNING/C3; không in actual cụ thể. Cửa sổ seed cũ đã hết, không sửa timestamp. Không suy ra lỗi sản phẩm. |
| C4 v3 provider | WARNING/C4 nếu fixture còn hợp lệ | Lượt đầu bị 401 tại `/auth/otp/verify` khi các script đăng nhập đồng thời, chưa xác định nguyên nhân. Lượt tuần tự sau: WARNING/C4; 1 TIMEOUT và 3 SUCCESS dưới threshold (0.2627–0.2736 < 0.4), recommendation=false; trace giữ provider versions và explanation RULE_WARNING_PRESERVED. |
| Browser critical flow | Chạy browser thật | Công cụ không kết nối Chrome: `DevToolsActivePort` không tồn tại và `Unexpected server response: 403`. Cần người dùng bật remote debugging và cấp quyền. Không thay bằng jsdom. |

Hai probe `Invoke-WebRequest` health bị treo quá timeout và đã hủy; không dùng health làm bằng chứng acceptance. Một lượt chạy script từ sai thư mục báo không tìm thấy script; đã chạy lại đúng thư mục. Script QA bổ sung lựa chọn capability v2/v3 và nạp assembly HttpClient trên PowerShell 5.1; không thay đổi sản phẩm hay threshold.


## Browser QA sau kết nối

User đã bật remote debugging và tự đăng nhập `qa-history-sender`. Trên Chrome thực, nguồn ****0016, người nhận được xác minh ****0018, số tiền 1.000.000 VND, mục đích UNKNOWN: expected C4 banner, không câu hỏi; actual hiển thị fallback không thể đánh giá, không câu hỏi, nút xác nhận vẫn bật. FE gửi header `X-Advisory-Capability: scenarios-v3`; hai request assessment lần lượt ban đầu và retry bằng UI đều `net::ERR_ABORTED`, không có response. Không xác nhận chuyển tiền. Không thể kết luận backend C4 sai; nguyên nhân abort chưa xác định. Source panel có timer abort 2.500ms và cleanup abort khi effect đổi/unmount; chưa có bằng chứng xác định nhánh nào xảy ra. Công cụ `evaluate_script` bị user-configured deny (`Permission denied for mcp(chrome_devtools/evaluate_script)`); không vượt qua quyền này. Không có thời lượng hoặc initiator từ browser tools đã dùng. Trang history cũng hiển thị lỗi tải dù network ghi HTTP 200; nguyên nhân chưa xác định.

## Kiểm integrity DB

Probe Java chỉ đọc DB QA sau replay: `auditChain=PASS`, 9 giao dịch fixture lịch sử, 18 bút toán, 9 audit, 0 fixture mất cân bằng; toàn bộ giao dịch COMPLETED có 0 giao dịch mất cân bằng và 0 sai lệch số dư account/ledger. Probe dùng credential DPAPI và transaction read-only/repeatable-read, không in password hoặc sửa dữ liệu.

## Gate còn mở

- V3 burst thực sự với các giao dịch đổi đích; v2 đối chứng cùng snapshot; C1–C5 và negative phù hợp.
- Provider error có kiểm soát, context thực nhận, staff facts/explanation cho burst, RBAC detail.
- Migration V32 đã áp trong DB và integrity ledger/audit sau giao dịch mới, OTP/idempotency; replay không thay giao dịch mới.
- Browser critical flow và latency có đối chứng giữa giao dịch mới/baseline; các con số đơn lẻ không phải SLA hoặc p95.
- Không stage/commit/push/merge; không tự ghi phê duyệt BA/Risk/Security/Privacy.
