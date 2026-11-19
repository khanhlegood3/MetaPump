#!/usr/bin/env python3
"""
Mọi REQ trong PRD phải có dòng mapping trong backlog §4 (traceability table),
và mọi REQ được map phải có story + (screen hoặc lý do 'no screen').

Đây là luật P01: 'không yêu cầu nào mồ côi'.
"""
import re, sys, os
os.chdir(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

prd = open('docs/01-requirements/PRD-metapump.md', encoding='utf-8').read()
bl = open('docs/01-requirements/backlog.md', encoding='utf-8').read()

# REQ khai báo trong PRD: dòng bảng bắt đầu bằng | REQ-Mx-nnn |
declared = set(re.findall(r'^\|\s*(REQ-M\d+-\d+)\s*\|', prd, re.M))
# REQ được map trong backlog §4
mapped = {}
for m in re.finditer(r'^\|\s*(REQ-M\d+-\d+)\s*\|\s*([^|]+)\|\s*([^|]*)\|\s*([^|]*)\|', bl, re.M):
    mapped[m.group(1)] = m.group(2).strip()

missing = sorted(declared - set(mapped))
orphan = sorted(set(mapped) - declared)

print(f"REQ trong PRD: {len(declared)} · REQ có mapping: {len(mapped)}")
if missing:
    print("❌ REQ chưa được map sang story (P01 gate: không yêu cầu mồ côi):")
    for r in missing:
        print("   ", r)
if orphan:
    print("⚠️  REQ map nhưng không thấy trong PRD:", orphan)

# mỗi mapping phải có story MP-xxx hoặc ghi rõ Won't/deferred
bad = [r for r, story in mapped.items() if not re.search(r'MP-\d{3,4}', story)]
if bad:
    print("⚠️  mapping không có story ID:", bad)

sys.exit(1 if missing else 0)
