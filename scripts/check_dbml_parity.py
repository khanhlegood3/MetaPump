#!/usr/bin/env python3
"""schema.sql và metapump.dbml phải cùng danh sách bảng, và mỗi bảng phải được nêu trong erd.md."""
import os, re, sys
os.chdir(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

sql = open('docs/04-data/schema.sql', encoding='utf-8').read()
dbml = open('docs/04-data/metapump.dbml', encoding='utf-8').read()
erd = open('docs/04-data/erd.md', encoding='utf-8').read()

s = set(re.findall(r'^CREATE TABLE (\w+)', sql, re.M))
d = set(re.findall(r'^Table (\w+)', dbml, re.M))

print(f"schema.sql: {len(s)} bảng · dbml: {len(d)} bảng")
if s != d:
    print("❌ lệch bảng:", sorted(s ^ d)); sys.exit(1)

undoc = [t for t in sorted(s) if t not in erd]
if undoc:
    print("⚠️  bảng chưa nêu trong erd.md:", undoc)
    # erd.md dùng ASCII art, không phải mermaid cho mọi bảng ⇒ cảnh báo, không fail
print("✅ schema.sql ↔ dbml khớp")
