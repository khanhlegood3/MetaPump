#!/usr/bin/env python3
"""Khoá `changelog/` — nhật ký giao thức, kênh công bố chính thức cho nhà đầu tư.

## Vì sao cần

Nhật ký công khai không chặn build, không làm đỏ test, nên sẽ trôi tuỳ tiện. Nhưng
từ 2026-11-21 nó là **kênh công bố chính thức cho nhà đầu tư** — một mục sai không
phải lỗi chính tả, mà là công bố sai.

Phép kiểm khoá BỐN thứ máy kiểm được:

  1. Mỗi mục có đủ 4 trường (Ngày, Loại, Bằng chứng, Ảnh hưởng); ngày giảm dần.
  2. **Số tiền phải kèm câu query hoặc chữ ký.** "Đã trả 50 SOL" không có bằng
     chứng là lời khai, không phải số liệu.
  3. **Không lộ số của một launch**: mục nào nêu số tiền thì phải là tổng hợp,
     không được gắn với một launch cụ thể.
  4. **Bản tiếng Việt và tiếng Anh phải khớp**: cùng số mục, cùng ngày, cùng loại.

Chạy: python3 scripts/check_changelog.py
"""
from __future__ import annotations

import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
LOG_VI = ROOT / "changelog" / "README.md"
LOG_EN = ROOT / "changelog" / "README.en.md"

OKS = 0
FAILS = 0

VALID_TYPES = {"params", "gate", "program", "spec", "breaking", "metrics", "correction"}

# Loại bắt buộc phải có trong quy trình: `correction` là cơ chế sửa mà không xoá.
REQUIRED_TYPES_IN_DOC = {"metrics", "correction"}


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


def entries_of(text: str) -> list[tuple[str, str, str]]:
    return re.findall(r"^### (\d{4}-\d{2}-\d{2}) · `(\w+)`(.*)$", text, re.M)


def body_of(text: str, date: str, typ: str, rest: str) -> str:
    marker = f"### {date} · `{typ}`{rest}"
    start = text.find(marker)
    if start < 0:
        return ""
    nxt = re.search(r"^##", text[start + 4:], re.M)
    return text[start: start + 4 + (nxt.start() if nxt else len(text))]


def section(text: str, start: str, end: str | None) -> str:
    i = text.find(start)
    if i < 0:
        return ""
    if end is None:
        return text[i:]
    j = text.find(end, i)
    return text[i:j] if j > 0 else text[i:]


def main() -> int:
    print("=== changelog/ — nhật ký giao thức ===")

    for p, label in ((LOG_VI, "tiếng Việt"), (LOG_EN, "tiếng Anh")):
        if not p.exists():
            fail(f"changelog/{p.name} ({label}) tồn tại")
            print(f"\n## ❌ {FAILS}/{OKS + FAILS} kiểm tra THẤT BẠI")
            return 1
        ok(f"changelog/{p.name} ({label}) tồn tại")

    vi = LOG_VI.read_text(encoding="utf-8")
    en = LOG_EN.read_text(encoding="utf-8")
    flat_vi = " ".join(vi.split())

    # --- 1. Hai loại nhật ký phải tách bạch rõ ------------------------------
    need("versions.changelog" in vi,
         "[vi] nói rõ nhật ký game nằm ở `versions.changelog`")
    need("versions.changelog" in en,
         "[en] nói rõ nhật ký game nằm ở `versions.changelog`")
    need("Không ghi" in vi or "KHÔNG chứa" in flat_vi,
         "[vi] có mục nói rõ nhật ký này KHÔNG chứa gì")

    # --- 2. Quyết định của PO phải hiện diện trong tài liệu ------------------
    need("kênh công bố chính thức" in flat_vi,
         "[vi] ghi rõ đây là kênh công bố chính thức cho nhà đầu tư")
    need("official disclosure channel" in en,
         "[en] ghi rõ đây là kênh công bố chính thức")
    need(re.search(r"chặt hơn PR thường", flat_vi) is not None,
         "[vi] ghi rõ quy trình sửa chặt hơn PR thường")
    need("stricter than a normal PR" in en,
         "[en] ghi rõ quy trình sửa chặt hơn PR thường")

    # --- 3. Loại mục hợp lệ, gồm cả `metrics` và `correction` ---------------
    entries = entries_of(vi)
    need(len(entries) >= 1, f"[vi] có ít nhất 1 mục ({len(entries)} mục)")
    for date, typ, rest in entries:
        short = f"{date} {rest.strip()[:40]}"
        need(typ in VALID_TYPES, f"mục [{short}] có loại hợp lệ ({typ})")

    # `correction` phải tồn tại như CƠ CHẾ, không chỉ như tên loại trong bảng.
    need("correction" in vi and "không xoá mục cũ" in flat_vi.lower()
         or "KHÔNG xoá mục cũ" in vi or "không xoá" in flat_vi,
         "[vi] có cơ chế `correction`: sửa mà không xoá mục cũ")
    need("correction" in en and "never delete" in en.lower(),
         "[en] có cơ chế `correction`: sửa mà không xoá mục cũ")
    for t in REQUIRED_TYPES_IN_DOC:
        need(f"`{t}`" in vi, f"[vi] có loại `{t}` trong bảng loại")

    # --- 4. Mỗi mục đủ 4 trường; bằng chứng phải truy được ------------------
    for date, typ, rest in entries:
        short = f"{date} {rest.strip()[:40]}"
        body = body_of(vi, date, typ, rest)
        need("**Loại**" in body, f"mục [{short}] có trường Loại")
        need("**Bằng chứng**" in body, f"mục [{short}] có trường Bằng chứng")
        need("**Ảnh hưởng**" in body, f"mục [{short}] có trường Ảnh hưởng")
        ev = re.search(r"\*\*Bằng chứng\*\*\s*\|(.*?)\|", body, re.S)
        if ev:
            val = ev.group(1)
            # Bằng chứng hợp lệ: PR (#123), chữ ký (sig:), commit, tệp trong
            # repo, câu query SQL, hoặc quyết định của PO.
            need(bool(re.search(
                r"#\d+|sig:|commit|`SELECT|`[^`]+\.(mjs|py|md)`|quyết định PO", val)),
                 f"mục [{short}] bằng chứng trỏ tới PR/commit/chữ ký/tệp")

    # --- CHỐNG LÁCH: mọi heading `###` trong §5 phải đúng định dạng ---------
    # Nếu heading sai định dạng (thiếu `·` trước loại), nó KHÔNG khớp regex ở
    # trên ⇒ mục đó bị bỏ qua hoàn toàn, kể cả kiểm số tiền. Đó là đường lách:
    # viết số tiền rồi format heading sai là CI xanh. Kiểm riêng phần này.
    log_body_headings = re.findall(r"^### (.+)$", section(vi, "## 5. Nhật ký", "## 6."), re.M)
    need(len(log_body_headings) == len(entries),
         f"mọi heading trong §5 đúng định dạng (thấy {len(log_body_headings)}, "
         f"khớp regex {len(entries)})")
    for h in log_body_headings:
        if not re.match(r"^\d{4}-\d{2}-\d{2} · `\w+`", h):
            fail(f"heading sai định dạng: `### {h[:50]}`")

    dates = [d for d, _, _ in entries]
    need(dates == sorted(dates, reverse=True),
         f"[vi] ngày theo thứ tự giảm dần ({dates[:3]}…)")

    # --- 5. SỐ TIỀN: phải có query/chữ ký, và phải là tổng hợp --------------
    # Quét TOÀN BỘ mục, gồm cả bảng 4 trường — số tiền thường nằm ở trường
    # "Ảnh hưởng" chứ không phải đoạn văn dưới bảng. Chỉ bỏ §1/§2/§6 (quy tắc,
    # nơi ĐƯỢC phép nêu khái niệm tiền mà không cần query).
    log_body = section(vi, "## 5. Nhật ký", "## 6.")
    money_re = re.compile(r"\b\d[\d.,]*\s*(?:SOL|USD|USDC)\b|\b\d[\d.,]*\s*lamports?\b")
    found_money = money_re.findall(log_body)
    if found_money:
        # Có số tiền ⇒ mục chứa nó phải có `sig:` hoặc `query`.
        for date, typ, rest in entries:
            body = body_of(vi, date, typ, rest)
            if money_re.search(body):
                short = f"{date} {rest.strip()[:40]}"
                need(bool(re.search(r"sig:|`SELECT|query", body, re.I)),
                     f"mục [{short}] có số tiền ⇒ phải kèm chữ ký hoặc query")
                # Chống lộ số của một launch: không được nêu slug/tên launch cụ thể
                # cạnh con số. Tên launch là chuỗi trong backtick ngay sau số tiền
                # thường là dấu hiệu — kiểm mềm: cảnh báo nếu có "launch" + số tiền.
                need(not re.search(r"launch [`\w-]+[^.]{0,80}\d[\d.,]*\s*SOL", body, re.I),
                     f"mục [{short}] không gắn số tiền với một launch cụ thể")
        ok(f"có {len(found_money)} con số tiền, tất cả kèm bằng chứng")
    else:
        ok("[vi] chưa có con số tiền nào trong nhật ký (đúng: chưa tới kỳ công bố)")

    # --- 6. Ràng buộc ẩn danh + độ trễ phải được ghi ---------------------
    need(re.search(r"<\s*3 launch", flat_vi) is not None,
         "[vi] có ràng buộc ẩn danh: ô < 3 launch thì gộp")
    need("theo **tháng**" in vi or "theo tháng" in flat_vi,
         "[vi] công bố theo tháng, không theo ngày")
    need("Not yet legally reviewed" in en or "Chưa qua thẩm định pháp lý" in vi,
         "có dòng đánh dấu 'chưa qua thẩm định pháp lý' cho mục số liệu")

    # --- 7. Hai bản phải khớp: cùng số mục, cùng (ngày, loại) --------------
    en_entries = entries_of(en)
    need(len(en_entries) == len(entries),
         f"hai bản cùng số mục (vi={len(entries)}, en={len(en_entries)})")
    pairs_vi = [(d, t) for d, t, _ in entries]
    pairs_en = [(d, t) for d, t, _ in en_entries]
    need(pairs_vi == pairs_en,
         "hai bản cùng thứ tự (ngày, loại)")

    # Mỗi mục tiếng Anh cũng phải đủ trường
    for date, typ, rest in en_entries:
        body = body_of(en, date, typ, rest)
        short = f"[en] {date} {rest.strip()[:30]}"
        need("**Type**" in body, f"{short} có trường Type")
        need("**Evidence**" in body, f"{short} có trường Evidence")
        need("**Impact**" in body, f"{short} có trường Impact")

    # --- 8. §6 luật sư không được lặng lẽ biến mất -------------------------
    need("## 6." in vi and ("luật sư" in flat_vi or "counsel" in flat_vi.lower()),
         "[vi] có §6 ghi rõ ba điểm còn cần luật sư")
    need("## 6." in en and "counsel" in en.lower(),
         "[en] có §6 ghi rõ ba điểm còn cần luật sư")

    total = OKS + FAILS
    if FAILS:
        print(f"\n## ❌ {FAILS}/{total} kiểm tra THẤT BẠI")
        return 1
    print(f"\n## ✅ {OKS}/{total} kiểm tra đạt — nhật ký giao thức hợp lệ")
    return 0


if __name__ == "__main__":
    sys.exit(main())
