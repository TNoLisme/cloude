# Phiếu chạy task DOC-ROOT-README / run-01

## 1. Định danh và đầu vào

| Trường | Giá trị |
|---|---|
| Ngày / người thực hiện | 2026-12-12, Asia/Bangkok; Codex |
| Task cha / con | DOC-ROOT-README — `digitalbanking-docs/docs-frontend/management/03-work-tracker.md` |
| FE SHA / working tree | Baseline `95862803`, branch `main` tại `origin/main`, working tree sạch trước lần này. Không commit/push. |
| BE SHA / môi trường | AWS CLI profile `default`; region `us-east-1`; CloudWatch AWS live read-only. Không gọi API ứng dụng hoặc DB. |
| Contract | Không sửa OpenAPI/API contract. |
| Mức chứng minh | CloudWatch metric thật + PNG; đối chiếu artifact k6 đã có; kiểm tra tĩnh Markdown, link ảnh và Notebook JSON. Không phải lần chạy k6/API/DB mới. |
| Nguồn đã đọc | `README.md` §6.3; `stress-test/stress_test_report.ipynb`; `stress-test/k6_read.js`, `k6_write_contention.js`, `collect_resources.sh`; `stress-test/raw/k6_read_summary.json`, `k6_write_summary.json`, `resources.csv`; `stress-test/evidence/2026-12-11-run-01.md`; DOC-ROOT-README run-14/run-15; FE tracker, lifecycle và task-run template. |
| Phạm vi được phép | Chat người dùng ngày 2026-12-12: “Xuất 3 ảnh PNG từ AWS CloudWatch vào `stress-test/plots/`, chạy `get-metric-statistics` trong `-PT12H`, chèn vào `README.md` mục 6.4, kiểm tra report khác nếu phù hợp; không chạy lại k6, không sửa code ứng dụng.” |

## 2. Kiểm tra sẵn sàng

| Phụ thuộc / câu hỏi | Căn cứ và ảnh hưởng | Quyết định người dùng, ngày và nguồn | Có được tiếp tục? |
|---|---|---|---|
| Region và CloudFront DistributionId | `aws configure get region` trả `us-east-1`; domain `d16vng0h5ovplr.cloudfront.net` ánh xạ DistributionId `EOZRJRJ6G47AZ`. | Đã nêu rõ trong yêu cầu chat 2026-12-12. | Có. |
| Diễn giải “CPU EC2 là bottleneck” | AWS `CPUUtilization` của instance đạt Max 20.72% trong cửa sổ; resource CSV ghi Docker aggregate CPU 96.60%, nhưng không lưu mode/host của sampler. Hai metric không tương đương và không đủ căn cứ gán số 96.60% cho instance AWS. | Yêu cầu báo cáo trong chat 2026-12-12; ghi nhận số liệu quan sát thực tế, không khẳng định vượt quá bằng chứng. | Có; báo cáo hotspot container là khả năng, chưa chứng minh EC2-wide bão hòa. |
| Liên hệ CloudFront với k6 | Script k6 mặc định dùng `127.0.0.1:8080`; raw summary không lưu `BASE_URL`. Không xác nhận được request k6 đi qua CloudFront. | Không có thêm thông tin target trong yêu cầu. | Có; ghi giới hạn tương quan, không gán request k6 cho CloudFront. |

## 3. Thay đổi và kịch bản

- Tạo `stress-test/plots/aws_ec2_cpu.png`, `aws_rds_metrics.png`, `aws_cloudfront_requests.png` bằng `get-metric-widget-image`; cả ba widget dùng `start=-PT12H`, `1000x450`, `period=60`, `stat=Maximum`. CloudFront dùng `Region=Global`, DistributionId `EOZRJRJ6G47AZ`, region `us-east-1`.
- Gọi `get-metric-statistics` cho EC2 CPU, RDS CPU/DatabaseConnections, CloudFront Requests/5xxErrorRate. Cửa sổ UTC: `2026-12-11T05:52:37Z`–`2026-12-11T17:52:37Z`; period 60 giây. Avg là trung bình các giá trị statistic `Average` trên datapoint được trả về; không điền 0 cho khoảng trống.
- Chèn mục `README.md` §6.4 sau §6.3, gồm ba ảnh và năm gạch đầu dòng; đồng bộ notebook bằng một Markdown cell độc lập, dùng đường dẫn ảnh tương đối `plots/`.
- Cập nhật trạng thái/link evidence cho DOC-ROOT-README trong tracker; vẫn giữ `Chờ review`.
- Không chạy k6, không gọi endpoint ứng dụng, không ghi vào AWS, không sửa code ứng dụng.

## 4. Đối chiếu hoàn thành

| Đầu ra / yêu cầu | Expected | Actual | Trạng thái | Evidence / command |
|---|---|---|---|---|
| CloudWatch target | Region và distribution đúng theo domain | `us-east-1`; `EOZRJRJ6G47AZ` cho `d16vng0h5ovplr.cloudfront.net`. | Pass | `aws configure get region`; `aws cloudfront list-distributions --query "DistributionList.Items[?DomainName=='d16vng0h5ovplr.cloudfront.net'].Id \| [0]" --output text` |
| EC2 `CPUUtilization` | Max/Avg trong 12 giờ | 144 datapoint; Max `20.72%` (timestamp `2026-12-11T17:25:00+07:00`); Avg `0.88%`. | Pass — CloudWatch | `aws cloudwatch get-metric-statistics`, `AWS/EC2`, dimension `InstanceId=i-0e9c67fd8effbd988`, period 60, `Maximum Average Sum SampleCount`. |
| RDS | CPU + connections Max/Avg | CPU: 720 datapoint, Max `7.41%`, Avg `3.90%`. Connections: 720 datapoint, Max `6`, Avg `5.01`. | Pass — CloudWatch | `AWS/RDS`, dimension `DBInstanceIdentifier=digitalbanking-demo-postgres`, period 60. |
| CloudFront | Requests + 5xx Max/Avg | Requests: 23 datapoint, Max `52`, Avg `3.58`. 5xxErrorRate: 23 datapoint, Max/Avg `0%`. | Pass — CloudWatch; 23 datapoint, không zero-fill | `AWS/CloudFront`, dimensions `DistributionId=EOZRJRJ6G47AZ`, `Region=Global`, region `us-east-1`, period 60. |
| So sánh với k6 hiện có | Không chạy lại k6; dùng đúng artifact | GET `634/634` 2xx, p95 `675.97 ms`; POST `123` gồm `76` status 429 + `47` 4xx khác, p95 `942.42 ms`; không có 5xx trong các tổng counter. `resources.csv`: Docker aggregate CPU Max `96.60%` lúc `2026-12-11T10:30:52Z`; DB active Max `1`, waiting `0`. | Pass — chỉ đọc artifact; target/mode không được ghi trong summary/CSV | `stress-test/raw/k6_read_summary.json`, `k6_write_summary.json`, `resources.csv`; không chạy k6. |
| PNG | Ba file PNG đúng kích thước | `file` nhận dạng cả ba là PNG `1000 x 450`, RGB, non-interlaced. | Pass | `file stress-test/plots/aws_ec2_cpu.png stress-test/plots/aws_rds_metrics.png stress-test/plots/aws_cloudfront_requests.png` |
| README/Notebook | Mục đúng vị trí, 5 bullet, ảnh tồn tại; notebook hợp lệ | Node validator xác nhận §6.4 nằm giữa §6.3 và §7, có 5 bullet/3 image embeds; targets tồn tại; Notebook JSON v4, CloudWatch cell và 3 image paths hợp lệ; fenced blocks README cân bằng. | Pass — kiểm tra tĩnh | `node --input-type=module` inline; `jq -e` notebook validation. |

## 5. Tài liệu và review

| Hạng mục | Kết quả / liên kết |
|---|---|
| README / report | `README.md` §6.4 và `stress-test/stress_test_report.ipynb` đã đồng bộ ảnh và nhận xét, giữ giới hạn bằng chứng CloudWatch/k6. |
| Tracker / GAP | DOC-ROOT-README vẫn `Chờ review`; liên kết phiếu này trong `digitalbanking-docs/docs-frontend/management/03-work-tracker.md`. Không đóng GAP hoặc task cha. |
| Review UI / tích hợp / PR | Không áp dụng; không commit/push/merge. |
| Readiness / xác nhận merge | Chưa có xác nhận merge; task tiếp tục chờ review. |

## 6. Kết quả lần chạy

Đã lấy và lưu ba ảnh CloudWatch cùng thống kê Max/Avg 12 giờ. RDS có CPU thấp và tối đa 6 kết nối trong các datapoint; CloudFront ghi 0% 5xx trên 23 datapoint có sẵn. EC2-wide CPU Max là 20.72%, trong khi `docker stats` artifact ghi 96.60% nhưng thiếu nguồn/mode sampler; báo cáo vì vậy chỉ nêu khả năng hotspot ở container, không kết luận EC2 instance bão hòa. K6 summary không lưu `BASE_URL`, nên CloudFront không được coi là tuyến nhận tải đã xác minh. PNG, README và Notebook tĩnh đạt kiểm tra nêu trên. Không chạy k6/API/DB và không sửa code ứng dụng. DOC-ROOT-README vẫn `Chờ review`.
