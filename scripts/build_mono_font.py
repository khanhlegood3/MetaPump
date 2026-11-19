#!/usr/bin/env python3
"""
Vá một font monospace đủ dấu tiếng Việt, giữ đúng độ rộng ô.

VẤN ĐỀ THẬT (đã gặp, không phải giả định)
=========================================
`DejaVuSansMono.ttf` thiếu 25 ký tự tiếng Việt — trong đó có `ả` (U+1EA3) và
`ở` (U+1EDF). Hệ quả khi in PDF: trong sơ đồ ASCII, `giảm sút` ra `gi□m sút`
và `đang mở` ra `đang m□`.

Nguy hiểm của lỗi này: nó CHỈ xảy ra trong block code (mono) — phần văn bản
dùng DejaVu Sans vẫn đẹp. Ở cỡ 7.4pt, ô vuông nhỏ đến mức rất dễ bỏ qua khi
duyệt bằng mắt. Tài liệu gửi nhà đầu tư mà có ô vuông là mất điểm.

CÁCH VÁ
=======
1. Lấy glyph thiếu từ `DejaVuSans.ttf` (cùng unitsPerEm = 2048 nên không phải
   scale theo em).
2. Font mono có advance hẹp hơn Sans (1233 vs 1255). Nếu chỉ copy sang, ký tự
   sẽ rộng hơn ô và sơ đồ ASCII bị lệch cột.
   ⇒ NÉN NGANG bằng transform, giữ nguyên chiều cao.
3. Ghi lại hmtx = advance của mono để ReportLab coi nó là ô vuông chuẩn.
4. Dấu thanh của tiếng Việt nằm CAO HƠN thân chữ (`ả` = `a` + hook above).
   Khi nén ngang thì dấu vẫn đúng; nhưng glyph composite có offset riêng nên
   phải nén cả glyph con — dùng `fontTools.pens` + transform là gọn nhất.

Chạy: python3 scripts/build_mono_font.py
Sinh ra: portal/content/fonts/DejaVuSansMono-Vietnamese.ttf
"""
from __future__ import annotations

import sys
from pathlib import Path

try:
    from fontTools.pens.transformPen import TransformPen
    from fontTools.pens.ttGlyphPen import TTGlyphPen
    from fontTools.ttLib import TTFont
except ImportError:
    sys.exit("❌ Thiếu fonttools. Cài: pip install fonttools")

ROOT = Path(__file__).resolve().parent.parent
SRC_MONO = Path("/usr/share/fonts/truetype/dejavu/DejaVuSansMono.ttf")
SRC_SANS = Path("/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf")
OUT = ROOT / "portal/content/fonts/DejaVuSansMono-Vietnamese.ttf"

# Ký tự cần bổ sung. Lấy tự động theo cmap thay vì liệt kê tay, để tái dùng
# được khi tài liệu có thêm chữ mới.
EXTRA_RANGES = [
    (0x1EA0, 0x1EF9),   # Latin Extended Additional (khối chữ Việt)
    (0x2460, 0x2473),   # ① ② ③ …
    (0x2705, 0x2705), (0x274C, 0x274C),   # ✅ ❌
    (0x1F7E1, 0x1F7E1),  # 🟡
]


def main() -> int:
    if not SRC_MONO.exists() or not SRC_SANS.exists():
        print("❌ Thiếu font nguồn DejaVu")
        return 1

    mono = TTFont(str(SRC_MONO))
    sans = TTFont(str(SRC_SANS))
    mono_cmap = mono.getBestCmap()
    sans_cmap = sans.getBestCmap()

    targets = []
    for lo, hi in EXTRA_RANGES:
        for cp in range(lo, hi + 1):
            if cp in sans_cmap and cp not in mono_cmap:
                targets.append(cp)

    if not targets:
        print("✅ Font mono đã đủ glyph — không cần vá.")
        return 0

    mono_adv = mono["hmtx"]["a"][0]          # advance chuẩn của ô mono
    sans_adv = sans["hmtx"][sans_cmap[ord("a")]][0]
    # Hệ số nén: rộng mono / rộng sans. Nhỏ hơn 1 ⇒ co lại vừa ô.
    squeeze = mono_adv / sans_adv

    glyf = mono["glyf"]
    hmtx = mono["hmtx"]
    gs_mono = mono.getGlyphSet()
    gs_sans = sans.getGlyphSet()
    added = []

    for cp in targets:
        src_name = sans_cmap[cp]
        # Tên glyph: dùng quy ước uniXXXX để không đụng tên có sẵn.
        new_name = f"uni{cp:04X}" if cp > 0xFFFF else f"uni{cp:04X}"

        # Dựng contour: vẽ glyph sans qua TransformPen (nén ngang, giữ dọc).
        pen = TTGlyphPen(gs_mono)
        tpen = TransformPen(pen, (squeeze, 0, 0, 1, 0, 0))
        gs_sans[src_name].draw(tpen)
        glyph = pen.glyph()

        if glyph.numberOfContours == 0 and not hasattr(glyph, "data"):
            # composite không dựng được bằng pen ⇒ bỏ qua, không tạo glyph rỗng
            continue

        glyf[new_name] = glyph
        # advance phải bằng ô mono, nếu không sơ đồ lệch cột
        hmtx[new_name] = (mono_adv, glyph.xMin if hasattr(glyph, "xMin") else 0)

        for table in mono["cmap"].tables:
            if table.isUnicode():
                table.cmap[cp] = new_name
        added.append(cp)

    mono.setGlyphOrder(mono.getGlyphOrder() + [])  # giữ nguyên thứ tự

    OUT.parent.mkdir(parents=True, exist_ok=True)
    mono.save(str(OUT))

    print(f"✅ {OUT.relative_to(ROOT)}")
    print(f"   Bổ sung {len(added)} glyph · advance giữ ở {mono_adv} · nén ngang ×{squeeze:.4f}")

    # Tự kiểm: mở lại file đã ghi và khẳng định đủ ký tự
    check = TTFont(str(OUT)).getBestCmap()
    still_missing = [cp for cp in targets if cp not in check]
    if still_missing:
        print(f"   ⚠️  vẫn thiếu: {[hex(c) for c in still_missing]}")
        return 1
    print("   Tự kiểm: mọi glyph cần thiết đã có trong file ghi ra.")
    return 0


if __name__ == "__main__":
    sys.exit(main())
