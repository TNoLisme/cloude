# Kiểm chứng còn mở khi bàn giao nhánh tích hợp

Ngày 29/11/2026, người phụ trách FE yêu cầu ghi lại các phần chưa được kiểm chứng và push nhánh `codex/fe-be-v1-integration`, mỗi task một commit. Mốc này bàn giao code để review và chạy QA. Trạng thái nghiệm thu vẫn theo từng phiếu.

| Task | Bằng chứng hiện có | Kiểm chứng còn mở |
|---|---|---|
| M4 · Staff read v1 | QA HTTP role/scope đạt trong phạm vi đã chạy. Chrome đã kiểm một phần với Operations và Admin. | FET-10/11/13 cho Auditor sau OTP, điều hướng trực tiếp sai quyền, cache đổi phiên và approval detail có dữ liệu. [M4 run-03](../evidence/FE-REL-V1-M4/2026-11-27-b368888/run-03.md) |
| GAP-02 · Xác minh người nhận | Backend/FE có adapter và QA HTTP. QA transfer trước đây có resolve 200. | Bổ sung bằng chứng browser cho lỗi 422/429, thay số tài khoản sau xác minh và tra cứu qua nhiều instance theo scope QA. BE/Security review ngoại lệ tên đầy đủ. [GAP-02 run-02](../evidence/FE-REL-V1-M5/2026-11-28-b368888/run-02.md) |
| GAP-09 · Khôi phục kết quả | Kiểm thử cờ cảnh báo, link tra cứu, đối chiếu và kết nối với POST trong M5. | FET-07 trên browser khi reload/logout/đa tab và khi kết quả chưa xác định. [GAP-09 run-03](../evidence/FE-REL-V1-M5/2026-11-28-b368888/run-03.md) |
| M5 · Chuyển tiền v1 | API/FE đạt các ca ghi trong phiếu. QA đối chiếu ledger của hai giao dịch. Worker recovery trước claim đã được kiểm chứng. | Hai ca INT06-03 vẫn fail timeout ở T2 sau claim. Thiếu bằng chứng browser OTP, bấm lặp và khôi phục sau tải lại. Nghiệm thu M5 đang tạm hoãn theo chỉ đạo FE. [M5 run-06](../evidence/FE-REL-V1-M5/2026-11-29-b368888/run-06.md) |
| M6 · Audit Export v1 | QA HTTP CSV/JSONL, audit hash, 403/413. FE đạt 252/252 test và build. | Chrome thật với Auditor tải file và kiểm nội dung, 413 trên UI và Admin không thấy action. Quyết định GAP-12 giới hạn trong lát này. Các lát mutation limit/role/fraud giữ tracker riêng. [M6 run-02](../evidence/FE-REL-V1-M6/2026-11-29-b368888/run-02.md) |

Review revision và xác nhận merge `main` là mốc riêng. Các lỗi, phần chưa chạy và mức chứng minh tiếp tục giữ trong evidence gốc.


## GO-LIVE final — frozen application f06c50a

Gate kỹ thuật ngoài cloud/AI đạt trên frozen application f06c50a: backend2520/2520,line coverage90.35%/branch72.88%;frontend6gate286/286;16/16original journeys;FIDO/default/hold15checks,CCCD/Account9checks;axe15states0violations,native200%/keyboard/focus với bounds và stable CDP surfaces;slow Notification50SENT/0FAILED;recovery full+precommit,HTTPS/DR và20RPS600s+mixed/reconciliation đạt. All/prod FE audit0,127JAR libs0OSV advisory. Các Should hoãn chỉ theo DEC-GOLIVE-006; không giảm Must.

Kết quả hiện hành: [digitalbanking-docs/integration-e2e-audit/evidence/GO-LIVE/2026-12-05-163222/run.md](../../integration-e2e-audit/evidence/GO-LIVE/2026-12-05-163222/run.md). Đây là kết luận kỹ thuật Single-bank/Core Simulated/synthetic, không human sign-off, cloud/AI acceptance hoặc actual deployment. Các báo cáo NO-GO/Blocked cũ giữ nguyên theo revision và được thay bằng matrix/evidence mới trong phạm vi đã xử lý.
