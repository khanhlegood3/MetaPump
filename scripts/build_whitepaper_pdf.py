#!/usr/bin/env python3
"""
Sinh PDF từ white paper Markdown — bản giao cho nhà đầu tư.

Vì sao phải viết tay thay vì dùng pandoc/weasyprint: môi trường này không có
chúng, và quan trọng hơn — **tiếng Việt**. Có ba cái bẫy cụ thể, đều đã gặp:

  1. Font không đủ glyph ⇒ dấu tiếng Việt ra ô vuông rỗng, hoặc tệ hơn: mất
     dấu nhưng vẫn "đọc được", nên không ai phát hiện. DejaVu Sans có đủ 5918
     glyph cho toàn bộ chữ Việt.
  2. Emoji không có trong DejaVu (❌ ✅ 🟡) ⇒ ô vuông đen giữa tài liệu gọi vốn.
     Thay bằng ký tự CÓ glyph thật: × · ✓ ● — rồi ghi lại ánh xạ.
  3. Bảng markdown, block code ASCII art, blockquote — nếu không xử lý riêng
     thì ra một mớ chữ không đọc được.

Kết quả: PDF thật, có bookmark điều hướng, số trang, header/footer, và
watermark "bản có kiểm soát" ở footer mỗi trang.

Chạy: python3 scripts/build_whitepaper_pdf.py
Cần: pip install reportlab   (chỉ cần để BUILD, không cần để chạy server)
"""
from __future__ import annotations

import re
import sys
from pathlib import Path

try:
    from reportlab.lib import colors
    from reportlab.lib.enums import TA_JUSTIFY, TA_LEFT
    from reportlab.lib.pagesizes import A4
    from reportlab.lib.styles import ParagraphStyle, getSampleStyleSheet
    from reportlab.lib.units import mm
    from reportlab.pdfbase import pdfmetrics
    from reportlab.pdfbase.ttfonts import TTFont
    from reportlab.platypus import (
        BaseDocTemplate, Frame, KeepTogether, NextPageTemplate, PageBreak, PageTemplate,
        Paragraph, Preformatted, Spacer, Table, TableStyle,
    )
except ImportError:
    sys.exit("❌ Thiếu reportlab. Cài: pip install reportlab")

ROOT = Path(__file__).resolve().parent.parent
SRC = ROOT / "docs/11-whitepaper/whitepaper-vi.md"
# PDF được COMMIT vào repo (không nằm ở portal/data vốn bị gitignore) vì:
# nó là tài liệu bản quyền, không phải dữ liệu chạy lại được. Repo private,
# và người mở portal không có quyền đọc filesystem của server.
OUT = ROOT / "portal/content/metapump-whitepaper-vi.pdf"


def read_version(md: str) -> str:
    """Đọc số phiên bản TỪ chính markdown, không hardcode.

    Vì sao: bản build trước ghi cứng `v1.0` ở bìa, header, footer và metadata
    trong khi nội dung đã là v1.4 — PDF nói hai điều khác nhau về chính nó.
    Đọc từ nguồn thì không bao giờ lệch lại.
    """
    m = re.search(r"\*\*Tài liệu gọi vốn · (v[\d.]+) ·", md)
    return m.group(1) if m else "v?"

VERSION = "v?"  # gán trong main() bằng read_version()


class Heading(Paragraph):
    """Paragraph tiêu đề mang thêm cấp + text để `afterFlowable` tạo bookmark.

    ReportLab không có API bookmark khai báo; cách chuẩn là bắt sự kiện
    `afterFlowable` sau mỗi flowable và tự gọi `canvas.bookmarkPage` +
    `canvas.addOutlineEntry`.
    """

    def __init__(self, text: str, style, level: int, plain: str):
        super().__init__(text, style)
        self._bm_level = level
        self._bm_text = plain

FONT_DIR = Path("/usr/share/fonts/truetype/dejavu")
FONT_REG = FONT_DIR / "DejaVuSans.ttf"
FONT_BOLD = FONT_DIR / "DejaVuSans-Bold.ttf"
# Font mono PHẢI là bản đã vá: DejaVuSansMono gốc thiếu 25 ký tự tiếng Việt
# (`ả`, `ở`, `ấ`…) nên block code in ra ô vuông. Sinh bản vá bằng
# `scripts/build_mono_font.py`.
FONT_MONO = ROOT / "portal/content/fonts/DejaVuSansMono-Vietnamese.ttf"
if not FONT_MONO.exists():
    sys.exit("❌ Thiếu font mono đã vá. Chạy trước: python3 scripts/build_mono_font.py")

INK = colors.HexColor("#12161f")
MUTED = colors.HexColor("#5c6472")
ACCENT = colors.HexColor("#0f7a56")
RULE = colors.HexColor("#c8cdd6")
BG_SOFT = colors.HexColor("#f4f6f8")

# ---------------------------------------------------------------------------
# Emoji → ký tự CÓ glyph trong DejaVu. Ánh xạ được in ra khi build để người
# đọc tài liệu biết đã thay gì, không phải thay lén.
# ---------------------------------------------------------------------------
#
# Nguyên tắc: quyết định theo CMAP THẬT của font, không theo dải Unicode đoán
# trước. Lần đầu tôi hardcode "ký tự nào trong 0x2600–0x27BF là emoji" và thế là
# ★ (U+2605) — thứ DejaVu CÓ glyph và whitepaper dùng để chấm sao — bị thay bằng
# dấu chấm. Sai âm thầm: PDF vẫn mở được, chỉ là mất sao.
EMOJI_MAP = {
    "❌": "×", "✅": "✓", "🟡": "●", "🟢": "●", "🔴": "●", "⚪": "○", "⚠️": "!", "⚠": "!",
}
EMOJI_FALLBACK = "·"

_FONT_CMAP: set[int] | None = None


def font_cmap() -> set[int]:
    """
    Tập codepoint CẢ HAI font vẽ được (giao của Sans và Mono). Cache sau lần đầu.

    Phải là GIAO, không phải chỉ Sans: block code dùng font mono, và bản DejaVu
    Mono gốc thiếu 25 chữ Việt. Chỉ kiểm Sans thì lỗi `gi□m sút` lọt qua.
    """
    global _FONT_CMAP
    if _FONT_CMAP is None:
        try:
            from fontTools.ttLib import TTFont as FTFont
            sans = set(FTFont(str(FONT_REG)).getBestCmap().keys())
            mono = set(FTFont(str(FONT_MONO)).getBestCmap().keys())
            _FONT_CMAP = sans & mono
        except Exception:
            _FONT_CMAP = set(range(0x20, 0x2500)) | set(range(0x1E00, 0x1F00))
    return _FONT_CMAP


def normalise(text: str) -> tuple[str, list[str]]:
    """Thay ký tự font KHÔNG vẽ được. Trả về (text, danh sách đã thay)."""
    cmap = font_cmap()
    replaced: list[str] = []
    out = []
    for ch in text:
        cp = ord(ch)
        if cp < 128:
            out.append(ch)
            continue
        if cp in cmap:
            out.append(ch)          # DejaVu vẽ được ⇒ giữ nguyên
            continue
        sub = EMOJI_MAP.get(ch, EMOJI_FALLBACK)
        replaced.append(f"{ch} (U+{cp:04X}) → {sub}")
        out.append(sub)
    return "".join(out), sorted(set(replaced))


def esc(s: str) -> str:
    """Escape XML cho ReportLab Paragraph."""
    return (
        s.replace("&", "&amp;").replace("<", "&lt;").replace(">", "&gt;")
    )


def inline_md(s: str) -> str:
    """
    Markdown inline → thẻ ReportLab. Thứ tự quan trọng: escape TRƯỚC, rồi mới
    chèn thẻ, nếu không `&` trong văn bản sẽ làm vỡ XML.
    """
    s = esc(s)
    # link [text](url) → chỉ giữ text (PDF không cần link nội bộ của markdown)
    s = re.sub(r"\[([^\]]+)\]\(([^)]+)\)", r"\1", s)
    s = re.sub(r"\*\*(.+?)\*\*", r"<b>\1</b>", s)
    s = re.sub(r"(?<![\w*])\*([^*\n]+?)\*(?![\w*])", r"<i>\1</i>", s)
    s = re.sub(r"`([^`]+)`", r'<font face="DejaVuMono" size="8.4" color="#1a5f7a">\1</font>', s)
    return s


# ---------------------------------------------------------------------------
# Styles
# ---------------------------------------------------------------------------
def build_styles():
    ss = getSampleStyleSheet()
    base = ParagraphStyle(
        "Body", parent=ss["BodyText"], fontName="DejaVu", fontSize=9.6, leading=15.2,
        textColor=INK, alignment=TA_JUSTIFY, spaceAfter=6,
    )
    return {
        "body": base,
        "h1": ParagraphStyle("H1", parent=base, fontName="DejaVuBold", fontSize=19, leading=24,
                             textColor=INK, spaceBefore=6, spaceAfter=10, alignment=TA_LEFT),
        "h2": ParagraphStyle("H2", parent=base, fontName="DejaVuBold", fontSize=13.2, leading=18,
                             textColor=ACCENT, spaceBefore=16, spaceAfter=7, alignment=TA_LEFT,
                             keepWithNext=1),
        "h3": ParagraphStyle("H3", parent=base, fontName="DejaVuBold", fontSize=10.6, leading=15,
                             textColor=INK, spaceBefore=11, spaceAfter=5, alignment=TA_LEFT,
                             keepWithNext=1),
        "quote": ParagraphStyle("Quote", parent=base, fontSize=9.4, leading=15,
                                textColor=colors.HexColor("#333c4a"), leftIndent=10,
                                spaceBefore=4, spaceAfter=8, alignment=TA_LEFT),
        "cell": ParagraphStyle("Cell", parent=base, fontSize=8.3, leading=12, alignment=TA_LEFT,
                               spaceAfter=0),
        "cellhead": ParagraphStyle("CellHead", parent=base, fontName="DejaVuBold", fontSize=8.3,
                                   leading=12, textColor=colors.white, alignment=TA_LEFT, spaceAfter=0),
        "bullet": ParagraphStyle("Bullet", parent=base, fontSize=9.6, leading=15,
                                 leftIndent=14, bulletIndent=4, spaceAfter=3),
        "code": ParagraphStyle("Code", parent=base, fontName="DejaVuMono", fontSize=7.4,
                               leading=10.6, textColor=colors.HexColor("#1b2430"),
                               alignment=TA_LEFT, spaceAfter=0),
    }


# ---------------------------------------------------------------------------
# Page furniture
# ---------------------------------------------------------------------------
def make_page_decoration(footer_text: str):
    def draw(canvas, doc):
        canvas.saveState()
        w, h = A4
        # header: tên tài liệu, nhỏ, chỉ từ trang 2
        if doc.page > 1:
            canvas.setFont("DejaVu", 7.2)
            canvas.setFillColor(MUTED)
            canvas.drawString(18 * mm, h - 12 * mm, f"MetaPump · White Paper {VERSION}")
            canvas.drawRightString(w - 18 * mm, h - 12 * mm, "Tài liệu có kiểm soát")
            canvas.setStrokeColor(RULE)
            canvas.setLineWidth(0.4)
            canvas.line(18 * mm, h - 14 * mm, w - 18 * mm, h - 14 * mm)

        # footer: dòng kiểm soát + số trang
        canvas.setStrokeColor(RULE)
        canvas.setLineWidth(0.4)
        canvas.line(18 * mm, 15 * mm, w - 18 * mm, 15 * mm)
        canvas.setFont("DejaVu", 7)
        canvas.setFillColor(MUTED)
        canvas.drawString(18 * mm, 10.5 * mm, normalise(footer_text)[0])
        canvas.drawRightString(w - 18 * mm, 10.5 * mm, f"trang {doc.page}")
        canvas.restoreState()
    return draw


def cover_page(canvas, doc):
    """Trang bìa: nền tối, tên tài liệu, cảnh báo kiểm soát."""
    canvas.saveState()
    w, h = A4
    canvas.setFillColor(colors.HexColor("#0b1220"))
    canvas.rect(0, 0, w, h, stroke=0, fill=1)

    # dải accent
    canvas.setFillColor(ACCENT)
    canvas.rect(0, h - 8 * mm, w, 8 * mm, stroke=0, fill=1)

    canvas.setFillColor(colors.HexColor("#ffffff"))
    canvas.setFont("DejaVuBold", 30)
    canvas.drawString(22 * mm, h - 62 * mm, "MetaPump")
    canvas.setFont("DejaVu", 15)
    canvas.setFillColor(colors.HexColor("#b8f24a"))
    canvas.drawString(22 * mm, h - 74 * mm, "White Paper")

    canvas.setFillColor(colors.HexColor("#9fb0c8"))
    canvas.setFont("DejaVu", 10.5)
    canvas.drawString(22 * mm, h - 88 * mm, "Phiên bản game là đơn vị của tài sản")

    canvas.setStrokeColor(colors.HexColor("#2c3850"))
    canvas.line(22 * mm, h - 96 * mm, w - 22 * mm, h - 96 * mm)

    canvas.setFillColor(colors.HexColor("#e8eef9"))
    canvas.setFont("DejaVu", 10)
    for i, line in enumerate([
        f"Tài liệu gọi vốn · {VERSION} · tháng 11/2026",
        "MetaPump — nền tảng phân phối game web",
    ]):
        canvas.drawString(22 * mm, h - 106 * mm - i * 6 * mm, line)

    # khối cảnh báo kiểm soát
    box_y = 52 * mm
    canvas.setFillColor(colors.HexColor("#141c2b"))
    canvas.roundRect(22 * mm, box_y, w - 44 * mm, 40 * mm, 3 * mm, stroke=0, fill=1)
    canvas.setFillColor(colors.HexColor("#b8f24a"))
    canvas.setFont("DejaVuBold", 8.4)
    canvas.drawString(28 * mm, box_y + 32 * mm, "TÀI LIỆU CÓ KIỂM SOÁT — KHÔNG PHÁT TÁN")
    canvas.setFillColor(colors.HexColor("#c3cede"))
    canvas.setFont("DejaVu", 8)
    for i, line in enumerate([
        "Mỗi lượt xem được gắn mã riêng. Bản in ra hoặc ảnh chụp vẫn",
        "truy được về lượt xem đã phát sinh.",
        "",
        "Không có cách chặn sao chép trên web. Mục tiêu là mọi bản rò rỉ",
        "đều truy được nguồn — không phải “không thể copy”.",
    ]):
        canvas.drawString(28 * mm, box_y + 25 * mm - i * 4.5 * mm, line)

    canvas.setFillColor(colors.HexColor("#6b7a92"))
    canvas.setFont("DejaVu", 7.5)
    canvas.drawString(22 * mm, 20 * mm, "metapump — tài liệu nội bộ cho nhà đầu tư được cấp quyền")
    canvas.restoreState()


# ---------------------------------------------------------------------------
# Markdown → flowables
# ---------------------------------------------------------------------------
def parse_table(lines: list[str], st) -> Table | None:
    rows = []
    for ln in lines:
        cells = [c.strip() for c in ln.strip().strip("|").split("|")]
        rows.append(cells)
    if len(rows) < 2:
        return None
    # dòng thứ 2 là separator |---|---|
    if re.match(r"^[\s:|-]+$", "".join(rows[1])):
        rows = [rows[0]] + rows[2:]
    if not rows:
        return None

    ncol = max(len(r) for r in rows)
    data = []
    for i, r in enumerate(rows):
        r = r + [""] * (ncol - len(r))
        style = st["cellhead"] if i == 0 else st["cell"]
        data.append([Paragraph(inline_md(c), style) if c else Paragraph("", style) for c in r])

    avail = A4[0] - 36 * mm
    # cột đầu rộng hơn — bảng trong whitepaper toàn nhãn ở cột 1
    if ncol == 2:
        widths = [avail * 0.34, avail * 0.66]
    elif ncol == 3:
        widths = [avail * 0.26, avail * 0.40, avail * 0.34]
    elif ncol == 4:
        widths = [avail * 0.22, avail * 0.30, avail * 0.26, avail * 0.22]
    else:
        widths = [avail / ncol] * ncol

    t = Table(data, colWidths=widths, repeatRows=1, hAlign="LEFT")
    t.setStyle(TableStyle([
        ("BACKGROUND", (0, 0), (-1, 0), colors.HexColor("#1d3a30")),
        ("TEXTCOLOR", (0, 0), (-1, 0), colors.white),
        ("VALIGN", (0, 0), (-1, -1), "TOP"),
        ("GRID", (0, 0), (-1, -1), 0.35, RULE),
        ("ROWBACKGROUNDS", (0, 1), (-1, -1), [colors.white, BG_SOFT]),
        ("LEFTPADDING", (0, 0), (-1, -1), 4),
        ("RIGHTPADDING", (0, 0), (-1, -1), 4),
        ("TOPPADDING", (0, 0), (-1, -1), 3.4),
        ("BOTTOMPADDING", (0, 0), (-1, -1), 3.4),
    ]))
    return t


def md_to_flowables(md: str, st) -> tuple[list, list[str]]:
    lines = md.splitlines()
    out: list = []
    replaced_all: list[str] = []
    i = 0

    def push(flowable):
        out.append(flowable)

    while i < len(lines):
        raw = lines[i]
        line, reps = normalise(raw)
        replaced_all.extend(reps)

        stripped = line.strip()

        # --- code fence
        if stripped.startswith("```"):
            i += 1
            block = []
            while i < len(lines) and not lines[i].strip().startswith("```"):
                b, r = normalise(lines[i])
                replaced_all.extend(r)
                block.append(b)
                i += 1
            i += 1
            code_text = "\n".join(block)
            if code_text.strip():
                # Dùng bảng KHÔNG viền thay vì Preformatted trần: bảng giữ được
                # nền xám và không bị ReportLab tự bẻ dòng giữa sơ đồ ASCII.
                # `maxLineLength` phải lớn hơn dòng dài nhất (83) nếu không ký tự
                # cuối của khung ─ sẽ bị cắt — đúng lỗi đã thấy ở sơ đồ "MỘT TỰA GAME".
                pre = Preformatted(code_text, st["code"], maxLineLength=200)
                box = Table([[pre]], colWidths=[A4[0] - 36 * mm], hAlign="LEFT")
                box.setStyle(TableStyle([
                    ("BACKGROUND", (0, 0), (-1, -1), colors.HexColor("#f2f5f8")),
                    ("LEFTPADDING", (0, 0), (-1, -1), 6),
                    ("RIGHTPADDING", (0, 0), (-1, -1), 2),
                    ("TOPPADDING", (0, 0), (-1, -1), 6),
                    ("BOTTOMPADDING", (0, 0), (-1, -1), 6),
                ]))
                push(Spacer(1, 3)); push(box); push(Spacer(1, 8))
            continue

        # --- table
        if stripped.startswith("|") and i + 1 < len(lines) and lines[i + 1].strip().startswith("|"):
            block = []
            while i < len(lines) and lines[i].strip().startswith("|"):
                block.append(lines[i]); i += 1
            t = parse_table(block, st)
            if t is not None:
                push(Spacer(1, 3)); push(t); push(Spacer(1, 9))
            continue

        # --- horizontal rule
        if re.match(r"^-{3,}$", stripped):
            push(Spacer(1, 3))
            push(Table([[""]], colWidths=[A4[0] - 36 * mm], rowHeights=[1],
                       style=TableStyle([("LINEBELOW", (0, 0), (-1, -1), 0.5, RULE)])))
            push(Spacer(1, 7))
            i += 1
            continue

        # --- headings
        m = re.match(r"^(#{1,4})\s+(.*)$", stripped)
        if m:
            level = len(m.group(1))
            text = m.group(2).strip()
            if level == 1:
                # H1 của whitepaper là tiêu đề tài liệu — đã có bìa
                if text and "MetaPump" not in text:
                    push(Heading(inline_md(text), st["h1"], 1, text))
            elif level == 2:
                push(Heading(inline_md(text), st["h2"], 2, text))
            else:
                push(Heading(inline_md(text), st["h3"], 3, text))
            i += 1
            continue

        # --- bullet
        m = re.match(r"^[-*]\s+(.*)$", stripped)
        if m:
            push(Paragraph(inline_md(m.group(1)), st["bullet"], bulletText="•"))
            i += 1
            continue
        m = re.match(r"^(\d+)\.\s+(.*)$", stripped)
        if m:
            push(Paragraph(inline_md(m.group(2)), st["bullet"], bulletText=f"{m.group(1)}."))
            i += 1
            continue

        # --- blockquote (gộp nhiều dòng liền nhau)
        if stripped.startswith(">"):
            block = []
            while i < len(lines) and lines[i].strip().startswith(">"):
                b, r = normalise(lines[i].strip().lstrip(">").strip())
                replaced_all.extend(r)
                if b.strip():
                    block.append(b)
                i += 1
            if block:
                inner = "<br/>".join(inline_md(b) for b in block)
                box = Table([[Paragraph(inner, st["quote"])]],
                            colWidths=[A4[0] - 36 * mm], hAlign="LEFT")
                box.setStyle(TableStyle([
                    ("BACKGROUND", (0, 0), (-1, -1), colors.HexColor("#f0f7f4")),
                    ("LINEBEFORE", (0, 0), (0, -1), 2.4, ACCENT),
                    ("LEFTPADDING", (0, 0), (-1, -1), 10),
                    ("TOPPADDING", (0, 0), (-1, -1), 7),
                    ("BOTTOMPADDING", (0, 0), (-1, -1), 7),
                ]))
                push(Spacer(1, 2)); push(box); push(Spacer(1, 8))
            continue

        # --- blank
        if not stripped:
            i += 1
            continue

        # --- paragraph (gộp các dòng liền nhau cho đúng xuống dòng mềm)
        para = [stripped]
        i += 1
        while i < len(lines):
            nxt_raw = lines[i]
            nxt = nxt_raw.strip()
            if (not nxt or nxt.startswith(("#", "|", "```", ">", "- ", "* ", "---"))
                    or re.match(r"^\d+\.\s", nxt)):
                break
            b, r = normalise(nxt_raw)
            replaced_all.extend(r)
            para.append(b.strip())
            i += 1
        push(Paragraph(inline_md(" ".join(para)), st["body"]))

    return out, sorted(set(replaced_all))


# ---------------------------------------------------------------------------
# Build
# ---------------------------------------------------------------------------
def main() -> int:
    if not SRC.exists():
        print(f"❌ Không thấy {SRC}")
        return 1
    for f in (FONT_REG, FONT_BOLD, FONT_MONO):
        if not f.exists():
            print(f"❌ Thiếu font {f}")
            return 1

    pdfmetrics.registerFont(TTFont("DejaVu", str(FONT_REG)))
    pdfmetrics.registerFont(TTFont("DejaVuBold", str(FONT_BOLD)))
    pdfmetrics.registerFont(TTFont("DejaVuMono", str(FONT_MONO)))
    # BẮT BUỘC: ánh xạ family. Nếu chỉ registerFont riêng lẻ mà không khai báo
    # family, thẻ <b> trong Paragraph không tìm được font bold ⇒ ReportLab vẽ
    # FAKE BOLD (tô lệch nửa point). Nhìn ở 100% thấy chữ "nhoè hai lớp" —
    # trông như lỗi nén ảnh, nên rất dễ bỏ qua khi review tài liệu gửi đối tác.
    pdfmetrics.registerFontFamily("DejaVu", normal="DejaVu", bold="DejaVuBold",
                                  italic="DejaVu", boldItalic="DejaVuBold")

    st = build_styles()
    md = SRC.read_text(encoding="utf-8")

    global VERSION
    VERSION = read_version(md)
    print(f"   Phiên bản đọc từ markdown: {VERSION}")

    # Giữ "Mục lục" nhưng bỏ phần link markdown — trong PDF, bookmark thật mới là
    # công cụ điều hướng; danh sách chữ giữ lại để đọc trên giấy vẫn thấy cấu trúc.
    def _flatten_toc(match: re.Match) -> str:
        block = match.group(0)
        lines = []
        for ln in block.splitlines():
            t = re.sub(r"^\d+\.\s*\[(.+?)\]\(#.*?\)\s*$", r"- \1", ln)
            lines.append(t)
        return "\n".join(lines) + "\n"

    md = re.sub(r"## Mục lục\n(?:.*\n)*?(?=---)", _flatten_toc, md, count=1)
    story, replaced = md_to_flowables(md, st)

    OUT.parent.mkdir(parents=True, exist_ok=True)

    footer = f"MetaPump · White Paper {VERSION} · tài liệu có kiểm soát · mỗi lượt xem có mã riêng"
    doc = BaseDocTemplate(
        str(OUT), pagesize=A4,
        leftMargin=18 * mm, rightMargin=18 * mm, topMargin=20 * mm, bottomMargin=20 * mm,
        title=f"MetaPump — White Paper {VERSION}", author="MetaPump",
        subject="Tài liệu gọi vốn · phiên bản game là đơn vị của tài sản",
        creator="scripts/build_whitepaper_pdf.py",
    )
    full_frame = Frame(18 * mm, 20 * mm, A4[0] - 36 * mm, A4[1] - 40 * mm, id="full")
    body_frame = Frame(18 * mm, 20 * mm, A4[0] - 36 * mm, A4[1] - 44 * mm, id="body")

    _bm = {"n": 0, "cur": -1}

    def after_flowable(flowable):
        """Tạo bookmark cho mỗi tiêu đề ⇒ PDF có outline điều hướng thật.

        PDF outline KHÔNG cho nhảy cấp (H3 ngay sau H1 mà không có H2 ⇒ lỗi).
        Vì vậy ta kẹp độ sâu: mỗi bookmark chỉ được sâu hơn bookmark trước
        tối đa 1 cấp; nếu tài liệu nhảy cấp thì làm phẳng về cấp gần nhất.
        """
        if isinstance(flowable, Heading):
            _bm["n"] += 1
            key = f"h{_bm['n']}"
            want = flowable._bm_level - 1
            level = min(want, _bm["cur"] + 1) if _bm["cur"] >= 0 else 0
            _bm["cur"] = level
            doc.canv.bookmarkPage(key)
            label = re.sub(r"<[^>]+>", "", flowable._bm_text)[:90]
            doc.canv.addOutlineEntry(label, key, level=level)

    doc.afterFlowable = after_flowable

    doc.addPageTemplates([
        PageTemplate(id="cover", frames=[full_frame], onPage=cover_page),
        PageTemplate(id="body", frames=[body_frame], onPage=make_page_decoration(footer)),
    ])

    story = [NextPageTemplate("body"), PageBreak()] + story
    doc.build(story)

    size = OUT.stat().st_size
    pages = _count_pages(OUT)
    print(f"✅ {OUT.relative_to(ROOT)}")
    print(f"   {pages} trang · {size / 1024:.0f} KB")
    if replaced:
        print("   Ký tự đã thay vì DejaVu không có glyph (để không ra ô vuông):")
        for r in replaced:
            print(f"     {r}")
    return 0


def _count_pages(path: Path) -> int:
    """Đếm trang từ /Type /Page trong PDF — không cần thư viện ngoài."""
    data = path.read_bytes()
    return len(re.findall(rb"/Type\s*/Page[^s]", data))


if __name__ == "__main__":
    sys.exit(main())
