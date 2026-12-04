# VP-24 · Nginx HTTPS và restore QA

Dùng Java 21, Node 22, Chrome, Playwright, Docker Compose, OpenSSL và GnuPG. Từ repo, build JAR bằng Gradle Wrapper và build SPA bằng Vite với API v1 cùng origin. Tắt mock cho bản SPA.

```sh
export VITE_API_MODE=api VITE_ENABLE_MOCKS=false VITE_API_BASE_URL=/api/v1
# Chạy từ digitalbanking-frontend
node node_modules/vite/bin/vite.js build --outDir "$VP24_SPA"
# Chạy từ gốc repo
python3 "$VP24_QA/stack.py" up "$VP24_STATE" --jar "$VP24_JAR" --spa "$VP24_SPA" --image "$VP24_JAVA_IMAGE"
VP03_PLAYWRIGHT_MODULE=/path/to/playwright/index.mjs \
  node "$VP24_QA/d4.mjs" "$VP24_STATE" "$VP24_OUTPUT/d4"
VP03_PLAYWRIGHT_MODULE=/path/to/playwright/index.mjs \
  python3 "$VP24_QA/restore.py" "$VP24_STATE" "$VP24_OUTPUT/d4" "$VP24_OUTPUT/dr"
python3 "$VP24_QA/stack.py" down "$VP24_STATE"
```

`VP24_STATE` là thư mục mới ngoài repo, do người chạy sở hữu. Đặt `VP24_NODE` nếu cần chọn binary Node cho restore. Image Java cần thực thi JAR và có `wget` cho Compose health. Nginx được ghim theo digest trong Compose. Backend, PostgreSQL và SMS ở mạng Docker nội bộ. Hai cổng 18443/18089 chỉ bind loopback. Stack source seed dữ liệu một lần ở profile local, sau đó dùng profile demo với seed tắt. PostgreSQL restore dùng volume mới. Container nguồn dừng phục vụ, dữ liệu nguồn giữ nguyên.

Chứng chỉ localhost được tạo riêng cho lượt chạy. Node kiểm CA và hostname khi đàm phán TLS, Chrome ghim SPKI của chứng chỉ QA. Backend tắt xử lý forwarded headers, Nginx ghi đè chúng và bỏ header Forwarded của client. Không lưu Cookie, OTP, password hay khóa trong evidence. Runner đọc SMS tổng hợp bằng token runtime bên trong container.

DR dump định dạng PostgreSQL custom và mã hóa GPG AES256 ngoài volume DB. Sau backup, tạo một transfer marker và dừng BE nguồn. Restore giải mã qua pipe vào DB mới, kiểm ledger, balances, movement, idempotency, reservation, usage, audit và outbox trước khi mở ingress restore. Kiểm quyền append-only và cho verifier đọc một giá trị hash được thay đổi trong bộ nhớ. RTO tính từ lúc bắt đầu dừng BE nguồn tới khi smoke HTTPS restore đạt. RPO là cận trên từ mốc DB ngay trước dump tới mốc DB ngay trước khi dừng BE. Chỉ ghi kích thước/hash của bản sao lưu trong evidence. Khóa bài diễn tập dùng một lần và được xóa sau restore.
