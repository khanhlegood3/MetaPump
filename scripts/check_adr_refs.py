#!/usr/bin/env python3
"""Mỗi ADR phải được link từ >= 1 tài liệu khác (NFR-T-04)."""
import glob, os, re, sys
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
os.chdir(ROOT)

adr_files = sorted(glob.glob('docs/08-adr/ADR-*.md'))
if not adr_files:
    print("chưa có ADR"); sys.exit(0)

corpus = ''
for f in glob.glob('docs/**/*.md', recursive=True) + glob.glob('README.md'):
    if f.startswith('docs/08-adr/'): continue
    corpus += open(f, encoding='utf-8').read()

missing = []
for f in adr_files:
    num = re.search(r'ADR-(\d{4})', f).group(1)
    if f'ADR-{num}' not in corpus:
        missing.append(f)

print(f"ADR: {len(adr_files)}")
if missing:
    print("❌ ADR không được tham chiếu ở đâu:", ", ".join(os.path.basename(m) for m in missing))
    sys.exit(1)
print("✅ mọi ADR đều được tham chiếu")
