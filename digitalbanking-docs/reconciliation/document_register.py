#!/usr/bin/env python3
"""Classify every versioned documentation file at the frozen baseline; never rewrite evidence."""
from pathlib import Path
from collections import Counter
from urllib.parse import quote
import argparse
import hashlib
import json
import os
import subprocess

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[1]
BASELINE = 'bea52f66'
EXTENSIONS = {'.md', '.html', '.svg', '.pdf', '.ipynb', '.png', '.csv'}


def files():
    return subprocess.check_output(['git', 'ls-tree', '-r', '--name-only', BASELINE], cwd=ROOT, text=True).splitlines()


def classify(path, current):
    if path.startswith('digitalbanking-frontend/') or path.startswith('digitalbanking-docs/docs-frontend/'):
        return 'FE — ngoài phạm vi', 'Giữ nguyên byte theo chỉ đạo'
    if path in {'digitalbanking-docs/docs-common/07a. API contracts v2.md', 'digitalbanking-docs/openapi/digital-banking-v2.yaml'}:
        return 'FE/mock v2 — ngoài phạm vi', 'Không có BE runtime /api/v2; giữ nguyên'
    if path == 'AGENTS.md':
        return 'Chỉ dẫn làm việc', 'Giữ nguyên; không đổi quy trình bằng task docs'
    if path in current or path == 'digitalbanking-docs/openapi/digital-banking-v1.yaml':
        return 'Hiện hành', 'Nội dung cập nhật/đối chiếu source; không tự nghiệm thu'
    if path.startswith('digitalbanking-docs/integration-e2e-audit/') or '/evidence/' in path or path.endswith('.ipynb') or path.endswith('.png'):
        return 'Evidence/artifact lịch sử', 'Giữ nguyên nội dung/hash/ảnh/output; chỉ có giá trị theo lần gốc'
    if path.startswith('digitalbanking-docs/docs-references/') or path.endswith('Requirement Common.md'):
        return 'Tham khảo/đề bài gốc', 'Không biến yêu cầu/kiến thức ngoài thành tính năng đã có'
    return 'Thiết kế/task/kế hoạch lịch sử', 'Có chỉ dẫn tới bản hiện hành; body gốc giữ theo thời điểm'


def document_files():
    return [p for p in files() if (Path(p).suffix in EXTENSIONS and not p.startswith('.github/'))
            or p.startswith('digitalbanking-docs/openapi/') and p.endswith('.yaml')]


def render():
    current = set(json.loads((HERE / 'current-documents.json').read_text()))
    rows = [(p, *classify(p, current)) for p in document_files()]
    counts = Counter(category for _, category, _ in rows)
    out = '# Danh mục đối chiếu toàn bộ tài liệu\n\n'
    out += f'Nguồn danh mục: `git ls-tree -r {BASELINE}`. Ngày12/12/2026. Bao gồm Markdown/HTML/SVG/PDF/notebook/ảnh/CSV được Git theo dõi và YAML OpenAPI; runtime config/workflows không bị coi là docs để sửa. Untracked presentation/HTML của người dùng được bảo toàn, không nhập baseline.\n\n'
    out += '“Lịch sử” nghĩa là giữ ngày/commit/kết quả thực tế, không áp blocker hay phương án cũ vào main. Evidence/raw/notebook/ảnh được giữ byte; không sửa output để làm khớp báo cáo mới. Current-state và các trang hiện hành là mô tả as-built. FE được liệt kê để chứng minh scope loại trừ, không rà/sửa nội dung FE. File mới của lượt đồng bộ nằm trong current-documents và reconciliation, không giả có từ baseline.\n\n'
    out += '| Phân loại | Số file baseline |\n|---|---:|\n'
    for category, count in counts.items():
        out += f'| {category} | {count} |\n'
    out += '\n| Tài liệu | Phân loại | Xử lý |\n|---|---|---|\n'
    for path, category, action in rows:
        target = quote(os.path.relpath(ROOT / path, HERE), safe='/.-_')
        out += f'| [{path}]({target}) | {category} | {action} |\n'
    return out


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--check', action='store_true')
    args = parser.parse_args()
    out = render()
    path = HERE / 'document-register.md'
    if args.check:
        if not path.exists() or path.read_text() != out:
            raise SystemExit('Document register drift')
    else:
        path.write_text(out)
    print(('Checked' if args.check else 'Generated') + ' document register')


if __name__ == '__main__':
    main()
