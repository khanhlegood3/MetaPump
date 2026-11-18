#!/usr/bin/env python3
"""
Kiểm anchor (#fragment) của link markdown nội bộ — bắt lỗi 'file đúng nhưng mục không tồn tại'.
Slug theo quy ước GitHub: lowercase, bỏ punctuation, space → '-', giữ chữ có dấu tiếng Việt.
"""
import os, re, sys, unicodedata

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SKIP = {'.git', 'node_modules', '.github', '__pycache__'}

def slug(text: str) -> str:
    """Đúng thuật toán GitHub: lowercase → bỏ mọi ký tự không phải chữ/số/khoảng trắng/'_'/'-'
    → thay khoảng trắng bằng '-'. KHÔNG gộp '--' (GitHub giữ nguyên)."""
    t = text.strip().lower()
    t = re.sub(r'[^\w\s\u00C0-\u024F\u1EA0-\u1EF9-]', '', t, flags=re.UNICODE)
    t = t.replace(' ', '-')
    return t.strip('-')

def md_files():
    for dp, dn, fns in os.walk(ROOT):
        dn[:] = [d for d in dn if d not in SKIP]
        for fn in fns:
            if fn.endswith('.md'):
                yield os.path.join(dp, fn)

anchors, texts = {}, {}
for p in md_files():
    txt = open(p, encoding='utf-8').read()
    body = re.sub(r'```.*?```', '', txt, flags=re.S)
    anchors[os.path.normpath(p)] = set()
    texts[os.path.normpath(p)] = txt
    seen = {}
    for m in re.finditer(r'^#{1,6}\s+(.+?)\s*$', body, re.M):
        s = slug(m.group(1))
        # GitHub dedupes repeated headings with -1, -2 …
        if s in seen:
            seen[s] += 1
            anchors[os.path.normpath(p)].add(f'{s}-{seen[s]}')
        else:
            seen[s] = 0
            anchors[os.path.normpath(p)].add(s)

LINK = re.compile(r'\]\(([^)\s]*#[^)\s]+)\)')
bad, n = [], 0
for p, txt in texts.items():
    body = re.sub(r'```.*?```', '', txt, flags=re.S)
    for t in LINK.findall(body):
        if t.startswith(('http://', 'https://', 'mailto:')):
            continue
        f, _, frag = t.partition('#')
        tgt = os.path.normpath(os.path.join(os.path.dirname(p), f)) if f else p
        if tgt not in anchors:
            continue  # file-level check thuộc check_links.py
        n += 1
        if frag not in anchors[tgt]:
            bad.append(f"{os.path.relpath(p, ROOT)} → {t}")

print(f"anchor đã kiểm: {n}")
if bad:
    print("❌ anchor không tồn tại:")
    for b in bad:
        print("  ", b)
    sys.exit(1)
print("✅ mọi anchor nội bộ đều tồn tại")
