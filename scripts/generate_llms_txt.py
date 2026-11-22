#!/usr/bin/env python3
"""Sinh `llms.txt` phân tầng cho tài liệu Game9K.

## Vì sao làm cái này

Tài liệu Game9K là 18 thư mục, 70+ tệp Markdown, và **97 endpoint** trong
`openapi.yaml`. Không có index thì một LLM (hoặc người mới) phải đọc cả cây thư
mục để biết cái gì ở đâu — và nó sẽ đọc sai thứ tự, bắt đầu từ ADR thay vì từ
tổng quan.

`llms.txt` là quy ước (llmstxt.org) để một mô hình biết **nên đọc gì trước**.
Bản này học từ `chainstack/dev-portal` ba điều:

  1. **Phân tầng, không một tệp phẳng.** Một tệp phẳng sẽ phình và bị cắt cụt.
     Ở đây: `llms.txt` ở gốc là mục lục nhỏ, mỗi phần một `docs/<phần>/llms.txt`
     liệt kê trang của phần đó.
  2. **Thứ tự theo mức dùng, không theo alphabet.** Mô hình chỉ đọc phần đầu;
     phần quan trọng phải đứng trước.
  3. **`--check` để CI bắt tài liệu cũ.** Không có nó, file sẽ lỗi thời sau 2 PR.

## KHÁC Chainstack ở đâu (không copy mù)

Chainstack đọc danh sách trang từ `docs.json` (điều hướng Mintlify) và trỏ link
tới `.md` do Mintlify phục vụ. Game9K **không dùng Mintlify** và **không có
`docs.json`** — nên ở đây nguồn sự thật là **chính cây `docs/`** cộng với
`openapi.yaml` cho phần API. Link trỏ tới tệp `.md` **trong repo** (GitHub blob),
không phải URL docs giả định — vì chưa có site docs công khai.

## Chạy

    python3 scripts/generate_llms_txt.py           # ghi llms.txt + docs/*/llms.txt
    python3 scripts/generate_llms_txt.py --check   # exit 1 nếu bản đã commit lỗi thời
"""
from __future__ import annotations

import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
DOCS = ROOT / "docs"
BLOB = "https://github.com/lexuankhanh1612/MetaPump/blob/main"

# Thứ tự phần — theo MỨC DÙNG, không theo số thư mục.
# Mô hình đọc phần đầu của tệp, nên thứ tự này là quyết định thiết kế.
# Chainstack xếp protocol có traffic cao nhất lên trước; tương đương ở đây là
# đọc hiểu sản phẩm trước, rồi mới tới hợp đồng và quyết định.
SECTIONS: list[tuple[str, str, str]] = [
    # (khoá, đường dẫn tương đối, nhãn)
    ("start", "", "Bắt đầu đọc"),
    ("whitepaper", "11-whitepaper", "Đặc tả kỹ thuật (yellow paper, white paper)"),
    ("requirements", "01-requirements", "Yêu cầu & phạm vi"),
    ("contracts", "05-contracts", "Hợp đồng on-chain"),
    ("api", "03-api", "API"),
    ("data", "04-data", "Dữ liệu"),
    ("architecture", "10-architecture", "Kiến trúc"),
    ("ux", "02-ux", "UX"), 
    ("tokenomics", "09-tokenomics", "Tokenomics"),
    ("nfr", "06-nfr", "Phi chức năng & bảo mật"),
    ("delivery", "07-delivery", "Vận hành & giao hàng"),
    ("adr", "08-adr", "Quyết định kiến trúc (ADR)"),
    ("decisions", "12-decisions", "Ghi chú quyết định"),
    ("gates", "gates", "Cổng nghiệm thu"),
    ("framework", "00-framework", "Quy trình"),
    ("portal", "portal", "Công cụ nội bộ"),
]

# Trang phải đứng đầu toàn bộ index — "đọc cái này trước".
START = [
    ("README.md", "../README.md", "Game9K Launchpad — tổng quan dự án"),
    ("changelog", "changelog/README.md", "Nhật ký thay đổi giao thức (đã xảy ra)"),
]

# Một số tệp có tiêu đề không nằm ở dòng 1 (bảng, khối trích dẫn). Đọc 2 KB đầu.
HEAD_BYTES = 2000


def title_of(path: Path) -> str:
    """Lấy tiêu đề H1; không có thì lấy `title:` frontmatter; cuối cùng là tên tệp."""
    try:
        head = path.read_text(encoding="utf-8", errors="ignore")[:HEAD_BYTES]
    except OSError:
        return path.stem
    m = re.search(r"^#\s+(.+)$", head, re.M)
    if m:
        return m.group(1).strip()
    m = re.search(r'^title:\s*["\']?(.+?)["\']?\s*$', head, re.M)
    if m:
        return m.group(1).strip()
    return path.stem


def one_line(path: Path) -> str:
    """Câu mô tả đầu tiên sau H1 — để index có ngữ cảnh, không chỉ tên tệp."""
    try:
        text = path.read_text(encoding="utf-8", errors="ignore")
    except OSError:
        return ""
    body = re.sub(r"^#\s+.+$", "", text, count=1, flags=re.M)
    body = re.sub(r"^```.*?^```", "", body, flags=re.M | re.S)   # bỏ code block
    body = re.sub(r"^\|.*$", "", body, flags=re.M)               # bỏ bảng
    body = re.sub(r"^>.*$", "", body, flags=re.M)                # bỏ blockquote
    for line in body.splitlines():
        s = line.strip()
        # Bỏ qua dòng rỗng, heading, và frontmatter
        if not s or s.startswith(("#", "---", "title:", "**Phiên bản", "|")):
            continue
        s = re.sub(r"\[([^\]]+)\]\([^)]+\)", r"\1", s)   # link → chữ
        s = re.sub(r"[*`]", "", s).strip()
        if len(s) > 20:
            return s[:150] + ("…" if len(s) > 150 else "")
    return ""


def api_endpoints() -> list[tuple[str, str]]:
    """Mọi path trong openapi.yaml — index cho phần API, không chỉ tệp spec."""
    spec = DOCS / "03-api" / "openapi.yaml"
    if not spec.exists():
        return []
    text = spec.read_text(encoding="utf-8")
    out = []
    for path in re.findall(r"^  (/\S*):\s*$", text, re.M):
        out.append(path)
    return out


def build() -> tuple[dict[str, str], int]:
    files: dict[str, str] = {}
    total = 0

    # ---- các index con, mỗi phần một tệp ----
    section_index: dict[str, str] = {}   # khoá → đường dẫn tương đối tới llms.txt
    section_count: dict[str, int] = {}

    for key, rel, label in SECTIONS:
        if key == "start":
            continue
        d = DOCS / rel
        if not d.is_dir():
            continue
        pages = sorted(p for p in d.rglob("*.md") if p.name != "llms.txt")
        if not pages:
            continue
        total += len(pages)

        lines = [f"# {label}\n",
                 f"\n> Game9K — {label}. Mỗi mục link tới tệp Markdown trong repo.\n"]
        # Nhóm theo thư mục con để cây phẳng vẫn đọc được
        by_sub: dict[str, list[Path]] = {}
        for p in pages:
            by_sub.setdefault(str(p.parent.relative_to(d)), []).append(p)
        for sub in sorted(by_sub):
            if sub != ".":
                lines.append(f"\n## {sub}\n")
            else:
                lines.append("\n## Trang\n")
            for p in by_sub[sub]:
                url = f"{BLOB}/{p.relative_to(ROOT)}"
                lines.append(f"- [{title_of(p)}]({url})\n")
                desc = one_line(p)
                if desc:
                    lines.append(f"  {desc}\n")

        out_rel = f"docs/{rel}/llms.txt"
        files[out_rel] = "".join(lines)
        section_index[key] = out_rel
        section_count[key] = len(pages)

    # ---- API: index endpoint, không chỉ tệp spec ----
    eps = api_endpoints()
    if eps:
        lines = ["# API — 97 endpoint\n",
                 "\n> Hợp đồng API duy nhất giữa Portal/Creator Console/Trust Console "
                 "và backend. Spec đầy đủ: "
                 f"[openapi.yaml]({BLOB}/docs/03-api/openapi.yaml).\n",
                 "\n## Quy ước\n",
                 f"- [Quy ước API]({BLOB}/docs/03-api/api-conventions.md)\n",
                 f"- [Tổng quan API]({BLOB}/docs/03-api/README.md)\n",
                 "\n## Endpoint (theo thứ tự trong spec)\n"]
        for ep in eps:
            lines.append(f"- `{ep}`\n")
        files["docs/03-api/llms.endpoints.txt"] = "".join(lines)

    # ---- index gốc: nhỏ, thứ tự theo mức dùng ----
    root = [
        "# Game9K Launchpad\n",
        "\n> Portal game + launchpad phiên bản trên Solana. Đơn vị khan hiếm không phải "
        "\"game\" mà là **phiên bản game**: mỗi version có curve riêng, escrow mở khoá "
        "theo cột mốc, và chỉ lên tier khi có bằng chứng chơi thật.\n",
        "\n> **Cách đọc — theo MỤC ĐÍCH, không theo số thư mục.** Năm nhóm, đọc theo thứ tự:",
        "\n> (0) **Quy ước cho tác nhân** — luật cứng trước khi sửa số; (1) **Bắt đầu đọc** —",
        "\n> định nghĩa đơn vị tài sản và nguyên lý; (2) **Hiểu sản phẩm** — yêu cầu, UX, mô hình",
        "\n> kinh doanh; (3) **Hiểu kỹ thuật** — API, dữ liệu, hợp đồng, NFR, tokenomics;",
        "\n> (4) **Quá trình & quyết định** — ADR, whitepaper, giao hàng.",
        "\n> Nếu chỉ đọc một phần: đọc **(1)** trước — nó giải thích vì sao đơn vị tài sản là",
        "\n> *phiên bản* chứ không phải *tựa game*.\n",
        "\n## Quy ước cho tác nhân\n",
        "- [AGENTS.md](AGENTS.md) — luật cứng trước khi sửa bất kỳ con số nào\n",
        "\n## Bắt đầu đọc\n",
    ]
    for _, rel, label in START:
        root.append(f"- [{label}]({BLOB}/{rel.lstrip('./')})\n")

    # Nhóm 1: hiểu sản phẩm; Nhóm 2: hiểu kỹ thuật; Nhóm 3: quá trình
    TECH = {"api", "contracts", "data", "architecture", "nfr", "tokenomics", "ux"}
    PROCESS = {"adr", "decisions", "gates", "framework", "portal"}
    root.append("\n## Hiểu sản phẩm\n")
    for key, _, label in SECTIONS:
        if key in ("start",) or key in TECH or key in PROCESS:
            continue
        if key in section_index:
            root.append(f"- [{label}](/{section_index[key]})\n")
    root.append("\n## Hiểu kỹ thuật\n")
    for key, _, label in SECTIONS:
        if key in TECH and key in section_index:
            n = section_count.get(key, 0)
            extra = f" · {len(eps)} endpoint" if key == "api" else f" · {n} trang"
            root.append(f"- [{label}](/{section_index[key]}){extra}\n")
    root.append("\n## Quá trình & quyết định\n")
    for key, _, label in SECTIONS:
        if key in PROCESS and key in section_index:
            root.append(f"- [{label}](/{section_index[key]})\n")
    # Tài liệu giải thích chính bộ chỉ mục này — nếu không dẫn, check_doc_refs.py báo mồ côi.
    root.append("- [Cách bộ chỉ mục này được thiết kế](/docs/13-llms-txt.md)\n")

    files["llms.txt"] = "".join(root)
    return files, total


def main() -> int:
    files, n_pages = build()
    check = "--check" in sys.argv

    stale = []
    for rel, content in files.items():
        path = ROOT / rel
        current = path.read_text(encoding="utf-8") if path.exists() else None
        if current != content:
            stale.append(rel)
        if not check:
            path.parent.mkdir(parents=True, exist_ok=True)
            path.write_text(content, encoding="utf-8")

    root_size = len(files["llms.txt"])
    subs = {r: len(c) for r, c in files.items() if r != "llms.txt"}
    biggest = max(subs.values()) if subs else 0
    print(
        f"trang: {n_pages} | index con: {len(subs)} | llms.txt gốc: {root_size:,} ký tự "
        f"(<32K: {root_size < 32768}) | index con lớn nhất: {biggest:,} ký tự"
    )

    if check:
        if stale:
            print(f"LỖI THỜI ({len(stale)}): " + ", ".join(sorted(stale)[:8]))
            print("Chạy: python3 scripts/generate_llms_txt.py")
            return 1
        print("llms.txt đã cập nhật.")
        return 0

    print(f"đã ghi llms.txt + {len(subs)} tệp index con.")
    return 0


if __name__ == "__main__":
    sys.exit(main())
