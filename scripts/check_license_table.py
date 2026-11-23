#!/usr/bin/env python3
"""Khoá bảng license: license NGUY HIỂM không được mang nhãn "Dùng".

## Vì sao cần — đây là lỗ hổng đã được chứng minh, không phải giả định

`license.yml` cũ kiểm một danh sách **bảy tên repo viết cứng**:

    risky = ['minio', 'grafana', 'valkey', 'redis', 'yellowstone', 'squads', 'playgama']

Nó kiểm *"tên repo X có trong cả README và ADR-0016 không"* — nghĩa là nó kiểm
**sự tồn tại của một cái tên**, không kiểm **điều được nói về license**.

Hệ quả đã đo được (ADR-0036 §1.1, ADR-0037 §1):

  1. Gỡ TOÀN BỘ dòng `CC BY-NC-SA 4.0 — ❌ Không` khỏi bảng ⇒ phép kiểm cũ vẫn
     in "✅ license risk register đồng bộ". Một license **cấm dùng thương mại**
     biến mất khỏi tài liệu mà CI không nói gì.
  2. Thêm một repo **không có LICENSE** với nhãn `✅ Dùng` ⇒ cũng không bị chặn.

## Nguyên tắc

Kiểm **cặp (license, quyết định)**, không kiểm tên. Khi bảng đổi, phép kiểm đổi
theo — không ai phải nhớ cập nhật một danh sách tên.

## Ba luật

  1. **License cấm thương mại / lây nhiễm / không xác định** không được mang nhãn
     bắt đầu bằng ✅ (Dùng). Chúng phải là ❌, 🟡, 👀 hoặc ⚠️.
  2. **"Không có LICENSE"** là trạng thái phải nói ra được. Một dòng ghi
     `NOASSERTION` hoặc `—` hoặc để trống ở cột license là **không rõ**, và không
     rõ thì không được Dùng.
  3. **Mọi dòng phải có nhãn quyết định.** Một dòng không có nhãn là một dòng
     chưa ai quyết — nó sẽ trôi.

Chạy: python3 scripts/check_license_table.py
"""
from __future__ import annotations

import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
TABLE = ROOT / "docs" / "10-opensource" / "README.md"

OKS = 0
FAILS = 0


def ok(msg: str) -> None:
    global OKS
    OKS += 1
    print(f"  ✅ {msg}")


def bad(msg: str) -> None:
    global FAILS
    FAILS += 1
    print(f"  ❌ {msg}")


# ---------------------------------------------------------------- phân loại license
#
# Mỗi mục là (mẫu regex trên cột license, giải thích). Khớp KHÔNG phân biệt hoa
# thường vì bảng viết cả `agpl-3.0` và `AGPL-3.0`.
#
# Cố ý KHÔNG liệt kê tên repo nào. Nếu một repo mới có license CC BY-NC-SA, luật
# này tự áp — đó chính là điều danh sách tên cũ không làm được.

FORBIDDEN_LICENSES = [
    (r"\bcc\s*by[- ]?nc", "CC BY-NC — NonCommercial: cấm dùng thương mại"),
    (r"\bnc[- ]?sa\b", "NC-SA: cấm thương mại + ShareAlike ép cùng license"),
    (r"\bcc\s*by[- ]?nd", "CC BY-ND: NoDerivatives, không được sửa"),
    (r"\bagpl\b", "AGPL: lây nhiễm qua mạng"),
    (r"\bgpl[- ]?3", "GPL-3.0: lây nhiễm"),
    (r"\bsspl\b", "SSPL: không phải open source theo OSI"),
    (r"\brsal", "RSALv2: hạn chế thương mại"),
    (r"\bcommons clause\b", "Commons Clause: cấm bán"),
    (r"\bbsl\b", "BSL/Business Source License: hạn chế thương mại có thời hạn"),
]

AMBIGUOUS_LICENSES = [
    (r"\bnoassertion\b", "NOASSERTION — GitHub không nhận diện được: coi như KHÔNG RÕ"),
    (r"không có license", "không có LICENSE ⇒ mặc định all-rights-reserved"),
    (r"mâu thuẫn", "license mâu thuẫn giữa các nguồn ⇒ không xác định"),
    (r"^—$|^-$", "cột license để trống ⇒ không rõ"),
    (r"^\s*$", "cột license rỗng ⇒ không rõ"),
]

# Nhãn quyết định ĐƯỢC phép đi với license nguy hiểm. Bắt đầu bằng ✅ là KHÔNG được.
SAFE_PREFIXES = ("❌", "🟡", "👀", "⚠️")
DANGEROUS_PREFIX = "✅"

# TUYÊN BỐ MIỄN TRỪ: khi cách dùng loại bỏ nghĩa vụ của license.
#
# `Squads-Protocol/v4` là AGPL-3.0 nhưng dùng **program đã deploy on-chain**: ta
# gọi instruction qua CPI/transaction, không copy code, không sửa program. ADR-0016
# §"Vấn đề 4" đã phân tích và kết luận *"không tạo ra tác phẩm dẫn xuất ⇒ không có
# nghĩa vụ AGPL"*. Nếu luật ở đây mù về cách dùng thì nó chặn đúng một quyết định
# repo đã cân nhắc kỹ — và luật sai sẽ bị tắt, không bị sửa.
#
# Nên: cho phép nhãn ✅ khi nhãn nói RÕ cách dùng an toàn đó. Cụm từ phải chỉ ra
# một trong ba cách loại trừ nghĩa vụ: program đã deploy, không fork, không copy.
# Đây là regex trên NHÃN, nên một repo AGPL mới chỉ được ✅ nếu nó nói ra lý do.
AGPL_EXEMPTION = r"(?:đã deploy|không fork|không copy)"

# Áp cho những license mà CÁCH DÙNG làm thay đổi nghĩa vụ. CC BY-NC và "không có
# LICENSE" KHÔNG nằm ở đây: không có cách dùng nào biến NC thành thương mại được.
USAGE_DEPENDENT = [r"\bagpl\b", r"\bgpl[- ]?3", r"\blgpl\b"]


def parse_rows(text: str):
    """Trả các dòng bảng license: (số_dòng, repo, license, quyết_định).

    Chỉ nhận dòng bắt đầu bằng `| ` và có ít nhất 5 ô — đủ cho bảng 5 cột.
    Bảng khác trong cùng tệp (bảng 2 cột về bài học) bị bỏ qua vì không đủ ô.
    """
    out = []
    for i, line in enumerate(text.splitlines(), 1):
        if not line.startswith("| `"):
            continue
        cells = [c.strip() for c in line.split("|")]
        # cells[0] rỗng (trước | đầu), cells[1]=repo, [2]=stars, [3]=license,
        # [4]=quyết định, [5]=vì sao, [6] rỗng
        if len(cells) < 6:
            continue
        repo = cells[1].strip("`")
        lic = cells[3]
        decision = cells[4]
        out.append((i, repo, lic, decision))
    return out


def main() -> int:
    if not TABLE.exists():
        print(f"❌ không thấy {TABLE}")
        return 1
    text = TABLE.read_text(encoding="utf-8")
    rows = parse_rows(text)

    if not rows:
        print("❌ không đọc được dòng nào của bảng license — cấu trúc bảng đã đổi")
        return 1
    ok(f"đọc được {len(rows)} dòng bảng license")

    # ---- luật 1 + 2: license nguy hiểm / không rõ không được mang ✅
    violations = []
    for line_no, repo, lic, decision in rows:
        low = lic.lower()
        is_dangerous = [(p, w) for p, w in FORBIDDEN_LICENSES if re.search(p, low)]
        is_ambiguous = [(p, w) for p, w in AMBIGUOUS_LICENSES if re.search(p, low)]

        if not (is_dangerous or is_ambiguous):
            continue
        if not decision.startswith(DANGEROUS_PREFIX):
            continue

        # Miễn trừ theo CÁCH DÙNG — chỉ áp cho license mà cách dùng thay đổi nghĩa vụ.
        usage_dependent = any(re.search(p, low) for p in USAGE_DEPENDENT)
        if usage_dependent and re.search(AGPL_EXEMPTION, decision, re.IGNORECASE):
            ok(f"`{repo}`: {lic} nhưng nhãn nêu cách dùng loại trừ nghĩa vụ "
               f"(`{decision}`) — ADR-0016 đã phân tích")
            continue

        why = (is_dangerous or is_ambiguous)[0][1]
        violations.append(f"dòng {line_no} `{repo}`: license `{lic}` ({why}) "
                          f"nhưng nhãn là `{decision}`")

    if violations:
        bad(f"{len(violations)} dòng mang license nguy hiểm/không rõ với nhãn ✅ Dùng:")
        for v in violations:
            print(f"       • {v}")
        print("\n     Sửa: đổi nhãn sang ❌ / 🟡 / 👀, hoặc xác minh lại license.")
        print("     Không sửa bằng cách xoá dòng — xoá dòng là đúng lỗi đã xảy ra.")
    else:
        ok("không có license nguy hiểm/không rõ nào mang nhãn ✅ Dùng")

    # ---- luật 3: mọi dòng phải có nhãn
    no_decision = [(n, r) for n, r, _l, d in rows if not d.strip()]
    if no_decision:
        bad(f"{len(no_decision)} dòng không có nhãn quyết định: "
            + ", ".join(f"dòng {n} `{r}`" for n, r in no_decision))
    else:
        ok("mọi dòng đều có nhãn quyết định")

    # ---- luật 4: license CẤM phải CÓ MẶT nếu repo đã đọc nó.
    #
    # Đây là luật khó nhất và là luật quan trọng nhất. Ba luật trên chỉ kiểm những
    # dòng ĐANG CÓ — nên ai xoá cả dòng thì chúng im lặng. Đó đúng là lỗi đã xảy ra
    # (ADR-0036 §1.1): gỡ toàn bộ dòng CC BY-NC-SA ⇒ phép kiểm cũ vẫn xanh.
    #
    # Cách vá: một danh sách NHÓM LICENSE đã từng được đọc và đã được quyết. Nếu
    # bảng không còn dòng nào cho nhóm đó, ai đó đã xoá nó — và phải nói ra.
    #
    # Giới hạn phải nói rõ: đây vẫn là kiểm "có mặt", không phải kiểm "đúng". Nó
    # không biết một license MỚI chưa từng ai đọc. Nhưng nó bắt được đúng kiểu xoá
    # đã xảy ra, mà bốn luật kia không bắt.
    REQUIRED_FAMILIES = [
        (r"cc\s*by[- ]?nc", "CC BY-NC-SA (awesome-ai-agents) — ADR-0036"),
        (r"không có license|noassertion", "không có LICENSE (awesome-ai-sdks) — ADR-0037"),
        (r"\bagpl\b", "AGPL (Squads v4 · MinIO · Grafana · yellowstone) — ADR-0016"),
        (r"\bgpl[- ]?3", "GPL-3.0 — ADR-0016"),
    ]

    for pattern, label in REQUIRED_FAMILIES:
        present = any(re.search(pattern, lic.lower()) for _n, _r, lic, _d in rows)
        if present:
            ok(f"còn dòng cho nhóm license: {label}")
        else:
            bad(f"KHÔNG còn dòng nào cho nhóm license: {label}. "
                "Nếu đây là xoá có chủ ý, sửa luật này VÀ ghi lý do vào ADR — "
                "đừng để nó im lặng.")

    # ---- luật 5: khi API KHÔNG xác nhận license, bảng phải NÓI RA.
    #
    # `theshaneobrien/tickle` ghi `CC BY-NC-SA 4.0` nhưng GitHub API trả
    # `license: null` và không có file `LICENSE` — license nằm trong README
    # (`docs/10-opensource/README.md` §2.1). Nhãn ❌ vẫn đúng, nhưng người đọc
    # không thể biết API không thấy gì. Một dòng trông chắc chắn mà thực ra
    # chưa được máy xác nhận là đúng kiểu sai nguy hiểm nhất.
    #
    # Đánh dấu: thêm `⚠️ *API: null*` vào cột license. Luật này bắt buộc dấu
    # đó có mặt khi — và chỉ khi — license KHÔNG đến từ file `LICENSE`.
    API_NULL_MARK = "API: `null`"

    # DANH SÁCH BẮT BUỘC — cùng lý do với REQUIRED_FAMILIES ở luật 4.
    #
    # Bản đầu của luật 5 chỉ kiểm "dòng nào ĐANG có dấu thì đúng", nên gỡ dấu đi
    # là nó im lặng. Đây là lần thứ BA trong cùng một tệp mắc đúng lỗi này
    # (luật 1–3 với việc xoá dòng, luật 4 với việc xoá nhóm, luật 5 với việc xoá
    # dấu). Mỗi mục dưới đây là một repo đã ĐO được: license không nằm trong file
    # `LICENSE`. Muốn bỏ một mục thì phải chứng minh lại bằng API, rồi sửa tệp này.
    REQUIRED_API_NULL_MARKS = {
        "theshaneobrien/tickle": "CC BY-NC-SA chỉ nằm trong README (dòng 185–187); "
                                 "API trả null, /license 404, không có file LICENSE — §2.1",
    }

    marked = {r: lic for _n, r, lic, _d in rows}
    for repo, why in REQUIRED_API_NULL_MARKS.items():
        lic = marked.get(repo)
        if lic is None:
            bad(f"`{repo}` không còn trong bảng — nó phải ở đó (luật 4 không phủ repo này)")
        elif API_NULL_MARK in lic:
            ok(f"`{repo}` ghi rõ API trả `null` — {why}")
        else:
            bad(f"`{repo}` MẤT dấu `{API_NULL_MARK}`. License của nó không đến từ file "
                f"`LICENSE` ({why}), nên dòng đó đang trông chắc chắn hơn thực tế. "
                "Thêm lại dấu, đừng xoá dấu.")


    # ---- luật bổ sung: license đã biết phải được ghi đúng trạng thái "không có"
    # Nếu bảng nói "Không có LICENSE" thì phải có ít nhất một dòng như vậy — nếu
    # không, có thể ai đó đã xoá nó. Đây là chống đúng lỗi ADR-0037 ghi lại.
    has_no_license = any(re.search(r"không có license|noassertion", lic.lower())
                         for _n, _r, lic, _d in rows)
    if has_no_license:
        ok("bảng có ít nhất một dòng ghi rõ 'không có LICENSE'/'NOASSERTION'")
    else:
        bad("bảng KHÔNG còn dòng nào ghi 'không có LICENSE'. "
            "Đây là trạng thái đã từng bị xoá mà không ai biết — kiểm lại.")

    print()
    if FAILS:
        print(f"## ❌ {FAILS} kiểm tra THẤT BẠI ({OKS} đạt)")
        return 1
    print(f"## ✅ {OKS}/{OKS} kiểm tra đạt — bảng license khớp luật")
    return 0


if __name__ == "__main__":
    sys.exit(main())
