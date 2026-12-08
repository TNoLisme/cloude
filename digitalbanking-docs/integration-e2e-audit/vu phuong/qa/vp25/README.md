# VP-25 · Hồi quy và bàn giao

Đọc [task](../../tasks/VP-25.md), [quy trình chung](../../README.md), Test plan và Modules contract trước khi chạy. Báo cáo VP-25 hoàn tất không thay nghiệm thu sản phẩm. Runner `admin-denials` và `slow-notification.py` cố ý trả exit 1 khi tái lập defect đang mở; không đổi oracle để làm xanh.

## Công cụ và dữ liệu

Dùng JDK21, Node22, Python3.12, pnpm qua Corepack, Docker Compose, Chrome, Playwright, `lsof`, OpenSSL và GnuPG. VP-09 còn cần Python có `requests`. Đặt `JAVA_HOME`, Java21 lên PATH, Docker socket và `VP03_PLAYWRIGHT_MODULE` theo máy. State phải nằm ngoài repo, quyền 0700; config/secret không được đưa vào evidence. Chỉ dùng dữ liệu synthetic. Volume riêng được giữ lại; `down` xóa container/network đúng project, không prune chung.

Build JAR và SPA từ source cần kiểm. Image Java `cloude-vp01-backend:bdee2c9` chỉ cấp JRE/wget/user; JAR hiện hành được mount riêng. Ghi SHA256 JAR/SPA và git diff cùng mỗi lượt. GO-LIVE dùng `VITE_QA_ROLE_EXACT_ID=false`; role target lấy từ staff directory production thật, không còn phụ thuộc form QA nhập ID.

## Gate và browser

Từ `digitalbanking-backend`, chạy:

```sh
bash ./gradlew --no-daemon --max-workers=1 check --console=plain --rerun-tasks --offline
```

Từ `digitalbanking-frontend`, chạy `corepack pnpm check`. Không dùng targeted suite thay full gate. `collect-gate.py OUTPUT PRIVATE_LOG` chỉ thu khi `OUTPUT/invocation.json` có command, startedAtUtc, finishedAtUtc, exitCode của lần chạy vừa xong. Collector kiểm độ mới JUnit, từ chối exit0 không có test, bỏ stdout/stderr/message và tham số testcase trước khi ghi evidence. Thu kết quả trước lần Gradle tiếp theo. Lưu coverage counters từ JaCoCo riêng; line coverage và branch coverage là hai số khác nhau.

Từ root repo, mỗi scenario dùng DB mới:

```sh
python3.12 "$VP25_QA/journeys.py" "$VP25_OUTPUT/journeys" \
  smoke auth responsive transfer cutover limits reads roles fraud-boundary fraud-review \
  audit-denials audit notifications contract lockout
python3.12 "$VP25_QA/journeys.py" "$VP25_OUTPUT/admin-denials" admin-denials
python3.12 "$VP25_QA/slow-notification.py" "$VP25_OUTPUT/slow-notification"
```

`VP25_QA` là đường dẫn tuyệt đối tới thư mục này; `VP25_OUTPUT` là thư mục evidence mới. Script `journeys.py` dùng cổng loopback 18190/18191/15534/5189, từ chối nếu 5189 đã có listener, bật `--strictPort` và kiểm PID listener chính là Vite vừa spawn. Không chạy hai browser stack đồng thời. `auth` cần hơn ba phút vì giữ cooldown60s thật cho ba lần resend; ảnh zoom là CSS200%, chưa thay kiểm native browser zoom bằng người.

`admin-denials` kiểm riêng bốn POST Admin403 với durable C3 và một GET403 control; HTTP403 một mình chưa đạt. `slow-notification` chạy worker/repository production trên PostgreSQL16 và schema module tối thiểu, gateway double khỏe chậm4s, batch50/lease30s/maxAttempts5 thật. Oracle yêu cầu đủ50 gateway calls khác nhau,50SENT,0FAILED,0unfinished. Đây là probe module, không là HTTP SMS gateway hoặc full end-to-end Transfer. DB volume có nhãn QA và giữ lại để điều tra.

## JVM, HTTPS/DR và tải

Dùng [VP-09](../vp09/README.md) cho full recovery và `--crash-before-commit`, chạy `validate.py` cho từng output. Giữ lease120s/poll60s; không sửa trạng thái/ledger để làm xanh.

Dùng [VP-24](../vp24/README.md) cho D4/restore, SPA build API thật, profile demo, CA QA localhost. Dùng [VP-22](../vp22/README.md) cho target20RPS600s và mixed, mỗi mode một stack/volume mới. Chạy `verify.mjs` sau từng load. Đây là Node arrival-rate runner được task VP-22 cho phép, không phải k6. Chạy tải sau khi dừng các workload QA khác. Chừa ít nhất hai Docker subnet cho source/restore; nếu hết pool, dừng đúng stack QA do mình tạo rồi chạy output/state mới, không prune network người khác.

## Gói bàn giao

Ghi rõ baseline + test-only patch và source manifest thay vì gọi dirty tree là commit sạch. Giữ lượt đỏ/runner lỗi, expected/actual, exit code, private-log hash; phân biệt code/fixture/môi trường/contract/thiếu feature. Link từng lát AC/FET/NFR/demo đến bằng chứng đúng revision và mức kiểm. Không tự chuyển Must sang Hoãn. Reviewer độc lập có phạm vi cụ thể; không ghi thành human sign-off. Task báo cáo không tự push/merge/phát hành.

Sau khi điền hết trạng thái và evidence, chạy `python3.12 "$VP25_QA/validate-package.py" "$VP25_OUTPUT"`. Validator kiểm số lượng FR/AC/FET/NFR/SEC/demo, không còn Pending, link tồn tại, application hashes và test patch khớp full gate02. Validator chỉ kiểm tính nhất quán của gói bàn giao; kết quả của nó không chuyển các gate sản phẩm đang Fail/Blocked thành Pass.

## FINAL retry browser

VP-07/12 accept optional `VP03_CHROMIUM_EXECUTABLE` for an explicit Playwright-compatible browser executable. Default remains system Chrome. FINAL only uses this after observed system-Chrome context startup hangs; browser version stays in each report and business assertions/timeouts are unchanged. Use the headless-shell revision installed by the pinned Playwright1.62.1 CLI; this is not a mocked browser or proof of native zoom/cloud. Keep failed attempts and current JAR/source hashes.

Với PR #21, thêm `--advisory` trước tham số output để chạy cả 16 ca với bộ rule advisory trên BE QA và SystemOne tắt. Bản v1.4 cũ dùng nguyên lệnh mặc định.
