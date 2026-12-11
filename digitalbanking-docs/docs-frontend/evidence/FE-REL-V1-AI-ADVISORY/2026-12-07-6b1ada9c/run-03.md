# FE-REL-V1-AI-ADVISORY / run-03 — fixture lịch sử và kiểm chứng sau sửa

## 1. Định danh và đầu vào

| Trường | Giá trị |
|---|---|
| Ngày / người thực hiện | 07/12/2026, Asia/Bangkok / Codex |
| Task cha | FE-REL-V1-AI-ADVISORY; tracker management/03 |
| FE / BE SHA, working tree | HEAD `6b1ada9c5aa076f362df33dd015417579dd9f449`; dirty, thay đổi nhiều phiên chưa commit |
| Contract | OpenAPI 1.6.0 draft; không đổi contract trong lượt này |
| Nguồn | AGENTS cha/repo; FE README, lifecycle, roadmap, template, tracker, FE-03, CUST-TRANSFER; common Modules contract, acceptance07; fixture proposal, run-02 và bàn giao user |
| Phạm vi | Fixture lịch sử đã duyệt; build/deploy riêng BE/SMS giữ DB/volume/credentials; API/browser sau sửa FE |
| Mức chứng minh | PostgreSQL cô lập, image/class, QA API/DB và browser thật; mức chứng minh từng mục bên dưới |

## 2. Kiểm tra sẵn sàng

User đã duyệt bảy quyết định theo DEC-ADV-20261207-C: fixture có hạn theo cửa sổ thực tế, không sửa timestamp; actor 0016–0018; restart riêng BE/SMS; audit append tại thời điểm seed thật; câu trung tính khi Không; phân biệt trạng thái; chỉ một POST RULE_ONLY. Không yêu cầu duyệt lại. Không thay chữ ký BA/Risk/Security/Privacy hoặc merge approval.

Đầu lượt Docker xác nhận backend `advisory-shadow-qa` còn image `advisory-scenarios-qa-third-6b1ada9c`; PostgreSQL và SMS đang chạy. Không thay các stack khác. Lần build lại đúng Dockerfile đã qua metadata Docker Hub và hoàn thành với TLS giữ nguyên; không xác định được nguyên nhân lỗi TLS tạm thời của phiên trước. Image build đầu này chưa chứa các guard bổ sung trong lượt hiện tại nên không deploy image đó.

## 3. Thay đổi và kịch bản

- LocalQaSeed yêu cầu third-customer flag khi bật history; lookup đích lịch sử ràng buộc đúng owner.
- LocalQaHistoryFixture từ chối snapshot trên account đã có giao dịch hoặc số dư khác0; seed lặp kiểm thêm identity/shape của chín transfer cố định. Không sửa timestamp/số dư khi lặp đầy đủ.
- Thêm test với validator/writer audit thật để kiểm hash chain và rollback toàn fixture khi lỗi ở pha audit; giữ test stub để phân biệt mức bằng chứng.
- Thêm Deploy-AdvisoryQa.ps1: dùng DPAPI hiện có, kiểm project/volume/DB/CORS/image; chỉ compose up backend/sms --no-deps --no-build; kiểm PostgreSQL StartedAt không đổi. Không tạo DB, không lấy secret container.
- Test-AdvisoryQaAccess.ps1 -VerifyHistory: login/OTP thật hai actor lịch sử, C3/C4 draft1M và đối chứng dưới floor999.999; kiểm không đổi balance. Không tạo giao dịch.
- Copy-AdvisoryQaOtp.ps1 hỗ trợ hai actor lịch sử; không in secret.

## 4. Đối chiếu hoàn thành

| Hạng mục | Actual | Trạng thái |
|---|---|---|
| Docker TLS build đầu lượt | Exit0, không bỏ TLS; cần build lại sau guard mới | Đạt bước khôi phục build, chưa deploy |
| PowerShell parser | Deploy và Test-AdvisoryQaAccess parse OK | Pass |
| Fixture PostgreSQL/audit thật | `gradlew.bat test --tests '*LocalQaSeedPostgreSqlIntegrationTest' --console=plain`: BUILD SUCCESSFUL3m37s; XML15 tests,0fail/error/skip. Gồm audit thật, rollback sau hai append và flag guard | Pass; DB Testcontainers riêng |
| Lượt compile sau bỏ annotation thừa ở helper test | Cùng lệnh: BUILD SUCCESSFUL18s; test UP-TO-DATE, không tính là thêm15 lượt test | Pass compile |
| Image/source | Build Dockerfile hiện hành exit0;913 application class trong JAR khớp byte local compiled,0lệch. JAR SHA256 `d9bf442405aa7447a2440f9aab24880232f680a6d0c8bcb114c6b8426e0dba81` | Pass đối chiếu class; không thay source manifest toàn image |
| QA deploy | Deploy script exit0; image `sha256:004c43f9342633ec79b002a3222976055bb0416c1bca2344cb7cec3151ae6560`; PG StartedAt/volume không đổi. SMS restart riêng để load allowlist mới | Pass; giữ DB và credentials |
| QA API C3/C4 | `Test-AdvisoryQaAccess.ps1 -VerifyHistory`, exit0 lúc13:47:56:0016→0017/0018,1M trả WARNING/C3 và WARNING/C4; mỗi ca999.999 trả NO_WARNING/null/null | Pass API thật với password/OTP; không tạo transfer |
| QA DB integrity | Java source-launch `VerifyAdvisoryQaHistory.java` bằng credential DPAPI, read-only repeatable-read: full auditChain PASS,9fixture transfer/18ledger/9audit/0unbalanced | Pass runtime DB; probe không thay dữ liệu |
| SMS tests | `python -m unittest discover -s docker/qa -p test_sms.py`:2tests OK | Pass HTTP server cô lập; login lịch sử thật cũng nhận OTP |
| Browser sau sửa | qa-receiver thật trên localhost5173: C5 banner/question, Không có lời nhắc trung tính; confirm enabled trước đáp án; quay lại cùng draft không hỏi lại; đổi999.999 hiện NO_WARNING copy; đổi đích0011 tại1M hiện C1 banner-only, không giữ C5 | Pass subset browser DOM, không mock; chưa xác nhận chuyển tiền ở lượt này |
| Một POST mỗi review | Source/component run-02 chứng minh; lượt browser này không có network capture đếm POST | Chưa xác minh riêng ở browser |
| Browser C3/C4 | Sau user xác nhận “đã vào rồi”, DOM xác nhận qa-history-sender/nguồn0016. Khoảng13:54–13:55 ngày07/12:0017 tại1M hiện “Hãy đối chiếu tổng tiền và các khoản đã chuyển tới tài khoản này.”;0018 tại1M hiện “Hãy đối chiếu số tiền trong đợt chuyển này.”. Cả hai banner-only, không radio/câu hỏi, confirm enabled. Mỗi đích999.999 hiện câu NO_WARNING trung tính và bỏ banner cũ | Pass browser thật trước C3 deadline; chỉ review, không gửi transfer |

## 5. Tài liệu và review

Tiếp tục đồng bộ acceptance07, backend verification, fixture proposal và FE tracker theo kết quả cuối. Mô tả hai POST của các lượt trước là lịch sử bị supersede bởi quyết định07/12. UI review, owner review, PR và merge: chưa có phê duyệt mới.

## 6. Kết quả lần chạy

Đã build/deploy fixture và kiểm API C3/C4 cùng audit chain thật. Seed tại13:47:29.556511 ngày07/12, Asia/Bangkok. Với QA policy hiện tại và draft1M, C3 có hiệu lực tới14:03:29.556512 ngày07/12; C4 tới01:37:29.556512 ngày08/12. Đây là thời điểm lấy từ DB, không lấy restart để gia hạn. Sau thời hạn, response có thể chuyển case/không cảnh báo; không sửa timestamp để giữ ca.

Browser post-fix đã kiểm subset ở bảng, gồm C3/C4 positive và đối chứng dưới floor. User tự hoàn tất login lịch sử bằng password/OTP chính thức; agent không lấy secret vào model hoặc inject session. Trạng thái thiếu lịch sử/lỗi/feature-off chưa kiểm lại ở browser lượt này; không có network capture riêng đếm POST hoặc screenshot artifact mới. Không stage/commit/push/merge; SystemOne QA vẫn tắt, chưa nghiệm thu owner/production.
