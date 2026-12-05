# Hướng dẫn chạy task audit

## 1. Ghim bản chạy và xác định hành vi kỳ vọng

1. Ghi task ID, run ID, thời gian theo `Asia/Ho_Chi_Minh`, FE SHA, BE SHA hoặc image digest, working tree, OpenAPI `info.version` và hash YAML. Nếu chạy từ working tree có thay đổi, ghi phần thay đổi và bản thực sự đã build.
2. Lấy danh sách phải kiểm từ BRD/SRS qua [ma trận](TRACEABILITY.md), kể cả luồng thiếu trên bản chạy. Ghi `BR/BP/UC/FR/AC/NFR/FET` liên quan, mức Must/Should và kỳ vọng từ thiết kế đã chốt. Sau đó đối chiếu màn hình, operationId, vai trò, quyền sở hữu, dữ liệu và hậu điều kiện. Dùng [Modules contract](<../docs-common/design/05. Modules contract.md>) khi kiểm side effect qua module.
3. Tạo [phiếu chạy](templates/task-run.md) trước khi thử ca đầu tiên. Khi nguồn thiếu hoặc mâu thuẫn, ghi câu hỏi cụ thể, đoạn nguồn, owner và ca bị ảnh hưởng. Để ca phụ thuộc ở `Blocked` và tiếp tục ca có kỳ vọng rõ. Quyết định mới ghi đúng nội dung, ngày và nguồn chat theo AGENTS.md.

## 2. Chuẩn bị QA

- Dùng [QA backend local](../docs-backend/deployment/qa-backend-local.md) và [local guide FE](../docs-frontend/guides/01-local-development.md). Từ repo backend, dùng Compose QA với PostgreSQL và mailbox synthetic. Từ repo frontend, dùng `pnpm dev:api`, `VITE_ENABLE_MOCKS=false`, `VITE_API_BASE_URL=/api/v1` và `API_PROXY_TARGET` trỏ BE QA được giao. Giữ hostname/origin trong cấu hình BE và quy tắc cookie/CSRF của bản chạy.
- Dùng các actor QA từ guide và thêm fixture tổng hợp qua cơ chế seed/test đã có cho từng ca. Ghi ID fixture và giả định dữ liệu. Nếu thiếu fixture cần thiết hoặc thiếu quyền chạy, ghi Blocked cùng đầu vào cần bàn giao.
- Cho mỗi lượt có ghi dữ liệu, dùng Compose project, DB, mailbox, port và fixture riêng, hoặc môi trường QA biệt lập đã được người giao việc phân cho lượt đó. Ghi seed, migration và cách reset. Smoke BE có thao tác ghi. Luồng load/fault chạy trong môi trường QA riêng thích hợp với runner sẵn có.
- Chứng minh API mode từ một request do browser phát và response từ BE QA cùng correlation hoặc log đã lọc. Mock/preview có thể hỗ trợ rà thiếu sót. Ghi mức bằng chứng tương ứng, E2E chỉ đạt với runtime thật.
- Tái sử dụng `qa-api-smoke.py`, `qa-m5-contract.mjs`, `qa-m6-audit-export.mjs`, bộ kiểm thử BE và kịch bản browser đã lưu khi phù hợp với revision. Đọc điều kiện chạy của script trước khi dùng và ghi lệnh, phiên bản, exit code thực tế.

## 3. Thực hiện và lưu bằng chứng

1. Soát chức năng trên entry point thật. Ghi có/thiếu route và hành động FE, operation BE, trạng thái được hỗ trợ và phạm vi đã chốt. Kiểm luồng chính, nhánh từ chối và hậu điều kiện trong task. Chạy browser bằng Playwright hoặc browser QA được cấp, dùng session riêng theo từng actor.
2. Chụp PNG trực tiếp **từ lượt chạy** ở các mốc thấy được trên UI. Mỗi ca browser lưu ảnh trạng thái kết quả hoặc lỗi có ý nghĩa. Với ca nhiều bước như login, transfer, approve, chụp thêm mốc chuyển trạng thái được yêu cầu trong task. Ưu tiên ảnh màn kiểm tra trước và thành quả sau khi gửi. Loại thông tin nhạy cảm khỏi vùng chụp hoặc che trước khi lưu bản chia sẻ. Ảnh không chứa mật khẩu, OTP, cookie, CSRF, khóa idempotency thô, dữ liệu cá nhân thật hoặc secret.
3. Lưu bằng chứng API cùng ca browser bằng method/path, status, Problem code, correlation ID và field cần đối chiếu. Ghi việc cùng key/body bằng kết quả so sánh tại chỗ hoặc hash phù hợp, không đưa key/body nhạy cảm vào artifact. Tránh lưu HAR thô. Với ghi tiền, audit hoặc approval, đính kèm test report/đối soát QA thể hiện hậu điều kiện và khóa cùng reference/correlation đã lọc.
4. Nếu browser hoặc công cụ chụp không khả dụng, ghi bước đã tới, lỗi công cụ và phần còn thiếu. Bằng chứng HTTP/BE vẫn được ghi, phần browser giữ `Blocked`. Ca nội bộ BE ghi `Browser: không áp dụng` kèm nguồn và dùng test report/log thay cho ảnh. Giữ thất bại khi rerun bằng một run ID mới.
5. Audit chỉ ghi nhận hiện trạng, chạy các phép kiểm QA và lưu evidence. Khi phát hiện thiếu code hoặc lỗi, ghi bước tái lập, hậu quả và owner. Thay đổi nghiệp vụ, contract hoặc code thuộc task sửa sau khi được giao và theo [vòng đời task FE](../docs-frontend/guides/03-task-execution-lifecycle.md) nếu có liên quan.

## 4. Kết luận từng ca

| Trạng thái | Điều kiện |
|---|---|
| Pass | Đã chạy đúng mức chứng minh, hành vi và hậu điều kiện đạt |
| Fail | Đã quan sát sai kỳ vọng hoặc yêu cầu BRD/SRS đã rõ bị thiếu trên bản đang xét. Đánh dấu `Thiếu chức năng`, `Lỗi tích hợp` hoặc `Lỗi nghiệp vụ` với lớp phát hiện và bằng chứng. Luồng FE đã được yêu cầu nhưng chỉ có mock thì ghi thiếu kết nối FE |
| Blocked | Thiếu đầu vào QA, công cụ, quyền truy cập hoặc quyết định nghiệp vụ. Ghi điều kiện mở lại và người phụ trách |
| Chưa chạy | Ca đã xác định nhưng chưa thực hiện. Ghi lý do nếu công việc dừng ở đây |
| Ngoài phạm vi / Hoãn | Có nguồn phạm vi hoặc quyết định của owner. Ghi nguyên căn cứ, phạm vi, ngày và điều kiện mở lại |

Kết luận theo kỳ vọng đã chốt. Ví dụ BE chạy qua HTTP nhưng UI chưa có action thì ghi bằng chứng BE riêng và trạng thái FE theo contract/phạm vi. Luồng có browser, API và hậu điều kiện đều đạt mới xác nhận hoạt động E2E. Với job chỉ chạy nội bộ, dùng mức kiểm chứng đã định trong task.

## 5. Gói bàn giao để người dùng review

- Khi chạy cả nhóm, lưu một phiếu ở `evidence/group-<số>/<RUN-ID>/run.md` với trạng thái từng task. Lượt giao riêng một task dùng `evidence/<TASK-ID>/<RUN-ID>/`. Dùng ngày giờ và SHA ngắn cho `RUN-ID`, thêm hậu tố agent khi cần tránh đè. Link từ phiếu tới ảnh, kết quả API và report đã lọc.
- Kết thúc bằng link phiếu, các ca Pass/Fail/Blocked/Chưa chạy, phạm vi cần review và điều kiện mở lại. Agent có thể hoàn thành lượt audit sau khi lưu phát hiện và điều kiện chạy lại cho các ca bị chặn.
- Đối chiếu mức độ theo [Test plan chung](<../docs-common/09. Test plan.md>) §9 và điều kiện [FE-TEST-03](../docs-frontend/standards/05-testing-and-acceptance.md) khi đánh giá nghiệm thu. Trạng thái review/duyệt có nguồn xác nhận thực tế.

## GO-LIVE 05/12/2026 — môi trường runner và bằng chứng cuối

Ứng dụng được ghim bằng application-source-manifest (bao gồm cả test/build/OpenAPI), QA bằng manifest riêng; mọi probe cuối phải dùng cùng JAR SHA256. Không lấy full gate cũ hoặc kết quả incremental làm bằng chứng release mới. Nếu chỉ sửa oracle/capture của QA sau freeze ứng dụng, giữ manifest QA cũ, commit thay đổi QA, ghi manifest mới và kiểm lại runner bị ảnh hưởng; không sửa application source/JAR rồi tiếp tục nhận các gate trước đó.

VP-09 dùng Python3.12 và `requests`; tránh dùng Python hệ thống thiếu dependency hoặc cài vào môi trường global. Tạo venv ngoài repo, cài exact versions từ `evidence/GO-LIVE/2026-12-05-163222/qa-python-tools.txt`, đặt bin của venv trước Python hệ thống trong PATH của riêng lệnh chạy. Danh sách này là tooling QA, không phải dependency ứng dụng. JDK21, Node22/pnpm10, Docker và Playwright/axe theo README từng runner vẫn cần được cài sẵn.

Trên macOS, có thể bọc pipeline dài bằng `caffeinate -i <lệnh QA>` để ngăn idle sleep trong vòng đời lệnh, không sửa power settings lâu dài. Nếu host ngủ làm session hết hạn/timers bị gián đoạn, giữ lượt Fail và power/HTTP timestamp đã sanitize, rồi chạy mới từ đầu với assertion/session/lease/scheduler cũ. Không nới TTL/timeout, tự login lại giữa replay hoặc patch dữ liệu để biến lỗi môi trường thành Pass.

Chỉ chạy một stack dùng fixed ports tại một thời điểm; lượt20RPS600s chạy sau các workload kiểm thử khác. Giữ metric/counter, observed HTTP code và đối soát sau tải. Kiểm C1/C2/C3 tại Audit/DB và invariants tiền ở write-owner, không suy từ HTTP status đơn thuần. Mock provider thiếu chỉ ở kiểm thử module độc lập theo Modules contract; E2E dùng provider thật với dữ liệu synthetic.

Native200% dùng Chrome tabs zoom API trên profile/tab QA riêng. Ảnh Playwright có thể bị cắt do clip CSSpx ở mức zoom này; kiểm media query/bounding box và dùng stable unclipped CDP surface để review ảnh. Chờ finite animation kết thúc/opacity1 trước capture/axe; không bỏ rule hoặc patch DOM. Incomplete phải được phân loại rõ, không gọi0violations là whole-WCAG/human sign-off.

Raw log/config/OTP/cookie/key ở private state ngoài Git. Gói công khai chỉ chứa quan sát/ảnh synthetic, JUnit đã sanitize, manifest/hash, matrix và validator. Cleanup đúng project task; giữ volume QA và không prune tài nguyên khác. Chỉ commit/push theo quyền hiện hành trong chat; chỉ đạo mới “commit đi tôi tự push” có ưu tiên hơn yêu cầu push cũ.
