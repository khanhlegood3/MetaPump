#!/usr/bin/env python3
"""Kiểm file signoff có đủ cấu trúc: checklist, ô ký, lịch sử; và không có gate nào tự 'APPROVED' bởi AI."""
import glob, os, re, sys
os.chdir(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

required = ['## Checklist', '## Ký', 'Người ký', 'Quyết định', '## Lịch sử']
problems = []
files = sorted(glob.glob('docs/gates/P*-signoff.md'))
for f in files:
    t = open(f, encoding='utf-8').read()
    for r in required:
        if r not in t: problems.append(f"{f}: thiếu '{r}'")
    if '☑' in t or '✅ APPROVED' in t:
        problems.append(f"{f}: có dấu hiệu được ký tự động — AI không được tự approve")
    if re.search(r'\|\s*Quyết định\s*\|.*APPROVED.*☑', t):
        problems.append(f"{f}: APPROVED đã được tick — phải do người ký")

print(f"gate signoff: {len(files)}")
if problems:
    for p in problems: print("❌", p)
    sys.exit(1)
print("✅ gate files hợp lệ, tất cả đang chờ người ký")
