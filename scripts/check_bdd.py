#!/usr/bin/env python3
"""
Kiểm mọi kịch bản BDD:
  1. thuộc 1 feature file
  2. có ID dạng XXX-nn trong tên kịch bản
  3. ID không trùng
  4. ID được nhắc trong ít nhất 1 tài liệu/test khác (traceability)
"""
import glob, os, re, sys
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
os.chdir(ROOT)

scen = {}   # id -> file
dups = []
for f in sorted(glob.glob('docs/01-requirements/bdd/*.feature')):
    txt = open(f, encoding='utf-8').read()
    for m in re.finditer(r'^\s*(?:Tình huống|Scenario(?: Outline)?):\s*(.+)$', txt, re.M):
        name = m.group(1).strip()
        ids = re.findall(r'\b([A-Z]+-\d+[a-z]?)\b', name)
        if not ids:
            dups.append(f"{f}: kịch bản không có ID → {name[:60]}")
            continue
        for i in ids:
            if i in scen:
                dups.append(f"ID trùng {i} ở {f} và {scen[i]}")
            scen[i] = f

# traceability: ID phải được nhắc ở file khác ngoài chính feature
others = []
for pat in ('docs/**/*.md', 'scripts/**/*.py', 'README.md'):
    others += glob.glob(pat, recursive=True)
corpus = ''
for o in others:
    if o.endswith('.md') or o.endswith('.py'):
        corpus += open(o, encoding='utf-8').read()

missing = [i for i in scen if i not in corpus]

print(f"kịch bản có ID: {len(scen)}")
if dups:
    print("❌ lỗi kịch bản:")
    for d in dups: print("  ", d)
if missing:
    print("❌ ID chưa được truy vết ở tài liệu khác:", ", ".join(sorted(missing)))
if dups or missing:
    sys.exit(1)
print("✅ tất cả kịch bản BDD hợp lệ và có truy vết")
