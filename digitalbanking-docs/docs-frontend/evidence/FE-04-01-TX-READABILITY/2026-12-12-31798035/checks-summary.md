# Tóm tắt lệnh thực tế — 12/12/2026

Đây là bản tóm tắt từ output tool, không phải raw log.

- pnpm typecheck: exit0.
- pnpm lint: exit0 ở đầu và cuối (lượt giữa cleanup App có unused Link, đã sửa).
- pnpm api:check: exit0; generated types v1/v2 match.
- pnpm format:check: cuối exit0; trước đó V1CustomerDashboard/App cần format, đã sửa.
- pnpm test -- --maxWorkers=2: exit0,65file pass/2skip;464test pass/2skip,264.18s. Stderr JSDOM pseudo getComputedStyle và MSW unhandled của test fail-closed không làm test fail.
- pnpm build: cuối exit0,3570modules,12.64s; Zod annotation/chunk warning như output thực tế.
- node digitalbanking-docs/docs-frontend/evidence/FE-04-01-TX-READABILITY/2026-12-12-31798035/browser-check.cjs: exit0,9record1440/768/360; MSW list/home + stub detail, chưa BE thật.
- git diff --check: đạt trước khi bổ sung receipt cuối; chạy lại khi hoàn tất.

Source code nền317980356c22004fb369ea2d8fad19ae276eeab7 + working tree; không gán các test cho main chưa chứa thay đổi.
