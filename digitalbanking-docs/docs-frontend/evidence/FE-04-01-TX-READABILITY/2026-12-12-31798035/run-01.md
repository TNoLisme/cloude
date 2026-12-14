# Phiếu chạy FE-04-01-TX-READABILITY / run-01

## 1. Định danh và đầu vào

| Trường | Giá trị |
|---|---|
| Ngày / người thực hiện | 12/12/2026 Asia/Bangkok / Codex |
| Task cha / con | FE-04-01 / FE-04-01-TX-READABILITY; shared back actions |
| FE SHA / working tree | 317980356c22004fb369ea2d8fad19ae276eeab7, source release khớp main d43fa690; dirty ban đầu chỉ receipt/tracker release trước, cache untracked giữ nguyên |
| BE / Contract | Không sửa BE; OpenAPI1.10.0, listTransactions/getTransaction |
| Mức chứng minh | Source/UI mock, chưa chạy checks khi mở phiếu |
| Nguồn đã đọc | FE README/tracker/roadmap/lifecycle/template; FE04; FE UI/data/security/testing; CUST-TX/HISTORY/HOME và shared layout/icon/foundations; common07 §8.4/direction/time/masking, security04, modules05, YAML transaction schemas |
| Phạm vi được phép | Chat12/12 và ảnh người dùng: thiết kế lại thông tin giao dịch dễ đọc, bỏ trạng thái, đổi Tạo lúc thành Thời gian giao dịch, bỏ dòng Chiều giao dịch; tiền đến + xanh, tiền đi − đỏ, áp tương tự các vùng tiền vào/ra; các nơi quay lại có icon và nền rõ |

## 2. Kiểm tra sẵn sàng

Chốt trực tiếp của người dùng thay lựa chọn giữ status/detail trong chat10/12, chỉ bỏ status và dòng direction trên customer transaction detail trong ảnh. Danh sách/staff vẫn giữ trạng thái hoạt động. common07 §8.4 xác định INTERNAL là customer cả nguồn và đích: giữ trung tính/không dấu, không tự chọn chiều. Thời gian giao dịch là nhãn UI cho createdAt hiện có, không ngầm đổi sang completedAt hoặc đổi query/timezone. API/ownership/masking không đổi. Nút back giữ destination/callback/disabled, chỉ đổi trình bày. Không có dependency/module mới.

## 3. Thay đổi và kịch bản

TransactionAmount dùng Money formatter string/BigInt có sẵn, dấu +/− và token success/error, INTERNAL/unknown trung tính. Customer history list/detail/recent, home và staff transactions dùng cùng component khi API có direction. Số dư/hạn mức/review/pending/failed receipt không suy diễn là dòng tiền hoàn tất. BackButton/BackLink có arrow-left ẩn với screen reader và chữ cũ, nền xanh nhạt, focus/hover/min44px; áp các entry quay lại customer/staff/auth/preview hiện có. Detail card có amount/time hero và dl grid nhãn trên/giá trị dưới, mobile một cột, wrap chuỗi dài.

Ghi đúng trình tự: phiếu này được tạo sau đợt chỉnh source đầu tiên, chưa có checks/browser tại thời điểm tạo; thiếu sót mở phiếu trước sửa đã được ghi, không tạo mốc bằng chứng giả. Script edit đầu tiên lỗi MODULE_NOT_FOUND do đường dẫn relative .tmp; đã sửa require và chạy thành công.

## 4. Đối chiếu hoàn thành

Checks/browser đang chạy; kết quả thực tế bổ sung sau. Dự kiến lint/type/API/format/build, hồi quy component history/home/staff và browser1440/768/360 với dữ liệu MSW tổng hợp. Không thêm endpoint/handler để chốt nghiệp vụ.

## 5. Tài liệu và review

Đồng bộ feature04, design CUST-TX/HISTORY/HOME/STAFF-TX, shared navigation/foundations, standards UI, local guide và DECISIONS/tracker. Các màn dùng shared back kế thừa component, không đổi flow. Chờ người dùng review UI; không API hosted/owner sign-off/FE-TEST-03 hoặc push/merge mới.

## 6. Kết quả lần chạy

Đang làm; chưa ghi đạt khi chưa kiểm chứng.

## Kết quả thực tế cuối lượt

Node22.14.0/pnpm10.34.9 Windows; kiểm source dirty nền31798035, không commit/push/deploy trong lượt này. Lint/typecheck/API v1/v2/format/build đạt, pnpm test -- --maxWorkers=2 đạt65file/464tests,2opt-in skip,0fail trong264.18s. Đây là full hồi quy trước tinh chỉnh CSS số tiền dài/disabled và đổi wrapper403 thành một BackLink thay link bọc button; sau các chỉnh nhỏ đó đã chạy lại lint/format/build (bao gồm tsc) và browser, không lặp full suite khi không đổi nghiệp vụ. Build cuối12.64s, có cảnh báo dependency Zod PURE annotation và chunk>500kB, không lỗi build.

Browser Chrome headless Playwright với MSW dev v1 và fetch-stub riêng cho GET detail:1440/768/360 đều đạt debit−đỏ,credit+xanh,internal trung tính; customer detail không status/chiều/Tạo lúc, nhãn Thời gian giao dịch dùng createdAt; filter/page back giữ; nút có arrow/nền xanh/focus/Enter, home cả2chiều, account back, dữ liệu lớn có fraction. Không page overflow và không pageerror ở luồng chính. Kết quả/Chrome version tại browser-result.json; ảnh detail-debit/credit/internal theo viewport; browser-check.cjs tái lập từ repo root dùng .tmp/ai-v4-tools Playwright hiện có. Số tiền rất dài được giảm cỡ chữ riêng, giữ cùng một dòng để không tách nhóm chữ số.

Các lỗi đã gặp/khắc phục: pnpm prettier ban đầu gọi ở repo root không có package; lần đầu format báo V1CustomerDashboard, đã format; browser đầu thiếu v1 detail handler nên timeout (không gọi BE), chuyển sang response stub đúng contract; một assertion đếm icon trước mount đã thêm waitFor; cleanup link wrapper403 để lại import Link không dùng/format App, đã loại và chạy lại gates đạt. Không che kết quả fail ban đầu bằng success tổng.

| Đầu ra | Kết quả | Bằng chứng |
|---|---|---|
| FET-08 detail/read-only/back/filter | Pass UI/mock phạm vi đã chạy | browser-result.json; suite history/dashboard/preview/staff trong464test |
| Money chính xác/CREDIT/DEBIT/INTERNAL | Pass UI/mock, phần lẻ.25 giữ nguyên | browser screenshot và shared formatter không sửa |
| FET-14 desktop/tablet/mobile/keyboard | Pass subset1440/768/360, không thay browser matrix acceptance | browser-check.cjs và screenshots |
| Lint/type/API/format/build | Pass | Lệnh thực tế trong checks-summary.md |
| Hosted BE/browser/owner/human review | Chưa chạy/chưa duyệt | Không đổi BE/contract hoặc ghi FE-TEST-03 đạt |

Đã cập nhật DECISIONS, feature04, standards UI, shared foundations/navigation/icons, design các màn liên quan, local guide và tracker. Trạng thái Chờ review UI/mock. Working tree có source/docs/evidence task này cùng receipt release trước; cache .tmp/.pnpm-store/backend-bin giữ ngoài source, không stage/commit/push/merge.
