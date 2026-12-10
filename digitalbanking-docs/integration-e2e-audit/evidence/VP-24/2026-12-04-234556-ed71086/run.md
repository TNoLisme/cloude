# VP-24 · D4 qua HTTPS và diễn tập restore

Baseline `audit-E2E@ed71086`, worktree sạch khi bắt đầu. 04/12/2026 23:45 +07:00. Áp dụng AGENTS, VP-24, Security §10.2, Deployment §§5/8/10, Test plan, Common readiness và audit nhóm 07. Phạm vi SEC-CHK-01–08, D4, RTO/RPO và DVT liên quan. Môi trường local cô lập theo topology demo với Nginx TLS, SPA đóng gói, Spring profile demo và PostgreSQL 16. Cổng loopback HTTPS 18443/HTTP 18089. Dữ liệu tổng hợp, secret riêng cho lượt chạy. Phần scope còn phụ thuộc theo VP-23A–G.
