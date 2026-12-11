#!/usr/bin/env python3
"""Render source inventories. Requires Python 3.11+ and PyYAML; --check never writes."""
from pathlib import Path
from collections import defaultdict
import argparse
import hashlib
import json
import os
import re
import subprocess
from urllib.parse import quote

import yaml

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[1]
JAVA = ROOT / 'digitalbanking-backend/src/main/java'
RES = ROOT / 'digitalbanking-backend/src/main/resources'


def link(path, label=None):
    path = Path(path)
    return f'[{label or path.name}]({quote(os.path.relpath(path, HERE), safe="/.-_")})'


def cell(value):
    return str(value if value is not None else '—').replace('|', '&#124;').replace('\n', ' ')


def table(headers, rows):
    return '| ' + ' | '.join(headers) + ' |\n|' + '|'.join('---' for _ in headers) + '|\n' + ''.join(
        '| ' + ' | '.join(cell(c) for c in row) + ' |\n' for row in rows)


def header(title, source):
    return f'# {title}\n\n> Sinh từ source main `9c52b055`, ngày 12/12/2026. Nguồn: {source}.\n> Tái tạo: `python3 digitalbanking-docs/reconciliation/generate_inventories.py`; kiểm tra: thêm `--check`.\n\n'


def operations(spec):
    return [(path, method, op) for path, item in spec['paths'].items()
            for method, op in item.items() if method in {'get', 'post', 'put', 'patch', 'delete', 'options', 'head', 'trace'}]


def api():
    path = ROOT / 'digitalbanking-docs/openapi/digital-banking-v1.yaml'
    spec = yaml.safe_load(path.read_text())
    ops = operations(spec)
    out = header('Danh mục API v1 hiện hành', link(path))
    out += f'OpenAPI **{spec["openapi"]}**, contract **{spec["info"]["version"]}**, **{len(ops)} operations**. Base path `/api/v1`. YAML là schema máy đọc được đóng gói vào JAR; inventory không thay DTO/controller hoặc tạo thêm route.\n\n'
    out += table(['Method', 'Path (sau /api/v1)', 'operationId', 'Tag', 'HTTP được khai báo'],
                 [(m.upper(), f'`{p}`', o['operationId'], ', '.join(o.get('tags', [])), ', '.join(map(str, o['responses']))) for p, m, o in ops])
    out += '\n## Chi tiết operation\n\nMô tả/status dưới đây là contract được quảng bá. Chức năng tắt theo cấu hình hoặc legacy passcode không trở thành khả dụng chỉ vì có success schema; xem current-state và controller. Unknown field được HTTP mapper từ chối.\n\n'
    def resolve(obj):
        if isinstance(obj, dict) and '$ref' in obj:
            result = spec
            for key in obj['$ref'][2:].split('/'):
                result = result[key]
            return result
        return obj
    def schema(obj):
        if '$ref' in obj:
            return obj['$ref'].split('/')[-1]
        return obj.get('type', 'inline')
    for p, m, o in ops:
        out += f'### {o["operationId"]}\n\n`{m.upper()} /api/v1{p}` — {o.get("summary", "")}\n\n'
        params = [resolve(x) for x in spec['paths'][p].get('parameters', []) + o.get('parameters', [])]
        if params:
            out += table(['Tham số', 'Vị trí', 'Bắt buộc', 'Schema'], [(x['name'], x['in'], x.get('required', False), schema(x.get('schema', {}))) for x in params]) + '\n'
        if 'requestBody' in o:
            body = resolve(o['requestBody'])
            out += 'Request: ' + ', '.join(f'`{mime}` → `{schema(v.get("schema", {}))}`' for mime, v in body.get('content', {}).items()) + '.\n\n'
        out += table(['HTTP', 'Schema response'], [(str(status), ', '.join(schema(v.get('schema', {})) for v in resolve(response).get('content', {}).values()) or 'không body') for status, response in o['responses'].items()]) + '\n'
        out += 'Security: `' + json.dumps(o.get('security', spec.get('security', [])), ensure_ascii=False) + '`.\n\n'
    codes = spec['components']['schemas']['ErrorCode']['enum']
    out += f'## ErrorCode ({len(codes)})\n\n' + ', '.join(f'`{c}`' for c in codes) + '.\n'
    return out


def database():
    data = json.loads((HERE / 'evidence/schema.json').read_text())
    tables = [r for r in data['relations'] if r['kind'] == 'r']
    views = [r for r in data['relations'] if r['kind'] == 'v']
    out = header('Schema PostgreSQL hiện hành', 'V1–V40; snapshot catalog PostgreSQL 16 tại evidence/schema.json')
    out += f'**{len(tables)} bảng nghiệp vụ/hỗ trợ, {len(views)} view** trong schema `banking`. Không tính `flyway_schema_history`. Snapshot được dựng bằng SQL theo thứ tự version trên DB disposable; không lấy schema thiết kế cũ hoặc candidate SQL ngoài migration path.\n\n'
    migrations = sorted((RES / 'db/migration').glob('V*.sql'), key=lambda p: int(re.match(r'V(\d+)', p.name)[1]))
    out += '## Migration\n\n' + table(['Version', 'Source', 'SHA-256'], [(re.match(r'V(\d+)', p.name)[1], link(p), hashlib.sha256(p.read_bytes()).hexdigest()) for p in migrations])
    for relation in data['relations']:
        name = relation['name']
        out += f'\n## {name}' + (' (view)' if relation['kind'] == 'v' else '') + '\n\n'
        out += table(['Cột', 'Kiểu PostgreSQL', 'Nullable', 'Default'], [(c['column_name'], c['full_type'], c['is_nullable'], f'`{c["column_default"]}`' if c['column_default'] else '—') for c in data['columns'] if c['table_name'] == name])
        if relation['kind'] == 'v':
            out += '\n```sql\n' + relation['definition'].strip() + '\n```\n'
        constraints = [c for c in data['constraints'] if c['table_name'] == name]
        if constraints:
            out += '\n' + table(['Constraint', 'Loại (p/u/f/c)', 'Định nghĩa'], [(c['conname'], c['contype'], f'`{c["definition"]}`') for c in constraints])
        indexes = [i for i in data['indexes'] if i['tablename'] == name]
        if indexes:
            out += '\n' + table(['Index', 'Định nghĩa'], [(i['indexname'], f'`{i["indexdef"]}`') for i in indexes])
    return out


def configuration():
    out = header('Cấu hình theo source', link(RES / 'application.yml'))
    out += 'Giá trị là mặc định khai báo, không phải giá trị đang chạy trên cloud. Secret mặc định rỗng phải được cấp từ môi trường. Không đưa giá trị secret triển khai vào inventory. Compose chỉ truyền những biến được liệt kê trong `environment`; biến có trong application.yml chưa chắc đã được Compose forward. `app.jobs.*` là cấu hình khai báo, chỉ coi job đã hoạt động khi có bean/scheduler tương ứng.\n\n'
    for name in ['application.yml', 'application-local.yml', 'application-demo.yml', 'application-test.yml']:
        path = RES / name
        data = yaml.safe_load(path.read_text())
        rows = []
        def walk(value, prefix=''):
            if isinstance(value, dict):
                for k, v in value.items():
                    walk(v, (prefix + '.' if prefix else '') + str(k))
            else:
                # Never duplicate even development key/password material into new docs.
                secret = any(s in prefix.lower() for s in ['password', 'aes-key-base64', 'hmac-key-base64', 'api-key'])
                rendered = json.dumps(value, ensure_ascii=False)
                if secret:
                    rendered = '(secret; xem tên biến, không sao chép giá trị)'
                envs = re.findall(r'\$\{([A-Z][A-Z0-9_]*)', str(value))
                rows.append((f'`{prefix}`', ', '.join(f'`{e}`' for e in envs) or '—', rendered))
        walk(data)
        out += f'## {name}\n\n' + table(['Property', 'Biến môi trường', 'Mặc định/khai báo'], rows) + '\n'
    out += '## Property kích hoạt trực tiếp trong Java\n\nBao gồm module flag và archive, có thể không xuất hiện trong application.yml. Giá trị `matchIfMissing=true` chỉ áp dụng điều kiện ghi tại bean đó.\n\n'
    rows = []
    for p in sorted(JAVA.rglob('*.java')):
        t = p.read_text()
        matches = re.findall(r'@(?:[\w.]+\.)?ConditionalOnProperty\s*\((.*?)\)', t, re.S)
        values = re.findall(r'@Value\("([^"\n]+)"\)', t)
        for x in matches + values:
            rows.append((link(p), '`' + ' '.join(x.split()) + '`'))
    out += table(['Source', 'Điều kiện/property'], rows)
    compose = yaml.safe_load((ROOT / 'digitalbanking-backend/compose.yaml').read_text())
    out += '\n## Biến được Compose local truyền vào backend\n\n' + ', '.join('`' + k + '`' for k in compose['services']['backend']['environment']) + '.\n\n'
    out += 'Compose local forward budget/timeout; enable/URL/key/model/scenario cần override Compose có `environment` tương ứng hoặc chạy JAR với cấu hình môi trường. Không chỉ thêm biến vào shell/.env rồi suy rằng nó đã vào container.\n'
    return out


def modules():
    out = header('Giao tiếp module theo source', 'Java imports và provider API trong src/main/java')
    out += '11 domain package hiện hành: account, admin, audit, customer, fraud, identity, ledger, limit, notification, recipient, transfer. `common` cung cấp nền tảng; `bootstrap` là composition. Danh sách “11 module” cũ tính common nhưng chưa có recipient là kế hoạch lịch sử. `transfercandidate` vẫn là package runtime được import tường minh; tên candidate không có nghĩa là chưa ghép.\n\n'
    sources = {p: p.read_text() for p in JAVA.rglob('*.java')}
    for module in sorted(p for p in (JAVA / 'com/simulatedbank/banking').iterdir() if p.is_dir()):
        if module.name == 'bootstrap':
            continue
        out += f'## {module.name}\n\n'
        apis = sorted((module / 'api').glob('*.java'))
        if not apis:
            out += 'Không có package `.api` provider công khai tại mốc này; xem adapter/application của module.\n\n'
        for p in apis:
            qualified = '.'.join(p.relative_to(JAVA).with_suffix('').parts)
            consumers = [q for q, t in sources.items() if q != p and f'import {qualified}' in t]
            # Wildcard imports are grouped separately: do not imply every type is consumed.
            out += f'### {p.stem}\n\n{link(p)}\n\n'
            signatures = re.findall(r'^\s*(?:public\s+)?(?:default\s+)?[\w<>?,.\[\] ]+\s+\w+\([^;{{}}]*\)(?:\s+throws\s+[^;{{}}]+)?\s*;', p.read_text(), re.M)
            if signatures:
                out += '```java\n' + '\n'.join(' '.join(s.split()) for s in signatures) + '\n```\n\n'
            out += 'Import tường minh: ' + (', '.join(link(q) for q in consumers) or 'không có ngoài file khai báo') + '.\n\n'
        wildcard = [q for q, t in sources.items() if f'import com.simulatedbank.banking.{module.name}.api.*;' in t]
        if wildcard:
            out += 'Consumer dùng wildcard (cần đọc body để xác định type thực dùng): ' + ', '.join(link(q) for q in wildcard) + '.\n\n'
    out += '## Runtime controllers\n\n' + table(['Source', 'Mapping annotations'], [
        (link(p), '<br>'.join('`' + ' '.join(x.split()) + '`' for x in re.findall(r'@(?:Request|Get|Post|Put|Patch|Delete)Mapping[^\n]*', t)))
        for p, t in sources.items() if '@RestController' in t and 'GlobalExceptionHandler' not in p.name])
    return out


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--check', action='store_true')
    args = parser.parse_args()
    outputs = {'api-inventory.md': api(), 'database-inventory.md': database(),
               'configuration-inventory.md': configuration(), 'module-inventory.md': modules()}
    mismatches = []
    for name, text in outputs.items():
        path = HERE / name
        if args.check:
            if not path.exists() or path.read_text() != text:
                mismatches.append(name)
        else:
            path.write_text(text)
    if mismatches:
        raise SystemExit('Inventory drift: ' + ', '.join(mismatches))
    print(('Checked' if args.check else 'Generated') + f' {len(outputs)} inventories')


if __name__ == '__main__':
    main()
