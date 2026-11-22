#!/usr/bin/env python3
"""build.py — nhúng lõi mô phỏng vào `game.html`. Đóng Q59.

VẤN ĐỀ Q59
----------
`game.html` phải chạy được từ `file://` (ES module bị CORS chặn) và trong OBS Browser
Source (không có build step). Nên không thể `import` từ `src/engine/`. Bản đầu tôi chép
tay lõi sang — nghĩa là **hai bản có thể trôi khỏi nhau** và không test nào bắt được.

CÁCH GIẢI
---------
Không chép tay nữa. `game.html` là **đầu ra sinh tự động** từ `src/`. Script này chèn
nội dung `src/engine/rng.mjs` và `src/engine/race.mjs` vào giữa hai dấu `build:src:`.

Từ nay:
  - Sửa lõi ⇒ chạy `python3 starter-kit/build.py` ⇒ `game.html` cập nhật.
  - CI chạy `--check`: nếu `game.html` lệch khỏi nguồn ⇒ ĐỎ.

Đây đúng mẫu `generate_llms_txt.py --check` của repo (xem AGENTS.md: "sửa nguồn, không
sửa bản dựng").

Dùng:
    python3 starter-kit/build.py            # ghi đè game.html
    python3 starter-kit/build.py --check     # chỉ kiểm, exit 1 nếu lệch
"""
from __future__ import annotations

import re
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
GAME = HERE / "game.html"

# Thứ tự QUAN TRỌNG: rng.mjs trước (race.mjs dùng makeRng/seedFromString).
SOURCES = [
    HERE / "src" / "engine" / "rng.mjs",
    HERE / "src" / "engine" / "race.mjs",
    HERE / "src" / "bridge" / "nonce.mjs",
]

START = "/* <<<BUILD:START>>> */"
END = "/* >>>BUILD:END<<< */"
HEADER = ("/* build:src:{rel} — SINH TỰ ĐỘNG, đừng sửa tay.\n"
          " * Nguồn: starter-kit/src/{rel}\n"
          " * Sinh lại: python3 starter-kit/build.py */")


def strip_export(src: str) -> str:
    """Bỏ `export ` ở đầu khai báo — trong IIFE không cần, và `export` ngoài module là lỗi cú pháp."""
    src = re.sub(r"^export\s+(?=(?:const|let|var|function|class|async)\b)", "", src, flags=re.M)
    # Bỏ dòng import tương đối: nội dung đã được nối liền trong cùng một khối.
    src = re.sub(r"^import\s+[^;]+;\s*$", "", src, flags=re.M)
    # named re-export / export {…} để nguyên sẽ lỗi trong script thường
    src = re.sub(r"^export\s*\{[^}]*\}\s*;?\s*$", "", src, flags=re.M)
    return src.strip()


def build() -> str:
    html = GAME.read_text(encoding="utf-8")
    i, j = html.find(START), html.find(END)
    if i < 0 or j < 0 or j < i:
        sys.exit(f"❌ không tìm thấy cặp dấu BUILD:START / BUILD:END trong game.html")

    parts = []
    for path in SOURCES:
        rel = str(path.relative_to(HERE / "src"))
        parts.append(HEADER.format(rel=rel) + "\n" + strip_export(path.read_text(encoding="utf-8")))
    # Idempotent: thay TOÀN BỘ vùng giữa hai dấu, không chèn thêm marker.
    return html[: i + len(START)] + "\n" + "\n\n".join(parts) + "\n" + html[j:]


def main() -> int:
    check = "--check" in sys.argv
    current = GAME.read_text(encoding="utf-8")
    new = build()

    if check:
        if current != new:
            # Tìm dòng đầu tiên lệch, để thông điệp có ích.
            for i, (a, b) in enumerate(zip(current.splitlines(), new.splitlines()), 1):
                if a != b:
                    print(f"❌ game.html LỆCH khỏi src/ tại dòng {i}:")
                    print(f"   trong tệp : {a[:100]}")
                    print(f"   nên là    : {b[:100]}")
                    break
            print("\nChạy: python3 starter-kit/build.py")
            return 1
        print("✅ game.html khớp src/ — bản nhúng không trôi")
        return 0

    if current == new:
        print("✅ game.html đã khớp src/, không cần ghi")
        return 0
    GAME.write_text(new, encoding="utf-8")
    print(f"✅ đã sinh lại game.html ({len(new.encode())} B)")
    return 0


if __name__ == "__main__":
    sys.exit(main())
