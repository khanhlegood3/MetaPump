#!/usr/bin/env python3
"""Khoá `changelog/README.md` — nhật ký thay đổi Giao thức Game9K.

## Vì sao cần

Nhật ký công khai là chỗ dễ trôi nhất: nó không chặn build, không làm đỏ test,
nên sẽ bị sửa tuỳ tiện — thêm một mục thiếu bằng chứng, hoặc ghi một con số
không ai kiểm được.

Phép kiểm này giữ ba thứ máy kiểm được:

  1. Mỗi mục có đủ **4 trường** (Ngày, Loại, Bằng chứng, Ảnh hưởng).
  2. Ngày theo thứ tự **giảm dần** (mới nhất trên cùng).
  3. **Không có số tiền** (SOL, lamports, USD) chừng nào PO chưa quyết §5.

Điều 3 quan trọng nhất: công bố số escrow/doanh thu theo launch có thể bị đọc là
thông tin tác động quyết định đầu tư. Chưa có luật sư xem thì CI chặn.

Chạy: python3 scripts/check_changelog.py
"""
from __future__ import annotations

import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
LOG = ROOT / "changelog" / "README.md"

OKS = 0
FAILS = 0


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


def main() -> int:
    print("=== changelog/ — nhật ký giao thức ===")

    if not LOG.exists():
        fail("changelog/README.md tồn tại")
        print(f"\n## ❌ {FAILS}/{OKS + FAILS} kiểm tra THẤT BẠI")
        return 1
    ok("changelog/README.md tồn tại")

    text = LOG.read_text(encoding="utf-8")
    flat = " ".join(text.split())

    # --- Phân tách hai loại nhật ký: phải nói rõ, không được gộp -------------
    need("versions.changelog" in text,
         "nói rõ nhật ký game nằm ở `versions.changelog`, không ở đây")
    need("Không ghi" in text or "KHÔNG chứa" in flat,
         "có mục nói rõ nhật ký này KHÔNG chứa gì")

    # --- Các mục: "### YYYY-MM-DD · `loại`" ---------------------------------
    entries = re.findall(
        r"^### (\d{4}-\d{2}-\d{2}) · `(\w+)`(.*)$", text, re.M)
    need(len(entries) >= 1, f"có ít nhất 1 mục ({len(entries)} mục)")

    VALID_TYPES = {"params", "gate", "program", "spec", "breaking"}
    for date, typ, rest in entries:
        short = f"{date} {rest.strip()[:40]}"
        need(typ in VALID_TYPES, f"mục [{short}] có loại hợp lệ ({typ})")

        # Cắt thân mục: từ heading này tới heading kế tiếp (### hoặc ##)
        start = text.index(f"### {date} · `{typ}`")
        nxt = re.search(r"^##", text[start + 4:], re.M)
        body = text[start: start + 4 + (nxt.start() if nxt else len(text))]

        # 4 trường bắt buộc
        need("**Loại**" in body, f"mục [{short}] có trường Loại")
        need("**Bằng chứng**" in body, f"mục [{short}] có trường Bằng chứng")
        need("**Ảnh hưởng**" in body, f"mục [{short}] có trường Ảnh hưởng")

        # Bằng chứng phải trỏ tới thứ kiểm được: PR, commit, hoặc chữ ký
        ev = re.search(r"\*\*Bằng chứng\*\*\s*\|(.*?)\|", body, re.S)
        if ev:
            val = ev.group(1)
            has_source = bool(re.search(r"#\d+|sig:|commit|`[^`]+\.(mjs|py|md)`", val))
            need(has_source,
                 f"mục [{short}] bằng chứng trỏ tới PR/commit/chữ ký/tệp")

    # --- Ngày giảm dần ------------------------------------------------------
    dates = [d for d, _, _ in entries]
    need(dates == sorted(dates, reverse=True),
         f"ngày theo thứ tự giảm dần ({dates[:3]}…)")

    # --- Không có số tiền khi PO chưa quyết §5 -----------------------------
    # Bỏ phần §5 (nơi ĐƯỢC nhắc tới tiền như một câu hỏi mở) trước khi quét.
    body_only = text
    if "## 5." in body_only:
        body_only = body_only[: body_only.index("## 5.")]
    # Bỏ phần §1 (bảng "không ghi gì" — được phép nêu tên khái niệm)
    if "## 2." in body_only:
        head, rest = body_only.split("## 2.", 1)
        body_only = rest

    money = re.findall(r"\b\d[\d.,]*\s*(?:SOL|USD|USDC)\b|\b\d[\d.,]*\s*lamports?\b",
                       body_only)
    need(not money,
         f"không có số tiền trong mục nhật ký (thấy: {money[:3]})" if money
         else "không có số tiền trong mục nhật ký")

    # --- §5 phải tồn tại: ba câu chưa quyết không được lặng lẽ biến mất -----
    need("## 5." in text and "chưa quyết" in flat.lower(),
         "có §5 ghi rõ ba câu CHƯA quyết (không tự quyết thay PO)")

    total = OKS + FAILS
    if FAILS:
        print(f"\n## ❌ {FAILS}/{total} kiểm tra THẤT BẠI")
        return 1
    print(f"\n## ✅ {OKS}/{total} kiểm tra đạt — nhật ký giao thức hợp lệ")
    return 0


if __name__ == "__main__":
    sys.exit(main())
