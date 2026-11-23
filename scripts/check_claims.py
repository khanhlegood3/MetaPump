#!/usr/bin/env python3
"""Cưỡng chế ADR-0023 — chính sách tuyên bố "đầu tiên".

## Vì sao cần

Whitepaper từng có BỐN tuyên bố "lần đầu tiên" trong khi §① của chính nó ghi
"không hứa, chỉ nêu điều khác biệt", và README đặt quy tắc "không có số liệu
không kiểm được". Tuyên bố "đầu tiên" là phủ định toàn cầu — không artifact nào
kiểm được. Đây là tự mâu thuẫn, và văn xuôi sẽ trôi lại mỗi lần sửa.

Ba phép kiểm:

  1. **Không có từ cấm** trong tệp công bố: "đầu tiên", "duy nhất",
     "chưa ai từng", "world's first", "first ever".
  2. **Mọi tuyên bố NEES_DATA phải có dấu hiệu** (chưa có dữ liệu / giả thuyết).
  3. **ADR-0023 phải còn bảng phân loại §4** — nếu ai xoá bảng, chính sách
     mất cơ sở tra cứu.

Chạy: python3 scripts/check_claims.py
"""
from __future__ import annotations

import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent

OKS = 0
FAILS = 0

# Tệp CÔNG BỐ — cấm từ khẳng định tính mới. Không quét tài liệu nội bộ.
CLAIM_FILES = [
    "docs/11-whitepaper/whitepaper-vi.md",
    "docs/11-whitepaper/yellowpaper-vi.md",
    "docs/11-whitepaper/yellowpaper-formal-vi.md",
    "README.md",
    "changelog/README.md",
    "changelog/README.en.md",
    "docs/00-framework/nguyen-ly-don-vi-khanh.md",
    # Tầng hai của cùng nguyên lý. Nó cũng là tệp CÔNG BỐ (nói về "xu hướng",
    # về "đi đầu") nên phải chịu cùng luật. Đã phá thử: chèn "đầu tiên trên
    # thế giới" vào tệp này khi nó CHƯA có trong danh sách ⇒ check vẫn xanh.
    "docs/00-framework/nguyen-ly-don-vi-khanh-tang-hai.md",
]

# Cho phép chứa từ cấm: tài liệu BÀN VỀ chúng, không phải dùng chúng.
ALLOW_EXEMPT = [
    "docs/08-adr/ADR-0023-chinh-sach-tuyen-bo-dau-tien.md",
]

FORBIDDEN = [
    (r"đầu tiên trên thế giới", "đầu tiên trên thế giới"),
    (r"lần đầu tiên", "lần đầu tiên"),
    (r"\bduy nhất trên\b", "duy nhất trên"),
    (r"chưa ai từng", "chưa ai từng"),
    (r"world'?s first", "world's first"),
    (r"\bfirst ever\b", "first ever"),
    # KHÔNG dùng `\bthe first\b`: quá rộng. Câu "before the first disclosure"
    # hay "the first release" không phải tuyên bố tính mới. Chỉ bắt cụm thật
    # sự khẳng định tính mới lần đầu.
    (r"\b(?:is|are|was|be) the first\b", "is/are the first"),
    (r"\bthe first (?:in the world|ever)\b", "the first in the world"),
]

# Câu được phép dùng từ cấm khi nó ĐANG PHỦ ĐỊNH hoặc ĐANG MÔ TẢ chính sách.
#
# Cố ý KHÔNG dùng allowlist rộng: nếu câu chứa "không" ở đâu đó là được phép,
# thì "Game9K không chỉ là đầu tiên mà còn..." sẽ lọt. Chỉ chấp nhận câu mà
# cụm cấm nằm trong ngữ cảnh phủ định RÕ RÀNG ngay trước nó.
NEGATION = re.compile(
    r"(không (phải|được|có)|chưa (phải|là|có)|cấm|tránh|thay vì|không nên|"
    r"never|not|avoid|instead of)\s*$",
    re.I,
)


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


def sentences_with(text: str, pattern: str) -> list[str]:
    """Trả về các câu chứa `pattern`."""
    out = []
    for sent in re.split(r"(?<=[.!?])\s+|\n", text):
        if re.search(pattern, sent, re.I):
            out.append(sent.strip()[:160])
    return out


def main() -> int:
    print("=== ADR-0023 — chính sách tuyên bố 'đầu tiên' ===")

    adr = ROOT / "docs/08-adr/ADR-0023-chinh-sach-tuyen-bo-dau-tien.md"
    if not adr.exists():
        fail("ADR-0023 tồn tại")
        print(f"\n## ❌ {FAILS}/{OKS + FAILS} kiểm tra THẤT BẠI")
        return 1
    ok("ADR-0023 tồn tại")
    adr_text = adr.read_text(encoding="utf-8")

    # --- ADR phải còn bảng phân loại và bảng nguồn đã tra -----------------
    need("## 4. Bảng phân loại tuyên bố hiện có" in adr_text,
         "ADR-0023 còn §4 bảng phân loại tuyên bố")
    need("Đã tìm ở đâu" in adr_text,
         "ADR-0023 ghi rõ ĐÃ TÌM Ở ĐÂU (cơ sở tra cứu)")
    for loai in ("PROVEN", "NO_COUNTEREXAMPLE", "NEEDS_DATA"):
        need(loai in adr_text, f"ADR-0023 định nghĩa loại `{loai}`")
    need("season/phase token" in adr_text
         or "season" in adr_text.lower(),
         "ADR-0023 nêu tương tự gần nhất (season/phase token) — không giấu điểm yếu")

    # --- 1. Quét tệp công bố ----------------------------------------------
    for rel in CLAIM_FILES:
        p = ROOT / rel
        if not p.exists():
            continue
        text = p.read_text(encoding="utf-8")
        for pattern, label in FORBIDDEN:
            hits = sentences_with(text, pattern)
            if not hits:
                continue
            # Mỗi câu: nếu cụm cấm KHÔNG nằm trong ngữ cảnh phủ định ⇒ lỗi
            bad = []
            for s in hits:
                m = re.search(pattern, s, re.I)
                if not m:
                    continue
                before = s[: m.start()]
                # Ngữ cảnh phủ định: trong 40 ký tự trước cụm cấm, HOẶC
                # cụm cấm nằm trong ngoặc kép ngay sau một động từ phủ định
                # ("KHÔNG nói \"chưa ai từng …\""). Trường hợp sau là cách viết
                # ĐÚNG để bác bỏ một tuyên bố sai — phải chấp nhận.
                if NEGATION.search(before[-40:]):
                    continue
                if re.search(r"(không|KHÔNG|chưa)\s+(nói|viết|tuyên bố|khẳng định)\s*[\"'“]", before[-60:], re.I):
                    continue
                bad.append(s)
            if bad:
                fail(f"{rel}: dùng '{label}' như khẳng định — {len(bad)} câu")
                for b in bad[:2]:
                    print(f"       ↳ {b}")

    if FAILS == 0:
        ok(f"không tệp công bố nào khẳng định 'đầu tiên' ({len(CLAIM_FILES)} tệp quét)")

    # --- 2. Tuyên bố NEEDS_DATA phải có dấu hiệu --------------------------
    for rel in ("params.toml",):
        p = ROOT / rel
        if p.exists():
            t = p.read_text(encoding="utf-8")
            n_assumed = len(re.findall(r'source = "assumed"', t))
            n_flag = len(re.findall(r"KHÔNG CÓ NGUỒN", t))
            need(n_assumed == n_flag,
                 f"{rel}: mỗi `source = \"assumed\"` ({n_assumed}) có dấu hiệu "
                 f"'KHÔNG CÓ NGUỒN' ({n_flag})")

    # --- 3. Quy tắc nền của chính sách phải còn trong ADR ----------------
    # (Trước đây tôi kiểm câu này trong ADR-0021 — SAI. ADR-0021 nói về
    # nghịch lý kích thước BuildDiff, không nói về tuyên bố tính mới. Nguyên
    # tắc "không tìm thấy ≠ không tồn tại" là do ADR-0023 đặt ra, nên kiểm ở đây.)
    need("không tìm thấy phản ví dụ" in adr_text.lower()
         or "không tìm thấy" in adr_text.lower(),
         "ADR-0023 còn quy tắc nền 'không tìm thấy ≠ không tồn tại'")

    # --- 4. Nguyên lý đơn vị Khánh: VI và EN phải khớp nhau ---------------
    # PO chọn "Nguyên lý đơn vị Khánh" (VI) / "Khanh's Version Unit" (EN).
    # Lựa chọn này CHỈ hợp lệ nếu tài liệu định nghĩa nói rõ vì sao hai ngôn ngữ
    # khác từ loại — nếu không, người đọc sau sẽ "sửa" nó thành một trong hai
    # và làm mất chủ ý của PO.
    kvu = ROOT / "docs/00-framework/nguyen-ly-don-vi-khanh.md"
    if kvu.exists():
        t = kvu.read_text(encoding="utf-8")
        need("Nguyên lý đơn vị Khánh" in t, "KVU: tệp định nghĩa có tên tiếng Việt")
        need("Khanh's Version Unit" in t, "KVU: tệp định nghĩa có tên tiếng Anh")
        need("KVU" in t, "KVU: tệp định nghĩa có viết tắt")
        need("lựa chọn có chủ ý" in t.lower(),
             "KVU: tệp định nghĩa giải thích VI/EN khác từ loại là CHỦ Ý")
        need("không phải con game" in t, "KVU: tệp định nghĩa có phát biểu một câu")
        need("NO_COUNTEREXAMPLE" in t, "KVU: tệp định nghĩa có phân loại theo ADR-0023")

        # Whitepaper phải dẫn tới tệp định nghĩa — nếu không, bản định nghĩa
        # sẽ trôi khỏi whitepaper và hai nơi nói hai kiểu.
        wp = ROOT / "docs/11-whitepaper/whitepaper-vi.md"
        if wp.exists():
            tw = wp.read_text(encoding="utf-8")
            need("00-framework/nguyen-ly-don-vi-khanh.md" in tw,
                 "KVU: whitepaper dẫn tới tệp định nghĩa")
            need("Nguyên lý đơn vị Khánh" in tw,
                 "KVU: whitepaper gọi đúng tên")
            # Nếu whitepaper dùng tên VI thì phải kèm tên EN — hai tên phải đi cùng nhau
            if "Nguyên lý đơn vị Khánh" in tw:
                need("Khanh's Version Unit" in tw,
                     "KVU: whitepaper có cả tên EN (hai tên đi cùng nhau)")
    else:
        fail("KVU: tệp docs/00-framework/nguyen-ly-don-vi-khanh.md tồn tại")

    # --- 5. llms.txt: mô tả thứ tự đọc phải khớp nhóm thật ----------------
    # Tôi từng viết mô tả 5 nhóm trong khi llms.txt chỉ có 4 — mô tả trôi khỏi
    # thực tế ngay lần commit đầu. Guard này chặn điều đó.
    llms = ROOT / "llms.txt"
    if llms.exists():
        t = llms.read_text(encoding="utf-8")
        heads = re.findall(r"^## (.+)$", t, re.M)
        desc = re.search(r"Cách đọc.*?tựa game", t, re.S)
        if desc and heads:
            d = desc.group(0)
            missing = [h for h in heads if h.strip() not in d]
            need(not missing,
                 f"llms.txt: mô tả 'Cách đọc' liệt kê đúng {len(heads)} nhóm thật")
            for m_ in missing:
                print(f"       ↳ thiếu nhóm: {m_}")
            # Không được có mô tả về thứ tự thư mục nữa
            need("thứ tự thư mục" not in d or "không phải thứ tự thư mục" in d
                 or "không theo số thư mục" in d,
                 "llms.txt: không mô tả thứ tự theo số thư mục như thể đó là ý định")

    total = OKS + FAILS
    if FAILS:
        print(f"\n## ❌ {FAILS}/{total} kiểm tra THẤT BẠI")
        print("Sửa: đổi câu khẳng định thành 'chúng tôi chưa tìm thấy … nếu bạn biết, xin cho biết'")
        return 1
    print(f"\n## ✅ {OKS}/{total} kiểm tra đạt — tuyên bố tính mới tuân ADR-0023")
    return 0


if __name__ == "__main__":
    sys.exit(main())
