#!/usr/bin/env python3
"""Khoá nội dung pitch deck: 5 sửa bắt buộc phải có, 5 dữ liệu cũ phải biến mất.

Deck từng hứa "hòa vốn Q4 Năm 1", "$72.0M doanh thu Năm 4" và "176/176 Anchor
tests PASS" — cả ba đều không có nguồn hoặc trái với whitepaper. Script này biến
việc tái nhập chúng thành lỗi CI.

Chạy được khi KHÔNG có pdfplumber: chỉ kiểm file nguồn (đủ để chặn tái nhập
chuỗi cấm). Khi có pdfplumber thì kiểm cả PDF đã render.
"""
import pathlib
import re
import sys

ROOT = pathlib.Path(__file__).resolve().parent.parent
SRC = ROOT / "scripts" / "build_pitch_deck.py"
PDF = ROOT / "portal" / "content" / "MetaPump-Pitch-Deck.pdf"

FAILS: list[str] = []
OKS = 0


def ok(msg):
    global OKS
    OKS += 1


def bad(msg):
    FAILS.append(msg)


def need(cond, msg):
    ok(msg) if cond else bad(msg)


# ── nguồn: luôn kiểm được ───────────────────────────────────────────────────
src = SRC.read_text(encoding="utf-8")
flat_src = re.sub(r"\s+", " ", src)

# 1. Năm hạng mục bắt buộc
REQUIRED = {
    "Dual-Curve + phép trừ dòng tiền": ["Dual-Curve", "76,109937", "−14,387943",
                                        "−1,522199", "60,199795"],
    "J-Curve + điểm hoà vốn Năm 4": ["J-CURVE", "$0,214M", "$18,460M", "Năm 4"],
    "Trần phí thoát sớm 800 bps": ["800 bps", "Max 800 bps"],
    "Tách cầu/cung + NQ 05": ["TÁCH CẦU / CUNG", "Nghị quyết 05/2025/NQ-CP"],
    "Similarity Guard + Φ_prog": ["Similarity Guard", "Φ_prog"],
}
print("=== 1. Năm hạng mục bắt buộc ===")
for label, pats in REQUIRED.items():
    missing = [p for p in pats if p not in flat_src]
    need(not missing, f"{label}" + ("" if not missing else f" — thiếu {missing}"))

# 2. Dữ liệu cũ không được tái nhập vào NGUỒN (trừ trong comment giải thích)
print("\n=== 2. Dữ liệu 'màu hồng' không được tái nhập ===")
BANNED_SRC = {
    "doanh thu Năm 4 $72M": r"\$72[.,]0M|72[.,]0M \(Y4\)",
    "hòa vốn Q4 Năm 1": r"hòa vốn Q4|hoà vốn Q4|BE Q4",
    "Hòa vốn vận hành (Seed)": r"Hòa vốn vận hành|Hoà vốn vận hành",
    "Hòa vốn H2 Y2": r"H2 Y2",
    "Anchor tests PASS": r"Anchor tests PASS|176/176 Anchor",
    "12% (<1h) như số thật": r"Bán <1h phạt 12%",
}
for label, pat in BANNED_SRC.items():
    hits = [ln for ln in src.splitlines()
            if re.search(pat, ln) and not ln.strip().startswith("#")]
    # ngoại lệ: dòng mô tả cái ĐÃ XOÁ trong docstring/changelog
    hits = [ln for ln in hits if "Đã xoá" not in ln and "từng" not in ln]
    need(not hits, f"không còn {label}" + ("" if not hits else f" → {hits[0][:80]}"))

# 3. Kiểm chứng on-chain phải trung thực
print("\n=== 3. Trạng thái on-chain phải trung thực ===")
need("chưa có code" in flat_src,
     "deck nói rõ chương trình Anchor CHƯA có code (không được nói 'đã sẵn sàng 100%')")
need("83 / 83" in flat_src, "nêu check_paper_numerics 83/83 (số thật)")
need("360 / 360" in flat_src, "nêu npm test 360/360 (số thật)")

# 4. Định giá phải được đánh dấu là kịch bản
print("\n=== 4. Định giá là kịch bản, không phải cam kết ===")
need(re.search(r"KỊCH BẢN|kịch bản", flat_src) is not None,
     "có ghi chú định giá/dự phóng là kịch bản")

# ── PDF đã render: chỉ khi có pdfplumber ───────────────────────────────────
print("\n=== 5. PDF đã render ===")
try:
    import pdfplumber  # noqa: F401
    have_pdfplumber = True
except ImportError:
    have_pdfplumber = False
    print("   (bỏ qua — không có pdfplumber; cài: pip install pdfplumber)")

if have_pdfplumber:
    if not PDF.exists():
        bad(f"thiếu {PDF.relative_to(ROOT)} — chạy scripts/build_pitch_deck.py")
    else:
        import pdfplumber as _pp
        with _pp.open(PDF) as pdf:
            pages = [(p.extract_text() or "") for p in pdf.pages]
        txt = "\n".join(pages)
        need(len(pages) == 14, f"deck có 14 slide (thấy {len(pages)})")
        for label, pat in BANNED_SRC.items():
            need(not re.search(pat, txt, re.I), f"PDF không còn {label}")
        for label, pats in REQUIRED.items():
            missing = [p for p in pats if p.replace(" ", "") not in txt.replace(" ", "")]
            need(not missing, f"PDF có {label}" + ("" if not missing else f" — thiếu {missing}"))

print()
if FAILS:
    print(f"## ❌ {len(FAILS)}/{OKS + len(FAILS)} kiểm tra THẤT BẠI")
    for f in FAILS:
        print("   -", f)
    sys.exit(1)
print(f"## ✅ {OKS}/{OKS} kiểm tra đạt — pitch deck khớp whitepaper v1.5")
