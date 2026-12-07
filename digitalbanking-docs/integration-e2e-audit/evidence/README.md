# Bằng chứng audit

- [VP-03 · Runner Chrome và đối soát PostgreSQL](VP-03/2026-12-04-145514-952044a/run.md)
- [VP-04 · Xác minh OTP khi gửi lại bị giới hạn](VP-04/2026-12-04-151122-952044a/run.md)
- [VP-05 · Logout đa tab với CSRF rotation](VP-05/2026-12-04-152109-952044a/run.md)
- [VP-06 · Validation và biên nhận chuyển tiền](VP-06/2026-12-04-153010-952044a/run.md)
- [VP-07 · Step-up, idempotency và mất phản hồi](VP-07/2026-12-04-182900-0a41ee5/run.md)
- [VP-08 · Đồng thời, ledger và rollback](VP-08/2026-12-04-184503-e1251f6/run.md)
- [VP-09 · Recovery, fencing và restart JVM thật](VP-09/2026-12-04-191046-3aa2157/run.md)
- [VP-10 · Trần Limit và xử lý policy thiếu hoặc sai](VP-10/2026-12-04-200928-276cdf1/run.md)
- [VP-11 · Fixture CUSTOMER 5M/20M và điều kiện cấp lần đầu](VP-11/2026-12-04-202715-b0ed564/run.md)
- [VP-12 · Usage ngày nghiệp vụ, race và cutover hạn mức](VP-12/2026-12-04-203933-3e3a349/run.md)
- [VP-13 · Metadata approval và điểm còn mở cho maker–checker](VP-13/2026-12-04-210822-4dd6c11/run.md)
- [VP-13 · FET-09 đầy đủ, maker–checker và cutover](VP-13/2026-12-04-212756-4dd6c11/run.md)
- [VP-14 · Customer/history và tra cứu staff read-only](VP-14/2026-12-04-215431-428562b/run.md)
- [VP-15 · Role, CHECKER và thu hồi phiên](VP-15/2026-12-04-220832-4a52adf/run.md)
- [VP-16 · V27 và Fraud LARGE_VALUE 50M](VP-16/2026-12-04-221521-1dd27fa/run.md)
- [VP-17 · Fraud review, C2 và đối soát tiền](VP-17/2026-12-04-222346-470e62a/run.md)
- [VP-18 · AUTH, C3 deny và audit fault](VP-18/2026-12-04-223333-f698ddc/run.md)
- [VP-19 · Audit filter và CSV/JSONL khớp hash C2](VP-19/2026-12-04-224530-99077fb/run.md)
- [VP-20 · SMS timeout, log và worker restart](VP-20/2026-12-04-225433-205aa95/run.md)
- [VP-21 · OpenAPI runtime và correlation header](VP-21/2026-12-04-230910-c741a88/run.md)
- [VP-22 · Tải D5 Transfer và đối soát toàn bộ dữ liệu](VP-22/2026-12-04-231922-0b4c1dd/run.md)
- [VP-23 · Lockout BRL-003 và phần phụ thuộc theo owner](VP-23/2026-12-04-233459-bfbaae3/run.md)

Khi giao cả nhóm, dùng `group-<số>` cho thư mục ngoài và ghi kết quả từng task trong một phiếu chung. Tạo thư mục và file khi có kết quả thật.

```text
evidence/
  group-<số>/ hoặc <TASK-ID>/
    <RUN-ID>/
      run.md
      browser/
        <ca>-<moc>.png
      api/
        <ca>-requests.md
      backend/
        <ca>-report.md
```

- Mỗi lượt dùng một [phiếu chạy](../templates/task-run.md), kể cả lượt bị chặn. Mỗi ảnh ghi rõ ca, mốc UI và actor QA trong phiếu. Link report dạng đường dẫn tương đối.
- Lưu phần cần cho người review, đã bỏ secret/OTP, cookie, CSRF token, raw key, PII thật và dữ liệu dư. Với export, file chỉ đính kèm khi hợp lệ để chia sẻ. Hash và kết quả đối chiếu vẫn cần cho ca tải.
- Đặt báo cáo tổng hợp thực tế cùng lượt chạy của `E2E-REL-03`, liên kết phiếu của các nhóm. Giữ nguyên phiếu lượt trước khi chạy lại.

## Các nhóm đã chạy

- [Nhóm 00 · Môi trường, phạm vi và hồi quy](group-00/2026-11-29-2202-c1092cc/run.md)
- [Nhóm 01 · Đăng nhập, xác thực và phiên](group-01/2026-11-29-2227-c1092cc/run.md)
- [Nhóm 02 · Khách hàng, tài khoản, lịch sử và hạn mức](group-02/2026-11-29-2249-c1092cc/run.md)
- [Nhóm 03 · Chuyển tiền nội bộ, chống trùng và khôi phục](group-03/2026-11-29-2310-c1092cc/run.md)
- [Nhóm 04 · Tra cứu vận hành theo quyền](group-04/2026-11-29-2326-c1092cc/run.md)
- [Nhóm 05 · Hạn mức, vai trò và maker–checker](group-05/2026-11-29-2338-c1092cc/run.md)
- [Nhóm 06 · Phát hiện và xử lý cờ gian lận](group-06/2026-11-30-1022-c1092cc/run.md)
- [Nhóm 07 · Audit dữ liệu, xuất tệp và lưu giữ](group-07/2026-11-30-1036-c1092cc/run.md)
- [Nhóm 08 · OTP và thông báo kết quả](group-08/2026-11-30-1055-c1092cc/run.md)
- [Phiếu lập kế hoạch và kiểm tra tài liệu](plan-2026-11-29-c1092cc.md)

- **VP-24, 05/12/2026:** [HTTPS/D4 và restore demo](VP-24/2026-12-05-000818-6304243/run.md), 180/180 BE, 272/272 FE, Chrome11 nhóm; RTO29,953s/RPO cận trên2,788s. SEC-06 và phạm vi VP-23E chưa nghiệm thu toàn bộ.
