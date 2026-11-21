#!/usr/bin/env python3
"""Theo dõi hạn ký cổng HITL (P01…P06).

Bối cảnh: `docs/gates/README.md` §Quy tắc công bố **"Gate SLA: 24 giờ. Quá SLA
⇒ escalate, không auto-approve."** Nhưng mỗi tệp `Pxx-signoff.md` chỉ ghi
`Ngày sinh` — ngày sinh **artifact**, không phải ngày mở gate. Không tệp nào
ghi hạn, nên không có gì để nhắc. Script này đọc `Hạn ký (SLA)` do người điền
và báo cái gì đã quá hạn.

Tách bạch hai câu hỏi, chỉ câu đầu là cái máy biết:
  • Máy biết:  ngày sinh, hạn ký, trạng thái, checklist đã tick bao nhiêu.
  • Máy KHÔNG biết: gate đã thực sự *mở* chưa (chờ PR "gate-ready"), và
    mục chặn (`Q-01`, `Q-06`) đã đóng chưa — hai thứ đó nằm ngoài repo.

Vì vậy script:
  – KHÔNG bao giờ tự đổi trạng thái cổng, KHÔNG auto-approve.
  – Báo `overdue` theo hạn ghi trong tệp. Hạn đó suy từ ngày sinh theo đúng
    SLA, kế toán được, không phải con số bịa.

Chế độ:
  python3 scripts/check_gate_deadlines.py              # bảng cho người đọc
  python3 scripts/check_gate_deadlines.py --json       # cho job nhắc hằng tuần
  python3 scripts/check_gate_deadlines.py --today 2026-11-25
  python3 scripts/check_gate_deadlines.py --fail-on-overdue   # dùng trong CI

Mã thoát: 0 = không có gì quá hạn (hoặc đang chỉ báo cáo);
          1 = có cổng quá hạn VÀ có `--fail-on-overdue`;
          2 = tệp cổng hỏng cấu trúc (thiếu Hạn ký / sai định dạng).
"""
import argparse
import datetime as dt
import json
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
GATES_DIR = ROOT / "docs" / "gates"

STATUS_RE = re.compile(r"^\|\s*\*\*Trạng thái\*\*\s*\|\s*(.+?)\s*\|$", re.M)
BORN_RE = re.compile(r"^\|\s*\*\*Ngày sinh\*\*\s*\|\s*(\d{4}-\d{2}-\d{2})", re.M)
DUE_RE = re.compile(r"^\|\s*\*\*Hạn ký \(SLA\)\*\*\s*\|\s*(\d{4}-\d{2}-\d{2})", re.M)
OWNER_RE = re.compile(r"^\|\s*\*\*Owner \(người ký\)\*\*\s*\|\s*(.+?)\s*\|$", re.M)


def parse_gate(path: Path) -> dict:
    src = path.read_text(encoding="utf-8")
    gid = path.name.split("-")[0]

    out = {"gate": gid, "file": path.relative_to(ROOT).as_posix(), "problems": []}

    m = BORN_RE.search(src)
    out["born"] = m.group(1) if m else None
    if not m:
        out["problems"].append("thiếu 'Ngày sinh'")

    m = DUE_RE.search(src)
    out["due"] = m.group(1) if m else None
    if not m:
        out["problems"].append("thiếu 'Hạn ký (SLA)'")

    m = STATUS_RE.search(src)
    out["status_raw"] = m.group(1) if m else ""
    if not m:
        out["problems"].append("thiếu 'Trạng thái'")

    m = OWNER_RE.search(src)
    out["owner"] = m.group(1) if m else ""

    status = out["status_raw"]
    out["signed"] = "🟢" in status or "APPROVED" in status.upper()
    out["rejected"] = "REJECTED" in status.upper()
    # "⚪ chưa bắt đầu" nghĩa là gate chưa mở ⇒ không tính quá hạn, dù hạn trôi qua.
    out["not_started"] = "⚪" in status

    boxes = re.findall(r"^\s*- \[( |x|X)\]", src, re.M)
    out["checklist_total"] = len(boxes)
    out["checklist_done"] = sum(1 for b in boxes if b.lower() == "x")

    # Mục chặn còn mở: dòng checklist có chữ BLOCKING và chưa tick.
    out["blocking_open"] = [
        re.sub(r"\s+", " ", line).strip("- ").replace("**", "")[:80]
        for line in src.splitlines()
        if line.lstrip().startswith("- [ ]") and "BLOCKING" in line
    ]
    return out


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("--json", action="store_true", help="xuất JSON cho job nhắc")
    ap.add_argument("--today", default=None, help="ghi đè ngày hôm nay (YYYY-MM-DD)")
    ap.add_argument("--fail-on-overdue", action="store_true",
                    help="thoát 1 nếu có cổng quá hạn (dùng trong CI)")
    args = ap.parse_args()

    today = dt.date.fromisoformat(args.today) if args.today else dt.date.today()

    files = sorted(GATES_DIR.glob("P*-signoff.md"))
    if not files:
        print("❌ không tìm thấy docs/gates/P*-signoff.md", file=sys.stderr)
        return 2

    gates = []
    broken = False
    for f in files:
        g = parse_gate(f)
        if g["problems"]:
            broken = True

        if g["signed"]:
            g["state"] = "signed"
            g["days_left"] = None
        elif g["not_started"]:
            g["state"] = "not_started"
            g["days_left"] = None
        elif g["due"]:
            days_left = (dt.date.fromisoformat(g["due"]) - today).days
            g["days_left"] = days_left
            g["state"] = "overdue" if days_left < 0 else (
                "due_today" if days_left == 0 else
                "due_soon" if days_left <= 2 else "waiting")
        else:
            g["state"] = "unknown"
            g["days_left"] = None
        gates.append(g)

    overdue = [g for g in gates if g["state"] == "overdue"]
    soon = [g for g in gates if g["state"] in ("due_today", "due_soon")]
    blocking = [g for g in gates if g["blocking_open"]]

    if args.json:
        print(json.dumps({
            "today": today.isoformat(),
            "gates": gates,
            "overdue": [g["gate"] for g in overdue],
            "due_soon": [g["gate"] for g in soon],
            "blocking_open": {g["gate"]: g["blocking_open"] for g in blocking},
            "broken": broken,
        }, ensure_ascii=False, indent=2))
        return 0 if not broken else 2

    EMOJI = {"signed": "🟢", "overdue": "🔴", "due_today": "🟠",
             "due_soon": "🟡", "waiting": "🟡", "not_started": "⚪", "unknown": "❔"}

    print(f"Hạn ký cổng HITL — hôm nay {today}\n")
    print(f"{'':2} {'Gate':5} {'Hạn ký':11} {'Còn':>5}  {'Checklist':9}  Trạng thái")
    print(f"{'':2} {'-'*5} {'-'*11} {'-'*5}  {'-'*9}  {'-'*30}")
    for g in gates:
        left = ("—" if g["days_left"] is None
                else f"{g['days_left']:+d}d")
        print(f"{EMOJI.get(g['state'], '?')} {g['gate']:5} {g['due'] or '—':11} {left:>5}  "
              f"{g['checklist_done']}/{g['checklist_total']:<7}  "
              f"{g['state']} · {g['status_raw'][:40]}")

    if blocking:
        print("\nMục chặn còn mở (tick xong mới ký được):")
        for g in blocking:
            for b in g["blocking_open"]:
                print(f"  {g['gate']}: {b}")

    if broken:
        print("\n❌ tệp cổng hỏng cấu trúc:", file=sys.stderr)
        for g in gates:
            for p in g["problems"]:
                print(f"   {g['file']}: {p}", file=sys.stderr)
        return 2

    if overdue:
        print(f"\n🔴 {len(overdue)} cổng quá hạn: {', '.join(g['gate'] for g in overdue)}")
        print("   README §Quy tắc: quá SLA ⇒ escalate, KHÔNG auto-approve.")
    elif soon:
        print(f"\n🟠 {len(soon)} cổng tới hạn trong ≤ 2 ngày: {', '.join(g['gate'] for g in soon)}")
    else:
        print("\n✅ không có cổng nào tới hạn")

    if args.fail_on_overdue and overdue:
        return 1
    return 0


if __name__ == "__main__":
    sys.exit(main())
