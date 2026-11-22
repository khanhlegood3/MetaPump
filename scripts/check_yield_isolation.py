#!/usr/bin/env python3
"""Cưỡng chế ADR-0024 — sản phẩm lợi suất tách hẳn khỏi launchpad.

## Vì sao cần

PO quyết định làm một sản phẩm lợi suất, tách hẳn khỏi launchpad: không chia sẻ
escrow, không chia sẻ điểm. "Tách hẳn" là lời hứa KHÔNG kiểm được nếu chỉ viết
trong tài liệu. Script này biến nó thành ba quy tắc kiểm được:

  R1  không chung kho tiền   (curve_vault / escrow ≠ kho của yield)
  R2  không chung đường dẫn điểm  (yield không ghi vào GameScore)
  R3  không chung khoá quản trị

## Vì sao R3 quan trọng nhất

R1 và R2 chặn rò rỉ KỸ THUẬT. R3 chặn rò rỉ QUẢN TRỊ — khó thấy hơn nhiều: hai
sản phẩm "tách" về code nhưng chung 2/3 chữ ký thì thực chất là một.

Chạy: python3 scripts/check_yield_isolation.py
"""
from __future__ import annotations

import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent

OKS = 0
FAILS = 0

# Program / kho tiền của launchpad — sản phẩm lợi suất KHÔNG được chạm
LAUNCHPAD_VAULTS = ["curve_vault", "game9k_escrow", "escrow_account", "EscrowAccount"]

# Đường dẫn điểm của launchpad — sản phẩm lợi suất KHÔNG được ghi vào
SCORE_PATHS = ["GameScore", "RatingRootAccount", "rating_count", "score_bps"]

# Tiền tố mã của dòng sản phẩm lợi suất
YIELD_PREFIX = "g9k-yield"


def ok(msg: str) -> None:
    global OKS
    OKS += 1
    print(f"  ✅ {msg}")


def fail(msg: str) -> None:
    global FAILS
    FAILS += 1
    print(f"  ❌ {msg}")


def need(cond: bool, msg: str) -> None:
    ok(msg) if cond else fail(msg)


def yield_files() -> list[Path]:
    """Mọi tệp thuộc dòng sản phẩm lợi suất (nếu có)."""
    out = []
    for pat in (f"{YIELD_PREFIX}*", f"*{YIELD_PREFIX}*"):
        out.extend(ROOT.rglob(pat))
    # bỏ thư mục nặng / không liên quan
    skip = {"node_modules", ".git", "dist", "build", ".next", "target", ".venv"}
    return [p for p in out if p.is_file() and not any(s in p.parts for s in skip)]


def main() -> int:
    print("=== ADR-0024 — sản phẩm lợi suất tách hẳn khỏi launchpad ===")

    adr = ROOT / "docs/08-adr/ADR-0024-san-pham-loi-suat-tach-roi.md"
    need(adr.exists(), "ADR-0024 tồn tại")
    if not adr.exists():
        print(f"\n## ❌ {FAILS}/{OKS + FAILS} kiểm tra THẤT BẠI")
        return 1
    adr_text = adr.read_text(encoding="utf-8")

    # --- ADR phải còn ba quy tắc và bảng phương án đã loại ---------------
    for r in ("R1", "R2", "R3"):
        need(f"**{r} —" in adr_text or f"**{r}**" in adr_text,
             f"ADR-0024 định nghĩa quy tắc {r}")
    need("Phương án đã loại" in adr_text or "đã loại" in adr_text,
         "ADR-0024 ghi các phương án đã loại (không chỉ phương án đã chọn)")
    need("tự kiểm" in adr_text.lower() or "Tự kiểm" in adr_text,
         "ADR-0024 có mục tự kiểm — nêu chỗ nó sai")

    # --- R1: không chung kho tiền ---------------------------------------
    yf = yield_files()
    print(f"\n  (tìm thấy {len(yf)} tệp thuộc dòng '{YIELD_PREFIX}')")

    r1_bad = []
    for p in yf:
        try:
            text = p.read_text(encoding="utf-8")
        except (UnicodeDecodeError, OSError):
            continue
        for vault in LAUNCHPAD_VAULTS:
            for m in re.finditer(rf"^\s*[^#\n]*{re.escape(vault)}", text, re.M):
                line = m.group(0)
                if "KHÔNG" in line or "not " in line.lower() or "#" in line.split(vault)[0]:
                    continue
                r1_bad.append(f"{p.relative_to(ROOT)}: {line.strip()[:70]}")
    need(not r1_bad, f"R1 — không tệp '{YIELD_PREFIX}*' nào chạm kho tiền launchpad")
    for b in r1_bad[:3]:
        print(f"       ↳ {b}")

    # --- R2: không chung đường dẫn điểm ---------------------------------
    r2_bad = []
    for p in yf:
        try:
            text = p.read_text(encoding="utf-8")
        except (UnicodeDecodeError, OSError):
            continue
        for sp in SCORE_PATHS:
            if re.search(rf"\b{re.escape(sp)}\b", text):
                r2_bad.append(f"{p.relative_to(ROOT)}: dùng {sp}")
    need(not r2_bad, f"R2 — không tệp '{YIELD_PREFIX}*' nào ghi vào đường dẫn điểm")
    for b in r2_bad[:3]:
        print(f"       ↳ {b}")

    # --- R3: khoá quản trị phải khác ------------------------------------
    pt = ROOT / "params.toml"
    if pt.exists():
        t = pt.read_text(encoding="utf-8")
        # Đọc đúng cấu trúc params.toml: [admin.launchpad] / [admin.yield] value = "..."
        def _section_value(name: str) -> str | None:
            m = re.search(rf"\[admin\.{name}\][^\[]*?value\s*=\s*\"([^\"]+)\"", t)
            return m.group(1) if m else None

        lp_keys = [_section_value("launchpad")] if _section_value("launchpad") else []
        yk_keys = [_section_value("yield")] if _section_value("yield") else []
        if lp_keys and yk_keys:
            need(lp_keys[0] != yk_keys[0],
                 "R3 — khoá quản trị launchpad và yield KHÁC nhau")
            print(f"       admin.launchpad={lp_keys[0]}  vs  admin.yield={yk_keys[0]}")
        elif yf:
            # Có tệp yield mà chưa khai báo khoá riêng ⇒ lỗi thật.
            fail("R3 — đã có tệp yield nhưng params.toml chưa khai báo "
                 "`yield_admin` riêng")
        else:
            # Chưa có sản phẩm lợi suất ⇒ quy tắc chưa áp dụng, không phải đạt.
            # KHÔNG tính là một kiểm tra đạt: xanh vì chưa có gì để kiểm không
            # phải là bảo vệ. Chỉ in thông tin.
            print("  ·  R3 — chưa có tệp yield nào ⇒ quy tắc CHƯA áp dụng "
                  "(không tính là đạt)")

    # --- Ràng buộc thứ tự: không code trước khi ADR ký -------------------
    # ADR §5 nói rõ: chưa được viết code sản phẩm lợi suất trước khi ADR ký
    # + thiết kế kho tiền + ý kiến pháp lý. Nếu trạng thái còn Proposed mà đã
    # có code yield ⇒ vi phạm chính ADR.
    status = re.search(r"\*\*Trạng thái:\*\*\s*([^\n]+)", adr_text)
    st = status.group(1).strip() if status else ""
    if "Proposed" in st:
        need(not [p for p in yf if p.suffix in (".rs", ".py", ".ts", ".js")],
             "thứ tự — ADR còn 'Proposed' nên chưa có code yield nào")

    # --- Bất biến KVU: lợi suất KHÔNG được quy đổi thành điểm -------------
    if yf:
        leak = []
        for p in yf:
            try:
                t = p.read_text(encoding="utf-8")
            except (UnicodeDecodeError, OSError):
                continue
            # "yield → score" là chỗ hai dòng sản phẩm dính nhau
            if re.search(r"yield[^\n]{0,60}(convert|reward|score)", t, re.I) and \
               not re.search(r"KHÔNG|not |forbidden|cấm", t, re.I):
                leak.append(str(p.relative_to(ROOT)))
        need(not leak, "KVU — không có đường quy đổi lợi suất → điểm")
        for l in leak[:3]:
            print(f"       ↳ {l}")

    total = OKS + FAILS
    if FAILS:
        print(f"\n## ❌ {FAILS}/{total} kiểm tra THẤT BẠI")
        return 1
    print(f"\n## ✅ {OKS}/{total} kiểm tra đạt — sản phẩm lợi suất tách khỏi launchpad")
    if not yf:
        print("   (chưa có tệp yield nào — quy tắc đang ở trạng thái 'chưa áp dụng')")
    return 0


if __name__ == "__main__":
    sys.exit(main())
