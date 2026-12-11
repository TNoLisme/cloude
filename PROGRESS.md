# Tiến độ tại mốc chốt main

> Bản hiện hành theo main `9c52b055` · 12/12/2026 · [hồ sơ đồng bộ](digitalbanking-docs/reconciliation/README.md).

Mốc đối chiếu `9c52b055` sau đồng bộ origin/main ngày12/12/2026. Đây là hiện trạng source và tài liệu, không xác nhận nghiệm thu toàn dự án hoặc đo lại cloud live. Tài liệu frontend không được cập nhật/đánh dấu nghiệm thu trong lượt này.

Backend đã ghép provider thật cho Identity/Customer/Account/Transfer/Ledger/Limit/Audit/Fraud/Notification/Admin, thêm Recipient resolve. Có WebAuthn lifecycle, default limits/activation, account status maker-checker, retention/hold/archive copy, CCCD optional và advisory Rule+SystemOne/trace V34–V40. Recovery/SMS/FIDO/advisory/archive có điều kiện bật; không coi mặc định tắt là thiếu implementation.

Contract v1.9.0 có53operations/48codes; canonical40migrations tạo37tables/5views. CI/CD AWS hiện có, RDS/SNS bridge được README ghi nhận nhưng chưa có IaC/source bridge đầy đủ. Kế hoạch “các module skeleton/chờ integration merge” ngày18/11 đã lỗi thời và được thay bằng [current-state](digitalbanking-docs/reconciliation/current-state.md).

Docs ngoài FE được đối chiếu/cập nhật theo [register](digitalbanking-docs/reconciliation/document-register.md), [phiếu thực hiện](digitalbanking-docs/reconciliation/evidence/run-02.md). Báo cáo GO-LIVE/VP/BE và dữ liệu load là lịch sử riêng; không chuyển số test/coverage/DR cũ thành kết quả mới. Bộ k6 mới có POST4xx/429,0 POST2xx, chưa chứng minh D5 chuyển tiền thành công. [Test plan](digitalbanking-docs/docs-common/09.%20Test%20plan.md).
