#!/usr/bin/env python3
"""
Roadmap phải phân bổ ĐỦ mọi story trong backlog, và tổng điểm phải khớp.

Luật P01/P06: một story chưa biết rơi vào sprint nào = một cam kết không có ngày.
"""
import json, re, sys, os
os.chdir(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

bl = open('docs/01-requirements/backlog.md', encoding='utf-8').read()
rm = open('docs/07-delivery/roadmap.md', encoding='utf-8').read()

# backlog: id -> points
stories = {}
for line in bl.splitlines():
    if line.startswith('| MP-'):
        c = [x.strip() for x in line.strip('|').split('|')]
        if len(c) >= 8 and re.fullmatch(r'MP-\d{3,4}', c[0]):
            stories[c[0]] = int(c[4])

# roadmap §3b: rows "| **S1** | ... | MP-101, MP-102 | 7 | 16 |"
# ID story: MP-xxx (3 số) và MP-xxxx (4 số, dùng cho epic E10 trở đi).
alloc_rows = re.findall(r'^\|\s*\*\*(S\d+)\*\*\s*\|([^|]*)\|([^|]*)\|\s*(\d+)\s*\|\s*(\d+)\s*\|', rm, re.M)
if not alloc_rows:
    print("❌ không tìm thấy bảng phân bổ sprint (§3b) trong roadmap")
    sys.exit(1)

allocated, problems = {}, []
for sid, _theme, ids, count, pts in alloc_rows:
    lst = re.findall(r'MP-\d{3,4}', ids)
    allocated[sid] = lst
    if len(lst) != int(count):
        problems.append(f"{sid}: ghi {count} story nhưng liệt kê {len(lst)}")
    real = sum(stories.get(i, 0) for i in lst)
    if real != int(pts):
        problems.append(f"{sid}: ghi {pts} điểm nhưng thực tế {real}")
    unknown = [i for i in lst if i not in stories]
    if unknown:
        problems.append(f"{sid}: story không có trong backlog: {unknown}")

# Dòng "Tổng" phải khớp cộng thật của các dòng trên.
# Từng lỗi thật: dòng Tổng ghi 81 trong khi cộng lại là 80 và backlog có 80 —
# check cũ chỉ so từng dòng nên không bắt được.
tot = re.search(r"\|\s*\*\*Tổng\*\*\s*\|[^|]*\|[^|]*\|\s*\*\*(\d+)\*\*\s*\|\s*\*\*(\d+)\*\*", rm)
if tot:
    sum_n = sum(len(v) for v in allocated.values())
    sum_p = sum(sum(stories.get(i, 0) for i in v) for v in allocated.values())
    if int(tot.group(1)) != sum_n:
        problems.append(f"dòng Tổng ghi {tot.group(1)} story nhưng cộng các sprint là {sum_n}")
    if int(tot.group(2)) != sum_p:
        problems.append(f"dòng Tổng ghi {tot.group(2)} điểm nhưng cộng các sprint là {sum_p}")


flat = [i for lst in allocated.values() for i in lst]
dupes = sorted({i for i in flat if flat.count(i) > 1})
missing = sorted(set(stories) - set(flat))

print(f"backlog: {len(stories)} story / {sum(stories.values())} điểm")
print(f"roadmap: {len(flat)} story được phân bổ / {sum(stories[i] for i in flat if i in stories)} điểm")

for p in problems:
    print("❌", p)
if dupes:
    print("❌ story nằm ở nhiều sprint:", dupes)
if missing:
    print("❌ story chưa được phân bổ sprint:", missing)

if problems or dupes or missing:
    sys.exit(1)
print("✅ phân bổ sprint đầy đủ và khớp điểm")
