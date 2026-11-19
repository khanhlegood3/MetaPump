#!/usr/bin/env python3
"""
Chứng minh danh sách gate trong portal KHỚP docs/00-framework/ai-agile-adoption.md §4.

Đây là fitness function quan trọng nhất của portal. Portal tuyên bố "checklist
lấy từ tài liệu" — script này kiểm điều đó thay vì tin lời.

Kiểm:
  1. Mỗi gate trong tài liệu có đúng một gate trong portal (và ngược lại).
  2. Tên gate trùng khít.
  3. Số mục mỗi gate bằng nhau.
  4. Mỗi mục trong tài liệu xuất hiện trong portal (so khớp đã chuẩn hoá:
     bỏ backtick, bỏ markdown bold, gộp khoảng trắng, bỏ dấu câu cuối).
  5. Owner của gate trùng khít.
  6. SLA ≤ 24 giờ xuất hiện ở cả hai bên.

Chạy: python3 scripts/check_portal_gates.py
"""
import json
import re
import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
DOC = ROOT / "docs/00-framework/ai-agile-adoption.md"
GATES_MJS = ROOT / "portal/lib/gates.mjs"

errors: list[str] = []
notes: list[str] = []


def norm(s: str) -> str:
    """Chuẩn hoá để so khớp: bỏ markdown, gộp khoảng trắng, thường hoá."""
    s = s.strip()
    # Bỏ ô checkbox TRƯỚC khi xử lý link: nếu không, `- [ ]` bị hiểu là link
    # `[ ](...)` và để lại rác "- ]" trong chuỗi so sánh.
    s = re.sub(r"^[-*]\s*\[[ xX]\]\s*", "", s)
    s = s.replace("`", "")
    s = re.sub(r"\*\*(.+?)\*\*", r"\1", s)
    s = re.sub(r"\[(.+?)\]\(.+?\)", r"\1", s)  # link -> chữ
    s = s.replace("≥", ">=").replace("≤", "<=")
    s = re.sub(r"\s+", " ", s)
    return s.strip().rstrip(".").lower()


def parse_doc() -> dict:
    """Đọc §4 và trả {gate_id: {name, owner, items:[str], sla}}."""
    text = DOC.read_text(encoding="utf-8")
    # cắt từ "## 4." tới "## 5."
    start = text.index("## 4. HITL gate")
    end = text.index("## 5. ")
    section = text[start:end]

    gates: dict[str, dict] = {}
    cur = None
    for line in section.splitlines():
        m = re.match(r"^### (P0\d)\s*[—-]\s*(.+?)\s*\(owner:\s*(.+?)\)\s*$", line.strip())
        if m:
            gid, name, owner = m.group(1), m.group(2).strip(), m.group(3).strip()
            cur = gates.setdefault(gid, {"name": name, "owner": owner, "items": []})
            continue
        if cur and re.match(r"^-\s*\[[ xX]\]", line.strip()):
            cur["items"].append(norm(line))
    sla = re.search(r"SLA gate:\*{0,2}\s*[≤<]=?\s*(\d+)\s*giờ", section)
    return {"gates": gates, "sla": int(sla.group(1)) if sla else None}


def load_portal() -> dict:
    """Nạp GATES thật từ module bằng Node, không copy-paste sang Python."""
    # `node -e` giải import theo thư mục home, không theo cwd ⇒ dùng file URL tuyệt đối.
    target = GATES_MJS.as_uri()
    script = (
        f"import({target!r}).then(m => "
        "console.log(JSON.stringify({gates: m.GATES, sla: m.GATE_SLA_HOURS})));"
    )
    out = subprocess.run(
        ["node", "-e", script], cwd=ROOT, capture_output=True, text=True, check=False
    )
    if out.returncode != 0:
        errors.append(f"không import được portal/lib/gates.mjs: {out.stderr.strip()[:400]}")
        return {"gates": [], "sla": None}
    data = json.loads(out.stdout.strip().splitlines()[-1])
    return data


def main() -> int:
    if not DOC.exists():
        errors.append(f"thiếu {DOC.relative_to(ROOT)}")
        return report()
    if not GATES_MJS.exists():
        errors.append(f"thiếu {GATES_MJS.relative_to(ROOT)}")
        return report()

    doc = parse_doc()
    portal = load_portal()
    doc_gates = doc["gates"]
    portal_gates = {g["id"]: g for g in portal["gates"]}

    # 1. cùng một tập gate
    missing = sorted(set(doc_gates) - set(portal_gates))
    extra = sorted(set(portal_gates) - set(doc_gates))
    if missing:
        errors.append(f"portal thiếu gate: {', '.join(missing)}")
    if extra:
        errors.append(f"portal có gate không có trong tài liệu: {', '.join(extra)}")

    total_items = 0
    for gid in sorted(set(doc_gates) & set(portal_gates)):
        d, p = doc_gates[gid], portal_gates[gid]
        total_items += len(d["items"])

        if norm(d["name"]) != norm(p["name"]):
            errors.append(f"{gid}: tên lệch — tài liệu '{d['name']}' vs portal '{p['name']}'")

        if norm(d["owner"]) != norm(p["owner"]):
            errors.append(f"{gid}: owner lệch — tài liệu '{d['owner']}' vs portal '{p['owner']}'")

        if len(d["items"]) != len(p["items"]):
            errors.append(
                f"{gid}: số mục lệch — tài liệu {len(d['items'])} vs portal {len(p['items'])}"
            )

        # so khớp tập mục: mỗi mục tài liệu phải có mục portal tương ứng
        p_norm = [norm(i["text"]) for i in p["items"]]
        for item in d["items"]:
            if item not in p_norm:
                # gợi ý gần nhất để người sửa biết sửa ở đâu
                cand = min(p_norm, key=lambda x: abs(len(x) - len(item))) if p_norm else ""
                errors.append(
                    f"{gid}: thiếu/sai chữ mục —\n    tài liệu: {item[:150]}\n"
                    f"    portal  : {cand[:150]}"
                )

        # id mục phải duy nhất và đúng tiền tố
        ids = [i["id"] for i in p["items"]]
        if len(ids) != len(set(ids)):
            errors.append(f"{gid}: id mục bị trùng")
        for i in ids:
            if not i.startswith(gid + "."):
                errors.append(f"{gid}: id mục sai tiền tố: {i}")

        notes.append(f"  {gid}  {p['name']:<28} {len(p['items'])} mục · owner {p['owner']}")

    # 6. SLA
    if doc["sla"] is None:
        warnings = "tài liệu không có dòng SLA ≤ N giờ"
        errors.append(warnings)
    elif portal["sla"] != doc["sla"]:
        errors.append(f"SLA lệch — tài liệu {doc['sla']}h vs portal {portal['sla']}h")

    print("Gate trong portal ↔ docs/00-framework/ai-agile-adoption.md §4")
    for n in notes:
        print(n)
    print(f"  Tổng: {total_items} mục checklist · SLA {portal['sla']}h")
    return report()


def report() -> int:
    if errors:
        print(f"\n❌ {len(errors)} lỗi:")
        for e in errors:
            print(f"   - {e}")
        return 1
    print("\n✅ Portal khớp tài liệu: gate, tên, owner, số mục, nội dung từng mục, SLA.")
    return 0


if __name__ == "__main__":
    sys.exit(main())
