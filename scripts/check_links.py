#!/usr/bin/env python3
"""Fail nếu có link markdown nội bộ trỏ tới file không tồn tại (docs-drift fitness function)."""
import os, re, sys
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
LINK = re.compile(r'\]\(([^)\s]+)\)')
bad, checked = [], 0
for dirpath, dirnames, filenames in os.walk(ROOT):
    dirnames[:] = [d for d in dirnames if d not in {'.git','node_modules','.github','__pycache__'}]
    for fn in filenames:
        if not fn.endswith('.md'): continue
        path = os.path.join(dirpath, fn)
        text = open(path, encoding='utf-8').read()
        # strip code fences
        text = re.sub(r'```.*?```', '', text, flags=re.S)
        for target in LINK.findall(text):
            if target.startswith(('http://','https://','mailto:','#')): continue
            clean = target.split('#')[0]
            if not clean: continue
            checked += 1
            full = os.path.normpath(os.path.join(dirpath, clean))
            if not os.path.exists(full):
                bad.append(f"{os.path.relpath(path, ROOT)} -> {target}")
print(f"link nội bộ đã kiểm: {checked}")
if bad:
    print("❌ link hỏng:")
    for b in bad: print("  ", b)
    sys.exit(1)
print("✅ tất cả link nội bộ hợp lệ")
