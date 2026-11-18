#!/usr/bin/env python3
"""
Screen → API traceability (P03 fitness function):
 1. Mỗi SCR-xx trong screen-specs.md phải nằm trong bảng traceability của api-conventions.md
 2. Mỗi operationId trong openapi.yaml phải được nhắc tới ở ít nhất 1 tài liệu docs/
"""
import glob, os, re, sys
os.chdir(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

try:
    import yaml
    spec = yaml.safe_load(open('docs/03-api/openapi.yaml', encoding='utf-8'))
except ImportError:
    # fallback: regex trên YAML (đủ cho việc lấy operationId + path)
    import json
    txt = open('docs/03-api/openapi.yaml', encoding='utf-8').read()
    paths = {}
    cur = None
    for line in txt.splitlines():
        m = re.match(r'^  (/[^:]*):\s*$', line)
        if m:
            cur = m.group(1); paths[cur] = {}
            continue
        m2 = re.match(r'^    (get|post|patch|put|delete):\s*$', line)
        if m2 and cur:
            paths[cur][m2.group(1)] = None
        m3 = re.match(r'^      operationId: (\w+)', line)
        if m3 and cur:
            last = [k for k,v in paths[cur].items() if v is None]
            if last: paths[cur][last[-1]] = {'operationId': m3.group(1)}
    spec = {'paths': {k: {m: (v if v else {'operationId': ''}) for m, v in ops.items()} for k, ops in paths.items()}}
screens = open('docs/02-ux/screen-specs.md', encoding='utf-8').read()
conv = open('docs/03-api/api-conventions.md', encoding='utf-8').read()

ops = []
for path, item in spec['paths'].items():
    for method in ('get','post','patch','put','delete'):
        if method in item:
            ops.append(item[method]['operationId'])

scr_ids = set(re.findall(r'SCR-\d{2}', screens))
missing_matrix = sorted(x for x in scr_ids if x not in conv)

corpus = ''
for f in glob.glob('docs/**/*.md', recursive=True):
    corpus += open(f, encoding='utf-8').read()

undoc = sorted(o for o in ops if o not in corpus)

print(f"operations: {len(ops)} · screens: {len(scr_ids)}")
if missing_matrix:
    print("❌ screen chưa có trong bảng traceability:", missing_matrix)
if undoc:
    print("⚠️  operationId chưa được nhắc trong docs:", undoc[:10], "..." if len(undoc)>10 else "")

if missing_matrix:
    sys.exit(1)
print("✅ traceability screen ↔ API đầy đủ")
