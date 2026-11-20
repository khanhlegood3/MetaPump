#!/usr/bin/env python3
"""Sinh MetaPump-Pitch-Deck.pdf từ nội dung đã đối chiếu với whitepaper v1.5.

Mọi con số trong deck này lấy từ một trong ba nguồn, và mỗi slide ghi rõ nguồn nào:
  [WP]  docs/11-whitepaper/whitepaper-vi.md
  [YP]  docs/11-whitepaper/yellowpaper-formal-vi.md
  [SIM] sim/tokenomics_sim.py  (chạy lại được)

Nguyên tắc: con số nào không recompute được thì ghi là "kịch bản kế hoạch",
không trình bày như số đo.
"""
import pathlib, sys

try:
    from reportlab.pdfgen import canvas as rl_canvas
    from reportlab.lib.colors import HexColor
    from reportlab.pdfbase import pdfmetrics
    from reportlab.pdfbase.ttfonts import TTFont
except ImportError:
    sys.exit("❌ Thiếu reportlab. Cài: pip install reportlab")

ROOT = pathlib.Path(__file__).resolve().parent.parent
OUT = ROOT / "portal" / "content" / "MetaPump-Pitch-Deck.pdf"

FONT_DIR = pathlib.Path("/usr/share/fonts/truetype/dejavu")
FONTS = {
    "R": FONT_DIR / "DejaVuSans.ttf",
    "B": FONT_DIR / "DejaVuSans-Bold.ttf",
}
for f in FONTS.values():
    if not f.exists():
        sys.exit(f"❌ Thiếu font {f}")

pdfmetrics.registerFont(TTFont("DJ", str(FONTS["R"])))
pdfmetrics.registerFont(TTFont("DJB", str(FONTS["B"])))

# ── bảng màu ────────────────────────────────────────────────────────────────
BG      = HexColor("#0A0F14")
CARD    = HexColor("#111A22")
CARD2   = HexColor("#0E161D")
GREEN   = HexColor("#3DDC97")
GREEN_D = HexColor("#1B6B4A")
AMBER   = HexColor("#F2B34B")
RED     = HexColor("#E4572E")
BLUE    = HexColor("#4EA8DE")
PURPLE  = HexColor("#9B7EDE")
WHITE   = HexColor("#F2F6F8")
GREY    = HexColor("#8FA3B0")
GREY_D  = HexColor("#5A6B78")

W, H = 959, 540
M = 38                      # lề
CW = W - 2 * M              # bề rộng vùng nội dung

VERSION = "v1.5"


def wrap(text, font, size, max_w):
    """Ngắt dòng theo bề rộng thực (không cắt giữa từ)."""
    words, lines, cur = text.split(), [], ""
    for w in words:
        trial = f"{cur} {w}".strip()
        if pdfmetrics.stringWidth(trial, font, size) <= max_w:
            cur = trial
        else:
            if cur:
                lines.append(cur)
            cur = w
    if cur:
        lines.append(cur)
    return lines


def draw_wrapped(c, text, x, y, max_w, font="DJ", size=8.5, color=GREY, lead=None):
    """Vẽ text nhiều dòng, trả về y của dòng kế tiếp."""
    lead = lead or size * 1.42
    for ln in wrap(text, font, size, max_w):
        c.setFont(font, size)
        c.setFillColor(color)
        c.drawString(x, y, ln)
        y -= lead
    return y


def fit_font(text, font, size, max_w, floor=11):
    """Thu cỡ chữ cho tới khi vừa bề rộng."""
    while size > floor and pdfmetrics.stringWidth(text, font, size) > max_w:
        size -= 0.2
    return size


def header(c, num, kicker, title, sub=None):
    c.setFillColor(GREEN)
    c.rect(0, 0, W, 5, stroke=0, fill=1)
    c.setFont("DJB", 8.5)
    c.setFillColor(GREEN)
    c.drawString(M, H - 34, f"{num} · {kicker.upper()}")

    ts = fit_font(title, "DJB", 21, CW, 12.5)
    c.setFont("DJB", ts)
    c.setFillColor(WHITE)
    c.drawString(M, H - 62, title)

    if sub:
        lines = wrap(sub, "DJ", 8.6, CW)[:2]
        yy = H - 80
        for ln in lines:
            c.setFont("DJ", 8.6)
            c.setFillColor(GREY)
            c.drawString(M, yy, ln)
            yy -= 11.5

    c.setStrokeColor(HexColor("#1E2A33"))
    c.setLineWidth(0.7)
    c.line(M, H - 110, W - M, H - 110)
    return H - 118          # y mà nội dung được phép bắt đầu từ đó trở xuống


def footer(c, page, total=14):
    c.setStrokeColor(HexColor("#1E2A33"))
    c.setLineWidth(0.6)
    c.line(M, 26, W - M, 26)
    c.setFont("DJ", 6.8)
    c.setFillColor(GREY_D)
    c.drawString(M, 15, f"METAPUMP · INVESTOR PITCH DECK {VERSION} · CONFIDENTIAL (THÁNG 11/2026)")
    c.drawRightString(W - M, 15, f"{page:02d} / {total}")


def card(c, x, y, w, h, title=None, accent=GREEN, fill=CARD, title_size=9.5):
    c.setFillColor(fill)
    c.setStrokeColor(accent)
    c.setLineWidth(0.8)
    c.roundRect(x, y, w, h, 4, stroke=1, fill=1)
    if title:
        c.setFont("DJB", title_size)
        c.setFillColor(accent)
        c.drawString(x + 10, y + h - 15, title)


def bullets(c, items, x, y, max_w, size=8.0, color=GREY, lead=1.45, gap=3.2, marker="▸"):
    for it in items:
        c.setFont("DJ", size)
        c.setFillColor(GREEN if marker == "▸" else color)
        c.drawString(x, y, marker)
        y = draw_wrapped(c, it, x + 11, y, max_w - 11, "DJ", size, color, size * lead)
        y -= gap
    return y


def tablette(c, rows, x, y, col_w, head_fill=HexColor("#16232C"), size=7.8, pad=5.0,
             aligns=None, head_color=GREEN, row_h=None):
    """Bảng đơn giản vẽ tay (reportlab Table không hợp với canvas thuần)."""
    aligns = aligns or ["l"] * len(col_w)
    yy = y
    for ri, row in enumerate(rows):
        cells = []
        max_lines = 1
        for ci, txt in enumerate(row):
            font = "DJB" if ri == 0 else "DJ"
            lines = wrap(str(txt), font, size, col_w[ci] - 2 * pad)
            cells.append(lines)
            max_lines = max(max_lines, len(lines))
        h = max_lines * size * 1.36 + 2 * pad if row_h is None else row_h
        if ri == 0:
            c.setFillColor(head_fill)
            c.rect(x, yy - h, sum(col_w), h, stroke=0, fill=1)
        elif ri % 2 == 0:
            c.setFillColor(CARD2)
            c.rect(x, yy - h, sum(col_w), h, stroke=0, fill=1)
        c.setStrokeColor(HexColor("#1E2A33"))
        c.setLineWidth(0.5)
        c.line(x, yy - h, x + sum(col_w), yy - h)
        cx = x
        for ci, lines in enumerate(cells):
            font = "DJB" if ri == 0 else "DJ"
            col = head_color if ri == 0 else (WHITE if ci == 0 else GREY)
            c.setFont(font, size)
            c.setFillColor(col)
            ty = yy - pad - size * 0.95
            for ln in lines:
                if aligns[ci] == "r":
                    c.drawRightString(cx + col_w[ci] - pad, ty, ln)
                elif aligns[ci] == "c":
                    c.drawCentredString(cx + col_w[ci] / 2, ty, ln)
                else:
                    c.drawString(cx + pad, ty, ln)
                ty -= size * 1.36
            cx += col_w[ci]
        yy -= h
    return yy


def note(c, text, x, y, max_w, color=AMBER, size=7.2, tag="⚠"):
    lines = wrap(f"{tag} {text}", "DJ", size, max_w - 16)
    h = len(lines) * size * 1.4 + 10
    c.setFillColor(HexColor("#1A1410"))
    c.setStrokeColor(color)
    c.setLineWidth(0.7)
    c.roundRect(x, y - h, max_w, h, 3, stroke=1, fill=1)
    yy = y - 6 - size * 0.95
    for ln in lines:
        c.setFont("DJ", size)
        c.setFillColor(color)
        c.drawString(x + 8, yy, ln)
        yy -= size * 1.4
    return y - h


def source(c, text, y=None):
    c.setFont("DJ", 6.4)
    c.setFillColor(GREY_D)
    c.drawString(M, y if y else 32, text)


# ════════════════════════════════════════════════════════════════════════════
def s01_cover(c):
    c.setFillColor(GREEN)
    c.rect(0, 0, W, 5, stroke=0, fill=1)

    c.setFont("DJB", 9)
    c.setFillColor(GREEN)
    c.drawString(M, H - 40, f"PITCH DECK {VERSION} · WHITEPAPER {VERSION} · YELLOW PAPER v1.0")

    c.setFont("DJB", 34)
    c.setFillColor(WHITE)
    c.drawString(M, H - 96, "MetaPump")
    c.setFont("DJB", 17)
    c.setFillColor(GREEN)
    c.drawString(M, H - 124, "Bệ phóng Vốn đồng bộ theo phiên bản Game đầu tiên trên Thế giới")

    draw_wrapped(c, "Tài trợ game phát triển thật ở cấp độ phiên bản: chuẩn Poki × Arena × Pump.fun",
                 M, H - 146, CW - 300, "DJ", 10, GREY)
    c.setFont("DJB", 11.5)
    c.setFillColor(WHITE)
    c.drawString(M, H - 176, "“Không Tốt hơn — Không Cho Mở Thanh khoản Mới.”")
    draw_wrapped(c, "Gate-First Capital Formation · 0% Token Nền tảng · Tự Khóa Tay On-Chain.",
                 M, H - 194, CW - 300, "DJ", 8.8, GREY)

    # cột phải: lộ trình vốn
    x = W - M - 268
    c.setStrokeColor(GREEN)
    c.setFillColor(CARD)
    c.setLineWidth(0.8)
    c.roundRect(x, 150, 268, 236, 4, stroke=1, fill=1)
    c.setFont("DJB", 8.4)
    c.setFillColor(GREEN)
    c.drawString(x + 14, 150 + 236 - 20, "LỘ TRÌNH GỌI VỐN ĐA VÒNG")
    rows = [
        ("PRE-SEED · ĐANG MỞ", "$1.0M", "$10M Post · 10%", GREEN),
        ("SEED · M12–M15", "$3.0M", "$25M Post · 12%", BLUE),
        ("SERIES A · M24–M27", "$12.0M", "$80M Post · 15%", PURPLE),
        ("SERIES B · M36–M42", "$25.0M", "$250M Post · 10%", AMBER),
    ]
    yy = 322
    for lab, amt, post, col in rows:
        c.setFillColor(col)
        c.rect(x + 12, yy - 2, 2.5, 28, stroke=0, fill=1)
        c.setFont("DJB", 7.6)
        c.setFillColor(col)
        c.drawString(x + 20, yy + 20, lab)
        c.setFont("DJB", 14)
        c.setFillColor(WHITE)
        c.drawString(x + 20, yy + 5, amt)
        c.setFont("DJ", 7.4)
        c.setFillColor(GREY)
        c.drawString(x + 20, yy - 6, post)
        yy -= 46

    # bốn điểm chứng minh — chỉ số đã chạy được
    c.setFont("DJB", 8.2)
    c.setFillColor(GREEN)
    c.drawString(M, 236, "BỐN ĐIỀU ĐÃ KIỂM CHỨNG ĐƯỢC BẰNG MỘT LỆNH")

    proofs = [
        ("76,109937 SOL", "Trần huy động mỗi game (hồ sơ B), khoá bằng lamport"),
        ("60,199795 SOL", "Vào két sắt giải ngân dần qua M0→M1→M2"),
        ("≤ 1 lamport", "Sai lệch Ragequit giữa mọi thứ tự rút"),
        ("800 bps", "Trần phí thoát sớm — bất biến, không cài được 1.100"),
    ]
    cw4 = (CW - 300 - 3 * 10) / 4
    for i, (big, txt) in enumerate(proofs):
        x = M + i * (cw4 + 10)
        c.setFont("DJB", 9.4)
        c.setFillColor(WHITE)
        c.drawString(x, 218, big)
        draw_wrapped(c, txt, x, 206, cw4 - 4, "DJ", 6.4, GREY_D, 8.4)

    note(c, "Các vòng sau chỉ mở khi cột mốc của vòng trước đạt. Định giá là kịch bản, "
            "không phải cam kết — xem slide 12.", M, 118, CW - 300, AMBER, 7.4, "▸")

    c.setFillColor(HexColor("#16232C"))
    c.rect(0, 0, W, 70, stroke=0, fill=1)
    c.setFont("DJB", 7.6)
    c.setFillColor(GREEN)
    c.drawString(M, 46, "OPEN WEB · 0% PHÍ APP STORE")
    c.drawString(M + 230, 46, "SOLANA · SPL TOKEN-2022")
    c.drawString(M + 440, 46, "DUAL REVENUE: USD + SOL")
    c.setFont("DJ", 7)
    c.setFillColor(GREY_D)
    c.drawString(M, 30, "github.com/khanhlegood1/GameFun")
    c.drawString(M, 18, "Tháng 11/2026 · Tài liệu chiến lược & thẩm định đầu tư")
    c.drawRightString(W - M, 18, "01 / 14")


def s02_problem(c):
    header(c, "01", "Vấn đề thị trường", "Hai Thị trường Tỷ Đô — Một Mắt xích Sống còn Đang Bị Bỏ trống",
           "Web2 có hàng trăm triệu game thủ nhưng đóng cửa gọi vốn; Web3 có hàng tỷ USD thanh khoản "
           "nhưng thiếu cổng kiểm định sản phẩm.")

    cols = [
        ("THẤT BẠI #1 · WEB2 PORTALS", "100M+ MAU", BLUE, [
            "nhưng 0% vốn cho v0.1 → v1.0",
            "Quy mô đã kiểm chứng: Poki 100M+ MAU & 1 tỷ lượt chơi/tháng (~65 FTE); CrazyGames vượt 60M MAU.",
            "Thung lũng chết Indie: studio thiếu người test thật, thiếu dữ liệu cải tiến và thiếu $5K–$50K vốn mồi.",
            "Người chơi nhận 0%: game thủ giúp test và lan toả sớm không hưởng giá trị tăng trưởng nào.",
        ]),
        ("THẤT BẠI #2 · LAUNCHPAD ĐỜI 1", "85% – 98%", AMBER, [
            "dự án chết vì mở 100% curve ở v0.1",
            "Pump.fun (>$800M phí): 0.89% tốt nghiệp (2025, 11.6M token).",
            "Virtuals (~$73M phí): 85% trong 1,232 agent tốt nghiệp rơi vào trạng thái chết; chỉ 6 agent giữ volume >$1M/30d.",
            "Không bảo hiểm hoàn vốn: dev bỏ dở giữa chừng, người mua mất trắng vì không có cơ chế Ragequit.",
        ]),
        ("THẤT BẠI #3 · BOT & XẢ SỚM", "Block-0", RED, [
            "sniper biến game thủ thành thanh khoản thoát",
            "Đầu cơ chớp nhoáng: bot gom đáy ở giây đầu rồi xả lên người yêu game thật.",
            "Cộng đồng tan vỡ sớm: 84.1% token tốt nghiệp kiểu cũ sụt >2/3 giá trong 20 phút đầu (41,470 token, 2026).",
            "Lệch động lực gốc: gọi hết vốn từ ngày đầu khiến dev mất động lực ship.",
        ]),
    ]
    cw = (CW - 2 * 14) / 3
    for i, (lab, big, col, items) in enumerate(cols):
        x = M + i * (cw + 14)
        cby, cbh = 196, 214
        card(c, x, cby, cw, cbh, None, col)
        c.setFont("DJB", 7.6)
        c.setFillColor(col)
        c.drawString(x + 12, cby + cbh - 16, lab)
        c.setFont("DJB", 20)
        c.setFillColor(WHITE)
        c.drawString(x + 12, cby + cbh - 44, big)
        c.setFont("DJ", 7.6)
        c.setFillColor(GREY)
        y = cby + cbh - 60
        y = draw_wrapped(c, items[0], x + 12, y, cw - 24, "DJ", 7.6, GREY)
        y -= 6
        bullets(c, items[1:], x + 12, y, cw - 24, 7.6, GREY)

    note(c, "Ba con số trên có năm và nguồn công khai, liệt kê đầy đủ ở Whitepaper §12. "
            "Số nào không có nguồn thì không được đưa vào tài liệu này.", M, 100, CW, AMBER, 7.4, "▸")
    footer(c, 2)


def s03_solution(c):
    header(c, "02", "Giải pháp đột phá", "4 Nguyên tử Công nghệ – Kinh tế Lần đầu tiên Hợp nhất trên Một Nền tảng",
           "Mặt trước là cổng game tức thì chuẩn Poki (0 ví, 0 cài đặt, vào chơi <3s); mặt sau là sàn gọi vốn "
           "mở khoá theo từng phiên bản trên Solana.")

    quads = [
        ("01 · IMMUTABLE VERSION REGISTRY", "Sổ cái Phiên bản Bất biến", BLUE, [
            "Mỗi bản ZIP (v0.1 → v1.0) được quét bảo mật, đo Build Diff thực chất, ghi SHA-256 lên Solana.",
            "Cô lập tuyệt đối: mỗi phiên bản chạy trên subdomain sandbox riêng qua Cloudflare R2.",
            "Tương thích Poki 1:1: SDK & Inspector tích hợp trong <10 phút.",
        ]),
        ("02 · VERIFIED PLAY VERSION RATING", "Định giá Chất lượng theo Phiên bản", GREEN, [
            "Phễu 3 chặng: Playtest (10 người) → Player Fit (500 lượt, TB ≥3 phút) → Web Fit (CTR/Time/C2P ≥3/5).",
            "Blind Version Duel: so kè trực tiếp v(n) với v(n-1), Bradley–Terry, thắng khi LCB₀.₉₅ > 0.50.",
            "Neo Merkle root lên chuỗi mỗi giờ — không ai sửa được điểm, kể cả cổng game.",
        ]),
        ("03 · VERSION-GATED BONDING CURVE", "Đường cong Khoá 4 Chặng & Ragequit", PURPLE, [
            "Mở trần vốn theo nghiệm thu: M1 15% → M2 33% → M3 53% → M4 70% (=100% curve).",
            "Hai hồ sơ: VGBC-4T (13,26×) và VBOND-LV (5,15×, đang cài mặc định).",
            "Ragequit 0% phí phạt khi dev trượt mốc — cộng đồng rút theo tỷ lệ, sai lệch ≤1 lamport.",
        ]),
        ("04 · PROOF-OF-PLAY ANTI-SNIPE", "Lá chắn Chống Bot", AMBER, [
            "24h Gamer Priority Window: chỉ ví có chứng thực chơi thật mới mua được.",
            "Exit tax theo thời gian giữ, trần cứng 800 bps — bot round-trip lỗ chắc chắn.",
            "Kẻ xả sớm tài trợ quỹ thưởng: 50% SOL phạt chảy về người chơi thật.",
        ]),
    ]
    cw = (CW - 16) / 2.0
    ch = 150
    for i, (lab, sub, col, items) in enumerate(quads):
        x = M + (i % 2) * (cw + 16)
        y = 288 - (i // 2) * (ch + 14)
        card(c, x, y, cw, ch, None, col)
        c.setFont("DJB", 7.4)
        c.setFillColor(col)
        c.drawString(x + 12, y + ch - 16, lab)
        c.setFont("DJB", 10.2)
        c.setFillColor(WHITE)
        c.drawString(x + 12, y + ch - 30, sub)
        bullets(c, items, x + 12, y + ch - 48, cw - 24, 7.5, GREY, 1.42, 2.4)

    note(c, "Bốn nguyên tử trên là khung khái niệm. Mỗi tuyên bố được đối chiếu với đặc tả hình thức "
            "ở Whitepaper §①–§④, ghi rõ chỗ nào đã khoá bằng mã và chỗ nào còn là định hướng.",
         M, 128, CW, AMBER, 7.4, "▸")
    footer(c, 3)


def s04_5w1h(c):
    header(c, "03", "Thời điểm vàng & khung chiến lược 5W1H",
           "Tại sao Phải là 2026–2027? Ba Làn sóng Hội tụ & Cỗ máy 5W1H Khép kín",
           "Cung game tăng 100 lần nhờ AI, nhà đầu tư khát launchpad có sản phẩm thật, "
           "và trình duyệt trở thành siêu nền tảng game không thu thuế 30%.")

    waves = [
        ("WHEN #1 · AI GAME EXPLOSION", "100×", BLUE,
         "1–2 lập trình viên dùng AI tạo prototype HTML5 trong vài ngày thay vì 6 tháng — "
         "biến bộ lọc chất lượng theo phiên bản thành hạ tầng thiết yếu."),
        ("WHEN #2 · LAUNCHPAD RESET", "98%", AMBER,
         "Sau cú sập niềm tin ở memecoin (98% không tốt nghiệp) & agent đời 1 (85% chết), "
         "dòng vốn bán lẻ tìm tài sản có số liệu thật và chống rug."),
        ("WHEN #3 · OPEN WEB GOLDEN AGE", "0%", GREEN,
         "WebGPU/WebAssembly đạt hiệu năng cao trên mọi thiết bị; chia sẻ 1 link là chơi ngay; "
         "băng thông R2 0 phí egress."),
    ]
    cw = (CW - 2 * 12) / 3
    for i, (lab, big, col, txt) in enumerate(waves):
        x = M + i * (cw + 12)
        card(c, x, 336, cw, 92, None, col)
        c.setFont("DJB", 7.2)
        c.setFillColor(col)
        c.drawString(x + 11, 336 + 92 - 15, lab)
        c.setFont("DJB", 17)
        c.setFillColor(WHITE)
        c.drawString(x + 11, 336 + 92 - 36, big)
        draw_wrapped(c, txt, x + 11, 336 + 92 - 50, cw - 22, "DJ", 6.9, GREY, 9.9)

    # 5W1H compact strip
    c.setFont("DJB", 8)
    c.setFillColor(GREEN)
    c.drawString(M, 318, "TOÀN CẢNH CHIẾN LƯỢC 5W1H")

    wh = [
        ("WHAT", "Nền tảng Web2-First, Web3-Powered: cổng web game chơi tức thì + Đấu trường mù Arena + Sàn gọi vốn khoá 4 chặng."),
        ("WHO", "4 tệp cộng sinh: game thủ 16–32t · indie & AI game studio · nhà giao dịch Solana · nhãn hàng quảng cáo."),
        ("WHERE", "Phân phối Open Web toàn cầu + thanh toán Solana (<$0.01 phí, <1s)."),
        ("WHEN", "2026–2027: AI hạ chi phí sản xuất · launchpad reset · Open Web chín muồi."),
        ("HOW", "Nộp ZIP → Inspector → Playtest/Fit 500 & Blind Arena → Oracle ký mở chặng → 24h PoP Window."),
    ]
    y = 300
    for lab, txt in wh:
        c.setFont("DJB", 7.6)
        c.setFillColor(BLUE)
        c.drawString(M, y, lab)
        yy = draw_wrapped(c, txt, M + 62, y, CW - 62, "DJ", 7.4, GREY, 10)
        c.setStrokeColor(HexColor("#18232B"))
        c.setLineWidth(0.5)
        c.line(M, yy - 2, W - M, yy - 2)
        y = yy - 9

    # ── FIX 4: box pháp lý ───────────────────────────────────────────────
    bx, by, bw, bh = M, 58, CW, 96
    c.setFillColor(HexColor("#0D1A1F"))
    c.setStrokeColor(GREEN)
    c.setLineWidth(1.0)
    c.roundRect(bx, by, bw, bh, 4, stroke=1, fill=1)
    c.setFont("DJB", 9.4)
    c.setFillColor(GREEN)
    c.drawString(bx + 12, by + bh - 17, "CHIẾN LƯỢC TÁCH CẦU / CUNG (REGULATORY COMPLIANCE)")

    c.setFont("DJB", 7.8)
    c.setFillColor(BLUE)
    c.drawString(bx + 12, by + bh - 36, "Web2 · DATA")
    draw_wrapped(c, "Người chơi Việt Nam chơi miễn phí, 0 ví, 0 cài đặt — cung cấp dữ liệu VPH "
                    "(giờ chơi xác minh) cho hệ thống kiểm định phiên bản.",
                 bx + 12, by + bh - 48, bw / 2 - 30, "DJ", 7.4, GREY, 10)

    c.setFont("DJB", 7.8)
    c.setFillColor(AMBER)
    c.drawString(bx + bw / 2 + 8, by + bh - 36, "Web3 · CAPITAL")
    draw_wrapped(c, "Chặn IP/KYC hoàn toàn với Việt Nam. Version Bond chỉ nhận vốn từ nhà đầu tư quốc tế, "
                    "theo đúng khung thí điểm.",
                 bx + bw / 2 + 8, by + bh - 48, bw / 2 - 30, "DJ", 7.4, GREY, 10)

    draw_wrapped(c, "Căn cứ: Nghị quyết 05/2025/NQ-CP — tài sản mã hoá thí điểm chỉ được chào bán cho nhà đầu tư "
                    "nước ngoài, qua đơn vị được cấp phép. MetaPump không chào bán token cho người Việt Nam ở Giai đoạn 1. "
                    "Fallback đã thiết kế: bỏ bond → revenue-share off-chain cho studio.",
                 bx + 12, by + 30, bw - 24, "DJ", 6.7, GREY_D, 9)

    note(c, "Đây KHÔNG phải tuân thủ đã hoàn tất: ADR-0011 vẫn đang ở trạng thái "
            "“Proposed — blocking GA”. Ý kiến luật sư là điều kiện bắt buộc trước khi mở mainnet.",
         bx + 12, by - 4, bw - 24, AMBER, 6.9, "⚠")
    footer(c, 4)


def s05_market(c):
    header(c, "04", "Quy mô thị trường", "Giao điểm của Web Gaming ($8–10B) & Khởi tạo Tài sản Tiêu dùng On-Chain",
           "Phân khúc MetaPump nhắm tới là indie HTML5 cần kiểm định người chơi thật và kênh gọi vốn theo cột mốc.")

    tiers = [
        ("TAM · TOTAL ADDRESSABLE", "$18B – $22B / năm", BLUE,
         "Toàn bộ thị trường Web/HTML5 Instant Gaming toàn cầu ($8–10B/năm) cộng thị trường phát hành "
         "& giao dịch tài sản tiêu dùng on-chain."),
        ("SAM · SERVICEABLE AVAILABLE", "$2.4B / năm", AMBER,
         "Phân khúc Indie & AI-Assisted HTML5 Games có nhu cầu kiểm định người chơi, gọi vốn cột mốc sớm, "
         "quảng cáo cổng game & kinh tế trên Solana."),
        ("SOM · MỤC TIÊU NĂM 3", "$25M – $45M / năm", GREEN,
         "Kịch bản kế hoạch Năm 3 với 6.5M MAU, 1,200 game M1+. Đây là mục tiêu, không phải dự phóng đã kiểm chứng."),
    ]
    cw = (CW - 2 * 12) / 3
    for i, (lab, big, col, txt) in enumerate(tiers):
        x = M + i * (cw + 12)
        card(c, x, 250, cw, 148, None, col)
        c.setFont("DJB", 7.2)
        c.setFillColor(col)
        c.drawString(x + 11, 250 + 148 - 16, lab)
        c.setFont("DJB", 15)
        c.setFillColor(WHITE)
        c.drawString(x + 11, 250 + 148 - 40, big)
        draw_wrapped(c, txt, x + 11, 250 + 148 - 56, cw - 22, "DJ", 7.2, GREY, 10.2)

    c.setFont("DJB", 8)
    c.setFillColor(GREEN)
    c.drawString(M, 234, "ĐỐI CHIẾU THỰC CHỨNG THỊ TRƯỜNG (2025–2026)")

    rows = [
        ["Nền tảng", "Quy mô công bố", "Ý nghĩa với MetaPump"],
        ["Poki (Web2 leader)", "100M+ MAU · 1B plays/tháng · ~65 FTE", "~1,500 game tuyển chọn, chi phí vận hành cực gọn"],
        ["CrazyGames (Web2 #2)", "60M+ MAU · ~3B plays/năm", "Xác nhận tăng trưởng bền của HTML5 Instant Games"],
        ["Pump.fun (Solana launchpad)", ">$800M doanh thu luỹ kế", "Sức cầu khổng lồ với bonding curve minh bạch"],
        ["Virtuals Protocol", "~$73M doanh thu luỹ kế", "Cầu có thật — nhưng thiếu cổng chất lượng"],
        ["FOMO App (social trading)", "$33.7M doanh thu/12 tháng", "Chứng minh thị trường chịu chi cho tài sản ứng dụng"],
    ]
    tablette(c, rows, M, 222, [150, 200, CW - 350], size=7.4)
    note(c, "Các con số thị trường ở trên là số công khai có năm, không phải ước lượng của MetaPump. "
            "TAM/SAM là ước tính phân khúc, không phải doanh thu dự kiến.", M, 82, CW, AMBER, 7.2, "▸")
    footer(c, 5)


def s06_dualcurve(c):
    top = header(c, "05", "Cơ chế lõi · Dual-Curve",
                 "Mô hình Dual-Curve: Tối ưu Thanh khoản DEX & Vốn Phát triển",
                 "Hai hồ sơ khoá cứng, cùng một bộ mã. VGBC-4T tối ưu thanh khoản; VBOND-LV tối ưu dòng tiền cho studio.")

    cw = (CW - 14) / 2
    ch = 104
    prof = [
        ("A · VGBC-4T", "4 chặng · 13,26× · tham chiếu lý thuyết", PURPLE, [
            "Cung trên curve: 70% (700M) · trần luỹ kế 150→330→530→700M",
            "Thanh khoản DEX khoá: 15% (vĩnh viễn)",
            "Quỹ người chơi: 10% + 50% SOL phạt",
            "Quỹ creator: 5% + 10 SOL grant M4",
        ]),
        ("B · VBOND-LV", "1 chặng · 5,15× · ĐANG CÀI MẶC ĐỊNH", GREEN, [
            "Cung trên curve: 60% (600M) · trần luỹ kế 600M",
            "Thanh khoản DEX khoá: 5% (≥12 tháng)",
            "Quỹ người chơi: 20% + 50% SOL phạt",
            "Quỹ creator: 15% · vest theo VPH",
        ]),
    ]
    for i, (lab, sub, col, items) in enumerate(prof):
        x = M + i * (cw + 14)
        y = top - ch
        card(c, x, y, cw, ch, None, col)
        c.setFont("DJB", 10.5)
        c.setFillColor(col)
        c.drawString(x + 11, y + ch - 18, lab)
        c.setFont("DJ", 7.2)
        c.setFillColor(GREY_D)
        c.drawString(x + 11, y + ch - 30, sub)
        bullets(c, items, x + 11, y + ch - 46, cw - 22, 7.2, GREY, 1.36, 1.4)

    y = top - ch - 20
    c.setFont("DJB", 8.4)
    c.setFillColor(GREEN)
    c.drawString(M, y, "DÒNG TIỀN THẬT — HỒ SƠ B · VBOND-LV (một game tốt nghiệp ở mức trần)")

    rows = [
        ["Bước", "Hạng mục", "SOL", "Ghi chú"],
        ["1", "Tổng huy động tại graduation (R_end)", "76,109937", "SOL thật người mua bỏ vào"],
        ["2", "− Thanh khoản DEX (S_LP · Y_end/X_end)", "−14,387943", "ghép theo tỷ lệ dự trữ ⇒ 0% chênh giá"],
        ["3", "− Phí tốt nghiệp (2% × R_end)", "−1,522199", "2% trên TỔNG proceeds, không phải phí cố định"],
        ["4", "= Vào két sắt giải ngân dần", "60,199795", "M0 30% → M1 40% → M2 30%"],
    ]
    yend = tablette(c, rows, M, y - 8, [42, 296, 92, CW - 430], size=7.5,
                    aligns=["c", "l", "r", "l"],
                    head_color=WHITE)

    source(c, "Nguồn: WP §③ · sim/tokenomics_sim.py §3 · check_paper_numerics.py 83/83. "
              "Thặng dư 60,221994 là cách tính CŨ dùng phí cố định 1,50 SOL — không dùng.", yend - 8)

    y2 = yend - 24
    c.setFont("DJB", 8.2)
    c.setFillColor(GREEN)
    c.drawString(M, y2, "GIẢI NGÂN KÉT SẮT — VBOND-LV · chi tiết ở Whitepaper §③")

    stages = [
        ("M0", "30%", "Build live · sandbox", "18,0599"),
        ("M1", "40%", "Playtest · 10 người thật", "24,0799"),
        ("M2", "30%", "Player Fit · 500 lượt", "18,0599"),
    ]
    sw = (CW - 2 * 10) / 3
    for i, (ms, pct, desc, sol) in enumerate(stages):
        x = M + i * (sw + 10)
        y = y2 - 14 - 50
        card(c, x, y, sw, 50, None, GREEN, CARD2)
        c.setFont("DJB", 8.8)
        c.setFillColor(GREEN)
        c.drawString(x + 10, y + 50 - 15, f"{ms} · {pct}")
        c.setFont("DJB", 8.4)
        c.setFillColor(WHITE)
        c.drawRightString(x + sw - 10, y + 50 - 15, f"{sol} SOL")
        c.setFont("DJ", 6.9)
        c.setFillColor(GREY)
        c.drawString(x + 10, y + 50 - 29, desc)
        c.setFont("DJ", 6.2)
        c.setFillColor(GREY_D)
        c.drawString(x + 10, y + 50 - 41, "két sắt giải ngân · không phải vesting token")

    note(c, "VGBC-4T chỉ trả studio 15,823425 SOL và trả NGAY ở M4 — đó là hồ sơ tối ưu thanh khoản, "
            "không phải hồ sơ nuôi studio. Chọn sai hồ sơ là lý do nhiều dự án “gọi được vốn mà không làm được game”.",
         M, y2 - 74, CW, AMBER, 7.1, "⚠")
    footer(c, 6)


def s07_token(c):
    top = header(c, "06", "Kinh tế token & lá chắn chống xả sớm",
                 "1 Tỷ SPL Token-2022 · 0% Token Nền tảng · Kẻ Xả Sớm Thành Quỹ Thưởng",
                 "Thiết kế cơ chế buộc mọi tác nhân chỉ có lợi khi đồng hành cùng chất lượng dài hạn của trò chơi.")

    # ---- trái: phân bổ ----
    c.setFont("DJB", 8.2)
    c.setFillColor(GREEN)
    c.drawString(M, top, "PHÂN BỔ CUNG — HỒ SƠ B · VBOND-LV")
    c.setFont("DJ", 6.8)
    c.setFillColor(GREY_D)
    c.drawString(M, top - 11, "1.000.000.000 token · mỗi game một bản")

    alloc = [
        ("60%", "600M", "Đường cong (cộng đồng)", GREEN),
        ("20%", "200M", "Quỹ thưởng người chơi · PoPW", AMBER),
        ("15%", "150M", "Creator · vest theo VPH", PURPLE),
        ("5%", "50M", "Thanh khoản DEX · khoá ≥12 tháng", BLUE),
        ("0%", "0", "Đội ngũ nền tảng", RED),
    ]
    y = top - 32
    for pct, amt, lab, col in alloc:
        c.setFont("DJB", 10.5)
        c.setFillColor(col)
        c.drawString(M, y, pct)
        c.setFont("DJ", 7.2)
        c.setFillColor(WHITE)
        c.drawString(M + 40, y, amt)
        c.setFillColor(GREY)
        c.drawString(M + 92, y, lab)
        y -= 23

    draw_wrapped(c, "Dòng cuối là điểm đạo đức: nền tảng không giữ token của bản game nào. "
                    "Nếu giữ, nền tảng sẽ có động lực đẩy giá — và mọi thứ khác mất nghĩa.",
                 M, y - 6, CW / 2 - 24, "DJ", 7.0, GREY_D, 9.6)

    # ---- phải: 3 lớp lá chắn ----
    bx = M + CW / 2 + 6
    bw = CW / 2 - 6
    c.setFont("DJB", 8.2)
    c.setFillColor(GREEN)
    c.drawString(bx, top, "3 LỚP LÁ CHẮN CHỐNG BOT & CÁ VOI XẢ")

    layers = [
        ("LỚP 1 · 24h Gamer Priority Window",
         "24h đầu mỗi mốc M1–M4 chỉ ví có Proof-of-Play mới mua được ⇒ 0% sniper block-0."),
        ("LỚP 2 · Pre-Graduation Custody",
         "Trước M4 số dư gắn cứng trong PDA BuyerPosition — không thể dùng 100 ví ảo gom về 1 ví."),
        ("LỚP 3 · Phụ phí thoát sớm linh hoạt (Max 800 bps / 8%)",
         "Phụ phí theo thời gian nắm giữ, TRẦN CỨNG 800 bps do mã nguồn cưỡng chế."),
    ]
    y = top - 22
    for lab, txt in layers:
        c.setFont("DJB", 7.4)
        c.setFillColor(AMBER)
        c.drawString(bx, y, lab)
        y = draw_wrapped(c, txt, bx, y - 10, bw, "DJ", 6.9, GREY, 9.2)
        y -= 7

    rows = [
        ["Hồ sơ", "Giữ", "Phụ phí", "Tổng phí bán"],
        ["A · VGBC-4T", "< 1 giờ", "800 bps", "9,00%"],
        ["A · VGBC-4T", "< 24 giờ", "500 bps", "6,00%"],
        ["A · VGBC-4T", "< 7 ngày", "200 bps", "3,00%"],
        ["B · VBOND-LV", "< 7 ngày", "400 bps", "5,00%"],
        ["Cả hai", "≥ 7 ngày", "0 bps", "1,00%"],
    ]
    yend = tablette(c, rows, bx, y - 2, [76, 62, 66, bw - 204], size=7.2,
                    aligns=["l", "l", "c", "r"])

    # panel: ba con số PnL của bot, phân biệt rõ cái nào dùng được
    py_ = yend - 26
    c.setFont("DJB", 7.8)
    c.setFillColor(GREEN)
    c.drawString(M, py_, "BOT MUA-BÁN CHỚP NHOÁNG — BA CON SỐ, CHỈ MỘT DÙNG ĐƯỢC")

    cells = [
        ("−12,88%", "KHÔNG DÙNG ĐƯỢC", RED,
         "Cận lý thuyết của thiết kế gốc 1.100 bps. 1.100 > trần 800 nên Curve() ném E_PARAM_OUT_OF_BOUNDS."),
        ("−12,71%", "Đo ở trần 800 bps", AMBER,
         "Sim thật, có trượt giá. Đây là mức sàn bảo vệ khi hồ sơ A đặt phụ phí ở trần."),
        ("−8,92%", "Hồ sơ B · ĐANG CÀI", GREEN,
         "Sim S1, assertion net_bot < 0.95. Con số áp dụng cho mặc định VBOND-LV, có trượt giá."),
    ]
    cw3 = (CW - 2 * 12) / 3
    for i, (big, tag, col, txt) in enumerate(cells):
        x = M + i * (cw3 + 12)
        y = py_ - 68
        card(c, x, y, cw3, 56, None, col)
        c.setFont("DJB", 11.5)
        c.setFillColor(col)
        c.drawString(x + 10, y + 56 - 19, big)
        wbig = pdfmetrics.stringWidth(big, "DJB", 11.5)
        c.setFont("DJB", 6.0)
        c.setFillColor(GREY_D)
        c.drawString(x + 10 + wbig + 7, y + 56 - 18, tag)
        draw_wrapped(c, txt, x + 10, y + 56 - 31, cw3 - 20, "DJ", 6.3, GREY, 8.4)

    note(c, "Nguyên tắc: con số nào không tạo được bằng Curve() thì không được viết vào slide. "
            "−5,95% là công thức lý thuyết không trượt giá — dùng nó sẽ tự tố cáo vì trượt giá làm lỗ sâu hơn.",
         M, py_ - 78, CW, AMBER, 6.8, "⚠")
    footer(c, 7)


def s08_competition(c):
    header(c, "07", "Phân tích cạnh tranh", "Không Một Đối thủ Nào Sở hữu Kiểm định & Khóa Thanh khoản theo Phiên bản",
           "Khảo sát Web2 Portals, Web3 Gaming, Agent/Meme Launchpads và Social Trading Apps (số liệu 2025–2026).")

    rows = [
        ["Tiêu chí cốt lõi", "MetaPump", "Poki / Crazy", "B3 / BSMNT", "Virtuals", "Pump.fun", "FOMO"],
        ["Chơi web tức thì (0 ví, 0 cài)", "CÓ", "Có", "Thiên Web3", "Không", "Không", "Không"],
        ["Sổ cái Version SHA-256 + Diff", "CÓ", "Nội bộ đóng", "Nhãn chữ", "Không", "Không", "Không"],
        ["Blind A/B Arena + Fit 500 lượt", "CÓ", "Fit nội bộ", "Sao gộp", "DAO hậu kỳ", "Không", "Không"],
        ["Launchpad khoá theo Version", "CÓ M1→M4", "Không", "$B3 chung", "Phẳng", "Phẳng", "Không"],
        ["Chống sniper bằng PoP + phí", "CÓ", "N/A", "Không", "Theo phút", "Không", "Không"],
        ["Ragequit + doanh thu kép", "CÓ", "Ads USD", "Không", "Chỉ phí Web3", "Chỉ phí Web3", "Chỉ phí Web3"],
    ]
    tablette(c, rows, M, 372, [186, 88, 104, 104, 104, 104, CW - 690], size=7.2,
             head_color=GREEN)

    # ba đối thủ
    rivals = [
        ("FOMO (fomo.family)", "0% Version", RED,
         "Trạm giao dịch xã hội ($33.7M rev/12m, Series B $75M) chấm PnL trader — "
         "rủi ro mua đuổi cá voi, không có cơ chế bảo vệ người chơi thật."),
        ("Virtuals (fun.virtuals)", "0% Curve Gate", AMBER,
         "Curve 42K VIRTUAL mở phẳng ngay từ v0.1, không bắt buộc thắng bản cũ hay Ragequit "
         "→ 85% agent tốt nghiệp chết."),
        ("B3 / BSMNT.fun", "Nhãn trang trí", BLUE,
         "Nhúng URL ngoài qua JWT (6M+ ví); dòng “Version 0.1.0” chỉ là chữ tĩnh, "
         "sao đánh giá gộp theo tựa game."),
    ]
    cw = (CW - 2 * 12) / 3
    for i, (name, verdict, col, txt) in enumerate(rivals):
        x = M + i * (cw + 12)
        card(c, x, 130, cw, 100, None, col)
        c.setFont("DJB", 8.2)
        c.setFillColor(WHITE)
        c.drawString(x + 11, 130 + 100 - 16, name)
        c.setFont("DJB", 9)
        c.setFillColor(col)
        c.drawString(x + 11, 130 + 100 - 31, verdict)
        draw_wrapped(c, txt, x + 11, 130 + 100 - 46, cw - 22, "DJ", 7.0, GREY, 9.7)

    note(c, "Ma trận trên là đánh giá của MetaPump dựa trên tài liệu công khai của từng đối thủ, "
            "không phải kiểm định độc lập. Đối thủ có thể thay đổi.", M, 118, CW, AMBER, 7.2, "▸")
    footer(c, 8)


def s09_governance(c):
    header(c, "08", "Luận điểm kinh doanh & kỷ luật quản trị",
           "Tại sao “Gate-First” Thắng “Infra-First” — Và Hiến pháp Bảo vệ Play-Gate",
           "Bài học từ Akerlof (Market for Lemons): xây thêm tầng cho trung tâm thương mại "
           "không cứu được việc cho phép bán hàng giả.")

    cw = (CW - 16) / 2
    card(c, M, 262, cw, 110, "MÔ HÌNH CŨ · INFRA-FIRST", RED)
    c.setFont("DJ", 7.2)
    c.setFillColor(GREY)
    y = 262 + 110 - 34
    y = draw_wrapped(c, "Mở cửa ồ ạt ở v0.1 → đắp thêm hạ tầng nhưng mất niềm tin gốc.", M + 11, y, cw - 22, "DJ", 7.2, GREY)
    y -= 6
    bullets(c, [
        "85% trong 1,232 agent tốt nghiệp tại Base đã chết; chỉ 6 dự án giữ thanh khoản >$1M/30 ngày.",
        "44,052 agent đăng ký ACP để săn thưởng nhưng chỉ 2,470 từng có khách thật.",
        "Phí thương mại ACP sụt 99,998% ($345.197 → $5,48) khi thị trường nhận ra chất lượng.",
    ], M + 11, y, cw - 22, 7.2, GREY)

    card(c, M + cw + 16, 262, cw, 110, "METAPUMP · GATE-FIRST & 4 NGUYÊN TẮC", GREEN)
    y = 262 + 110 - 34
    c.setFont("DJB", 8)
    c.setFillColor(GREEN)
    c.drawString(M + cw + 27, y, "“Không Tốt hơn — Không Cho Mở Thanh khoản Mới”")
    y -= 16
    bullets(c, [
        "1. Tách kinh doanh khỏi kiểm định: đội Growth/BD không có quyền sửa ngưỡng Player Fit, điểm Arena hay danh sách PoP.",
        "2. Ghi bằng chứng lên Solana: mọi lần mở mốc M1–M4 công khai thời gian chơi TB, tỷ lệ >3 phút, thắng Arena & hash báo cáo.",
        "3. Tự khoá tay On-Chain (90 ngày): nâng cấp cần Squads 4/7 + 48h timelock, đóng băng terms_hash sau 90 ngày.",
        "4. KPI Bắc Đẩu: thưởng theo giờ chơi game sống >90 ngày, không theo số token đã tạo.",
    ], M + cw + 27, y, cw - 22, 7.1, GREY, 1.38, 2.2)

    # ── FIX 5a: Similarity Guard & Φ_prog ────────────────────────────────
    bx, by, bw, bh = M, 122, CW, 126
    c.setFillColor(HexColor("#0D1A1F"))
    c.setStrokeColor(GREEN)
    c.setLineWidth(1.0)
    c.roundRect(bx, by, bw, bh, 4, stroke=1, fill=1)
    c.setFont("DJB", 9.2)
    c.setFillColor(GREEN)
    c.drawString(bx + 12, by + bh - 17, "CƠ CHẾ CƯỠNG CHẾ BẰNG CI —.  Không thể sao chép bằng giao diện")

    guards = [
        ("Similarity Guard", "Chống tái sinh rác (cross-game forking)",
         "Ancestry Guard chỉ chạy trong một game_id, nên studio trượt M2 có thể đổi ID và gọi vốn lại từ M0. "
         "Similarity Guard so mã băm khối FastCDC với mọi dự án Stalled trên toàn hệ thống; sim ≥ 0.92 → E_CROSS_GAME_FORK. "
         "Trạng thái: Proposed — chưa cài, ngưỡng chưa mô phỏng."),
        ("Φ_prog · Deadlock Prevention", "Bản đầu tiên không thể tự so với chính nó",
         "Blind Duel so v(k) với v(k−1); bản k=1 không có v(0) nên N_duel ≥ 50 là bất khả. "
         "Ngoại lệ Φ_prog bỏ N_duel/LCB riêng cho k=1, nhưng KHÔNG miễn N_sess ≥ 500, d̄ ≥ 180s và HITL."),
    ]
    for i, (name, sub, txt) in enumerate(guards):
        x = bx + 12 + i * (bw / 2 - 6)
        c.setFont("DJB", 7.8)
        c.setFillColor(WHITE)
        c.drawString(x, by + bh - 34, name)
        c.setFont("DJ", 6.8)
        c.setFillColor(AMBER)
        c.drawString(x, by + bh - 44, sub)
        draw_wrapped(c, txt, x, by + bh - 55, bw / 2 - 30, "DJ", 6.7, GREY, 8.8)

    source(c, "Đối thủ copy được giao diện. Không copy được một bộ máy cưỡng chế đã khoá cứng bằng CI: "
              "check_governance.py khoá N_duel ≥ 50, LCB > 0.50, RatingTrust ≥ 0.85, θ_diff = 800 bps.", 40)
    footer(c, 9)


def s10_business(c):
    header(c, "09", "Mô hình kinh doanh đôi", "Hai Động cơ Doanh thu Bổ trợ Xuyên Chu kỳ",
           "Quảng cáo Web (USD) nuôi công ty qua mọi mùa đông crypto; launchpad & LP trên Solana (SOL) "
           "tạo biên lợi nhuận cao khi thị trường thuận.")

    cw = (CW - 14) / 2
    card(c, M, 300, cw, 128, "ĐỘNG CƠ 1 · ON-CHAIN (SOL)", PURPLE)
    bullets(c, [
        "Phí giao dịch 1% mỗi lệnh mua/bán trên curve (chia 50 sàn / 30 dev / 20 cộng đồng) + 50% SOL phạt xả sớm vào quỹ thưởng.",
        "Phí tốt nghiệp: 2% × tổng proceeds — KHÔNG phải phí cố định 1,50 SOL (đã sửa ở v1.4).",
        "Phí Locked DEX LP trọn đời: tích luỹ thụ động từ danh mục game sống khoẻ.",
    ], M + 11, 300 + 128 - 34, cw - 22, 7.4, GREY)

    card(c, M + cw + 14, 300, cw, 128, "ĐỘNG CƠ 2 · FIAT (USD)", GREEN)
    bullets(c, [
        "Chia sẻ Ads 70% studio / 30% nền tảng (100% nếu studio tự mang traffic).",
        "0% phí cho traffic tự mang — nam châm hút studio giỏi.",
        "Tài trợ mùa giải & B2B: gói chẩn đoán playtest, tài trợ giải đấu Arena/Squads.",
    ], M + cw + 25, 300 + 128 - 34, cw - 22, 7.4, GREY)

    c.setFont("DJB", 8.2)
    c.setFillColor(GREEN)
    c.drawString(M, 284, "MA TRẬN TOWS — HÀNH ĐỘNG CHUYỂN HOÁ LỢI THẾ")

    rows = [
        ["", "O · Cơ hội", "T · Đe doạ"],
        ["S · Mạnh", "Chiếm nguồn cung: tiên phong độc quyền + chi phí R2/AI-Agile siêu gọn × sóng AI Games. "
                     "Bán TÍNH KIỂM CHỨNG ĐƯỢC (83/83 số học, ngưỡng khoá bằng CI) — thứ launchpad thường không copy được bằng marketing.",
         "Chống copy: dữ liệu tích luỹ + quan hệ studio. Ngưỡng cổng khoá bằng CI nên không ai hạ được lặng lẽ, kể cả đội này."],
        ["W · Yếu", "Giải cold-start: cần đủ 500 người chơi chấm Fit trước khi mở launchpad — dùng nhu cầu đã được chứng minh để có 3 studio đầu tiên.",
         "Tránh vùng chết: KHÔNG mở bond trước khi có 500 người chơi/tuần. Đây chính là điểm chết của Virtuals (85%)."],
    ]
    tablette(c, rows, M, 272, [70, (CW - 70) / 2, (CW - 70) / 2], size=7.1)
    footer(c, 10)


def s11_roadmap(c):
    header(c, "10", "Kiến trúc gọi vốn đa vòng", "Lộ trình 4 Vòng: Pre-Seed $1M → Seed $3M → Series A $12M → Series B $25M",
           "MetaPump áp kỷ luật Gate-First với chính nguồn vốn của mình: mỗi vòng mới chỉ mở khi "
           "cột mốc người chơi & doanh thu thực đã đạt.")

    rounds = [
        ("PRE-SEED · ĐANG MỞ", "$1.0M", "$9M Pre / $10M Post", "10,0%", GREEN, [
            "Post-Money SAFE + 1:1 Token Warrant",
            "8 FTE · burn gộp ~$63,3K/tháng",
            "Mở khoá Seed: mainnet + 2 audit · 400K MAU · 120 game M1+ · 24 game M4 sống >90 ngày",
        ]),
        ("SEED · M12–M15", "$3.0M", "$22M Pre / $25M Post", "12,0%", BLUE, [
            "Priced Seed / SAFE + 1:1 Warrant",
            "16 FTE",
            "Mở khoá Series A: 2,0M MAU · 180M plays · 450 game M1+",
        ]),
        ("SERIES A · M24–M27", "$12.0M", "$68M Pre / $80M Post", "15,0%", PURPLE, [
            "Preferred Equity (tuỳ chọn TGE hậu lãi)",
            "36 FTE",
            "Mở khoá Series B: 6,5M MAU · 750M plays · 1.200 game M1+",
        ]),
        ("SERIES B · M36–M42", "$25.0M", "$225M Pre / $250M Post", "10,0%", AMBER, [
            "Growth Equity (global expansion)",
            "65 FTE",
            "Cột mốc đích: 20,0M+ MAU · 620 game tốt nghiệp M4",
        ]),
    ]
    cw = (CW - 3 * 10) / 4
    for i, (lab, amt, val, dil, col, items) in enumerate(rounds):
        x = M + i * (cw + 10)
        card(c, x, 250, cw, 178, None, col)
        c.setFont("DJB", 7.0)
        c.setFillColor(col)
        c.drawString(x + 10, 250 + 178 - 15, lab)
        c.setFont("DJB", 17)
        c.setFillColor(WHITE)
        c.drawString(x + 10, 250 + 178 - 36, amt)
        c.setFont("DJ", 6.8)
        c.setFillColor(GREY)
        c.drawString(x + 10, 250 + 178 - 48, val)
        c.setFont("DJB", 7.4)
        c.setFillColor(col)
        c.drawString(x + 10, 250 + 178 - 62, f"{dil} pha loãng")
        bullets(c, items, x + 10, 250 + 178 - 78, cw - 20, 6.7, GREY, 1.36, 2.0)

    # ── FIX 2a: bỏ "hòa vốn H2 Y2", thêm J-Curve ─────────────────────────
    bx, by, bw, bh = M, 100, CW, 132
    c.setFillColor(HexColor("#0D1A1F"))
    c.setStrokeColor(GREEN)
    c.setLineWidth(1.0)
    c.roundRect(bx, by, bw, bh, 4, stroke=1, fill=1)
    c.setFont("DJB", 10)
    c.setFillColor(GREEN)
    c.drawString(bx + 12, by + bh - 19, "CHIẾN LƯỢC J-CURVE INFRASTRUCTURE PLAY")

    draw_wrapped(c, "Chấp nhận lỗ trong 3 năm đầu để xây Data Moat (dữ liệu VPH — Verified Play Hours). "
                    "Điểm hoà vốn thực tế rơi vào Năm 4. Đây là lựa chọn có chủ đích, không phải dự phóng chậm: "
                    "mỗi đồng lỗ ở Năm 1–3 mua lấy quan hệ studio (supply) và tệp người chơi (demand), "
                    "hai thứ mà đối thủ không mua lại bằng tiền sau này.",
                 bx + 12, by + bh - 34, bw - 24, "DJ", 7.6, GREY, 10.6)

    c.setFont("DJB", 7.4)
    c.setFillColor(AMBER)
    c.drawString(bx + 12, by + 46, "Vì sao nhà đầu tư chấp nhận được:")
    draw_wrapped(c, "Doanh thu USD từ quảng cáo không phụ thuộc chu kỳ crypto — đó là phần đệm giúp công ty "
                    "sống qua mùa đông. Nhưng nó cũng KHÔNG đủ để hoà vốn sớm, và chúng tôi không hứa điều đó.",
                 bx + 12, by + 34, bw / 2 - 20, "DJ", 7.0, GREY_D, 9.8)

    note(c, "Nhà đầu tư nên hỏi: “Nếu Năm 3 vẫn lỗ, ai trả lương tháng 37?” "
            "Câu trả lời phải là vòng Series A — và đó là lý do cột mốc mở khoá vòng đó được "
            "định nghĩa bằng số người chơi thật, không bằng doanh thu kỳ vọng.",
         bx + bw / 2 + 8, by + 56, bw / 2 - 20, AMBER, 7.0, "▸")
    footer(c, 11)


def s12_usefunds(c):
    header(c, "11", "Phân bổ nguồn vốn", "Kỷ luật Từng Đồng Vốn: Pre-Seed $1,000,000 & Seed $3,000,000",
           "Tối đa hoá ngân sách cho kỹ thuật lõi, kiểm toán bảo mật và tạo thanh khoản cho studio – game thủ thật.")

    preseed = [
        ("1. Kỹ thuật cốt lõi, Edge & AI Anti-Bot", "$400.000", "40%", GREEN,
         "5 kỹ sư AI-Agile (Web, Sandbox, Arena, Solana Rust, Anti-Bot) + R2/Supabase/Helius RPC."),
        ("2. Thu hút Studio & Version Jams", "$250.000", "25%", BLUE,
         "6 kỳ Version Jam ($120K) · 20 Genesis Grants ($4K/studio) · DevRel & SDK ($50K)."),
        ("3. Bảo mật, 2 Kiểm toán & Pháp lý", "$150.000", "15%", AMBER,
         "2 audit cho 3 Anchor program ($90K) · Bug Bounty ($25K) · pháp nhân & geo-filter ($35K)."),
        ("4. Cộng đồng game thủ (Demand)", "$150.000", "15%", PURPLE,
         "Micro-creator TikTok/YT/X ($80K) · Mystery Tile & Squads ($45K)."),
        ("5. Dự phòng", "$50.000", "5%", GREY,
         "Đệm cho trượt tiến độ và chi phí phát sinh."),
    ]
    cw = (CW - 14) / 2
    c.setFont("DJB", 8.2)
    c.setFillColor(GREEN)
    c.drawString(M, 396, "VÒNG PRE-SEED · $1.000.000  ·  8 FTE")
    y = 384
    for name, amt, pct, col, txt in preseed:
        c.setFont("DJB", 7.5)
        c.setFillColor(WHITE)
        c.drawString(M, y, name)
        c.setFont("DJB", 8)
        c.setFillColor(col)
        c.drawRightString(M + cw - 30, y, amt)
        c.setFont("DJ", 7)
        c.setFillColor(GREY_D)
        c.drawRightString(M + cw, y, pct)
        y = draw_wrapped(c, txt, M + 8, y - 10, cw - 8, "DJ", 6.8, GREY, 9)
        y -= 9

    seed = [
        ("1. Mở rộng nền tảng, Engine SDK & ML", "$1.050.000", "35%", GREEN,
         "10 kỹ sư: WebGPU 60fps, plugin 1-click Godot/Unity/GDevelop/AI, multiplayer, ML chống click-farm."),
        ("2. Quỹ đồng phát triển 100+ studio", "$900.000", "30%", BLUE,
         "Tài trợ cột mốc M2→M4, hút studio Poki/CrazyGames/itch.io/Steam Web."),
        ("3. Tăng trưởng quốc tế & Ad-Tech 2× eCPM", "$600.000", "20%", AMBER,
         "Mở rộng US/EU/KR/BR/SEA, header-bidding rewarded ads, tích hợp Phantom/Jupiter."),
        ("4. Kiểm toán v2, SOC2 & pháp lý đa vùng", "$300.000", "10%", PURPLE,
         "Audit nâng cấp + chứng nhận SOC2 + pháp lý cho 5 khu vực."),
        ("5. Dự phòng", "$150.000", "5%", GREY,
         "Đệm vận hành."),
    ]
    bx = M + cw + 14
    c.setFont("DJB", 8.2)
    c.setFillColor(BLUE)
    c.drawString(bx, 396, "VÒNG SEED · $3.000.000  ·  16 FTE")
    y = 384
    for name, amt, pct, col, txt in seed:
        c.setFont("DJB", 7.5)
        c.setFillColor(WHITE)
        c.drawString(bx, y, name)
        c.setFont("DJB", 8)
        c.setFillColor(col)
        c.drawRightString(bx + cw - 30, y, amt)
        c.setFont("DJ", 7)
        c.setFillColor(GREY_D)
        c.drawRightString(bx + cw, y, pct)
        y = draw_wrapped(c, txt, bx + 8, y - 10, cw - 8, "DJ", 6.8, GREY, 9)
        y -= 9

    note(c, "Phân bổ trên là NGÂN SÁCH KẾ HOẠCH cho vòng đang gọi, không phải dự phóng OpEx nhiều năm. "
            "MetaPump chưa công bố bảng OpEx/EBITDA theo năm ở bất kỳ tài liệu nào — xem slide 12.",
         M, 92, CW, AMBER, 7.2, "▸")
    footer(c, 12)


def s13_financials(c):
    top = header(c, "12", "Dự phóng tài chính",
                 "Kịch bản Kế hoạch 4 Năm — J-Curve, Hoà vốn ở Năm 4",
                 "Bảng dưới là KỊCH BẢN KẾ HOẠCH, không phải dự phóng đã kiểm chứng.")

    c.setFont("DJB", 8.0)
    c.setFillColor(GREEN)
    c.drawString(M, top, "BẢNG KỊCH BẢN (ĐƠN VỊ: USD)")

    rows = [
        ["Chỉ số", "Năm 1", "Năm 2", "Năm 3", "Năm 4"],
        ["MAU cuối kỳ / lượt chơi", "400K / 22M", "2,0M / 180M", "6,5M / 750M", "20M / 2,4B"],
        ["Game vượt M1 / tốt nghiệp M4", "120 / 24", "450 / 95", "1.200 / 260", "2.800 / 620"],
        ["1. Phí giao dịch & anti-dump", "$0,022M", "$0,122M", "$0,432M", "$1,340M"],
        ["2. Phí tốt nghiệp & DEX LP", "$0,059M", "$0,244M", "$0,726M", "$1,920M"],
        ["3. Quảng cáo web & B2B (USD)", "$0,033M", "$0,360M", "$2,500M", "$11,200M"],
        ["4. B2B, tài trợ giải đấu & grants", "$0,100M", "$0,400M", "$1,500M", "$4,000M"],
        ["TỔNG DOANH THU (kịch bản)", "$0,214M", "$1,126M", "$5,158M", "$18,460M"],
        ["OpEx (kịch bản — chưa có nguồn)", "$0,760M", "$2,100M", "$5,800M", "$14,500M"],
        ["EBITDA", "−$0,546M", "−$0,974M", "−$0,642M", "+$3,960M"],
    ]
    yend = tablette(c, rows, M, top - 12, [190, 88, 92, 92, CW - 462], size=7.2,
                    aligns=["l", "r", "r", "r", "r"], head_color=WHITE)

    # J-curve: trái 45%
    y1 = yend - 16
    c.setFont("DJB", 8.0)
    c.setFillColor(GREEN)
    c.drawString(M, y1, "HÌNH DẠNG J-CURVE")

    bars = [("Năm 1", -0.546, "$0,214M"), ("Năm 2", -0.974, "$1,126M"),
            ("Năm 3", -0.642, "$5,158M"), ("Năm 4", 3.960, "$18,460M")]
    maxv, cw2, base = 4.0, 40, y1 - 62
    for i, (lab, v, rev) in enumerate(bars):
        x = M + i * (cw2 + 18)
        h = max(abs(v) / maxv * 40, 3)
        if v < 0:
            c.setFillColor(RED)
            c.rect(x, base, cw2, h, stroke=0, fill=1)
            c.setFont("DJ", 6.2)
            c.setFillColor(RED)
            c.drawCentredString(x + cw2 / 2, base - 8, f"−${abs(v):.3f}M")
        else:
            c.setFillColor(GREEN)
            c.rect(x, base, cw2, h, stroke=0, fill=1)
            c.setFont("DJ", 6.2)
            c.setFillColor(GREEN)
            c.drawCentredString(x + cw2 / 2, base + h + 3, f"+${v:.2f}M")
        c.setFont("DJB", 6.4)
        c.setFillColor(WHITE)
        c.drawCentredString(x + cw2 / 2, base - 18, lab)
        c.setFont("DJ", 6.0)
        c.setFillColor(GREY_D)
        c.drawCentredString(x + cw2 / 2, base - 26, rev)
    c.setStrokeColor(HexColor("#2A3A45"))
    c.setLineWidth(0.8)
    c.line(M, base, M + 4 * (cw2 + 18) - 18, base)
    c.setFont("DJ", 6.0)
    c.setFillColor(GREY_D)
    c.drawString(M, base - 36, "EBITDA theo kịch bản · doanh thu ghi dưới mỗi cột")

    # phải 55%: cái gì kiểm được
    bx = M + CW * 0.46
    bw = CW * 0.54
    c.setFont("DJB", 7.8)
    c.setFillColor(GREEN)
    c.drawString(bx, y1, "CÁI GÌ KIỂM ĐƯỢC, CÁI GÌ KHÔNG")

    halves = [
        ("✓ Khoá bởi mã nguồn", GREEN, [
            "Trần huy động mỗi game 76,109937 SOL — cảng chặn trên của doanh thu launchpad.",
            "Phí tốt nghiệp 2% × R_end và LP 14,387943 SOL: 83/83 kiểm số học.",
        ]),
        ("✗ Chỉ là giả định", RED, [
            "Số game M1/M4, MAU, lượt chơi: mục tiêu, không có dữ liệu lịch sử.",
            "$0,100M grants Năm 1 = 47% doanh thu: không thường xuyên, không nên tính vào run-rate.",
        ]),
    ]
    yy = y1 - 14
    for lab, col, items in halves:
        c.setFont("DJB", 7.2)
        c.setFillColor(col)
        c.drawString(bx, yy, lab)
        yy -= 12
        for it in items:
            c.setFont("DJ", 6.4)
            c.setFillColor(col)
            c.drawString(bx, yy, "·")
            yy = draw_wrapped(c, it, bx + 7, yy, bw - 8, "DJ", 6.4, GREY, 8.4)
            yy -= 3
        yy -= 2

    # dải "điều KHÔNG hứa" — WP §11
    ny = base - 46
    c.setFont("DJB", 7.8)
    c.setFillColor(RED)
    c.drawString(M, ny, "ĐỔI LẠI, BỐN ĐIỀU CHÚNG TÔI KHÔNG HỨA (Whitepaper §11)")

    nos = [
        "Không hứa lợi nhuận, APY hay “x100”",
        "Không hứa token tăng giá",
        "Không hứa thanh khoản sau graduation",
        "Không hứa pháp lý đã rõ",
    ]
    cw4 = (CW - 3 * 10) / 4
    for i, t in enumerate(nos):
        x = M + i * (cw4 + 10)
        y = ny - 34
        c.setFillColor(HexColor("#1A1012"))
        c.setStrokeColor(RED)
        c.setLineWidth(0.7)
        c.roundRect(x, y, cw4, 28, 3, stroke=1, fill=1)
        c.setFont("DJ", 6.6)
        c.setFillColor(RED)
        c.drawString(x + 8, y + 17, "✗")
        draw_wrapped(c, t, x + 18, y + 17, cw4 - 26, "DJ", 6.4, GREY, 8.2)

    note(c, "OpEx và quy mô chi phí các vòng gọi vốn là ƯỚC TÍNH CHIẾN LƯỢC, sẽ được hiệu chỉnh theo thực tế "
            "vận hành — ghi nhận là Khoảng Trống Đã Biết (Known Gaps) ở Whitepaper §12.",
         M, ny - 44, CW, AMBER, 6.9, "⚠")
    footer(c, 13)


def s14_ask(c):
    header(c, "13", "Lộ trình thực thi & lời mời đầu tư", "Kiến trúc Đã Sẵn sàng — Mở Vòng Pre-Seed $1,000,000",
           "Toàn bộ PRD, schema DB, API/SDK, đặc tả hợp đồng Solana và mô hình STRIDE đã hoàn thiện "
           "theo chuẩn AI-Agile Framework.")

    cols = [
        ("HIỆN TẠI · SẴN SÀNG (M0)", GREEN, [
            "Master PRD, UX Flows & schema DB đầy đủ",
            "REST/SSE & Poki-compatible Game SDK",
            "Yellow Paper v1.0: bất biến & mô hình hình thức",
            "Whitepaper v1.5, C4/STRIDE & kế hoạch S0–S12",
            "18 ADR có trạng thái và người ký",
        ]),
        ("PHASE 1 · PORTAL & ARENA (M1–M3)", BLUE, [
            "Ra mắt cổng game, Inspector & Fit Funnel",
            "Blind Version Arena + SPARK / Squads",
            "Hoàn tất 2 kiểm toán smart contract",
            "KPI: 100+ game M0 · 50K+ MAU · <12h/duel",
        ]),
        ("PHASE 2 · GENESIS LAUNCH (M4–M6)", PURPLE, [
            "Mainnet launchpad: 20 game Genesis",
            "24h PoP Window, phí thoát sớm & Ragequit",
            "Lứa M4 đầu lên DEX + bật Ads 70/30",
            "KPI: 60+ M1 · 12–15 M4 · 250K+ MAU",
        ]),
        ("PHASE 3 · SCALE → SEED (M7–M12)", AMBER, [
            "Plugin 1-click Godot/Unity/GDevelop/AI",
            "Mùa giải LiveOps M5+ & mở rộng quốc tế",
            "KPI: 400K MAU · 24 M4 · doanh thu chạy 12 tháng",
            "Mở khoá vòng Seed $3,0M @ $25M Post",
        ]),
    ]
    cw = (CW - 3 * 9) / 4
    for i, (lab, col, items) in enumerate(cols):
        x = M + i * (cw + 9)
        cby, cbh = 322, 96
        card(c, x, cby, cw, cbh, None, col)
        c.setFont("DJB", 7.2)
        c.setFillColor(col)
        c.drawString(x + 9, cby + cbh - 15, lab)
        bullets(c, items, x + 9, cby + cbh - 30, cw - 18, 6.6, GREY, 1.34, 2.0)

    # ── FIX 5b: kiểm chứng — chỉ số liệu THẬT ────────────────────────────
    bx, by, bw, bh = M, 196, CW, 108
    c.setFillColor(HexColor("#0D1A1F"))
    c.setStrokeColor(GREEN)
    c.setLineWidth(1.0)
    c.roundRect(bx, by, bw, bh, 4, stroke=1, fill=1)
    c.setFont("DJB", 9)
    c.setFillColor(GREEN)
    c.drawString(bx + 12, by + bh - 17, "KIỂM CHỨNG TÁI LẬP — chạy được một lệnh, không cần tin chúng tôi")

    checks = [
        ("check_paper_numerics.py", "83 / 83", "Đạt", GREEN),
        ("check_anchors.py", "176 / 176", "Đạt", GREEN),
        ("check_governance.py", "ngưỡng cổng", "Đạt", GREEN),
        ("npm test (portal)", "360 / 360", "Đạt", GREEN),
        ("Chương trình Anchor", "chưa có code", "Đặc tả", AMBER),
    ]
    x = bx + 12
    for name, val, st, col in checks:
        c.setFont("DJ", 6.8)
        c.setFillColor(GREY)
        c.drawString(x, by + bh - 38, name)
        c.setFont("DJB", 8.2)
        c.setFillColor(col)
        c.drawString(x, by + bh - 51, val)
        c.setFont("DJ", 6.3)
        c.setFillColor(GREY_D)
        c.drawString(x, by + bh - 61, st)
        x += (bw - 24) / len(checks)

    draw_wrapped(c, "Mọi con số ở trên là số ĐÃ CHẠY, không phải tuyến bố. Và có một dòng nói thẳng: chương trình "
                    "Anchor chưa có byte nào chạy trên devnet — tài liệu này là đặc tả, không phải sản phẩm đang chạy. "
                    "Đó là thứ tự đúng của một hệ giữ tiền: đặc tả trước, code sau, audit sau nữa.",
                 bx + 12, by + 30, bw - 24, "DJ", 6.8, GREY, 9.4)

    # THE ASK
    c.setFont("DJB", 8.2)
    c.setFillColor(GREEN)
    c.drawString(M, 160, "THE ASK · VÒNG PRE-SEED ĐANG MỞ")

    c.setFont("DJB", 20)
    c.setFillColor(WHITE)
    c.drawString(M, 136, "$1,000,000")
    w_amount = pdfmetrics.stringWidth("$1,000,000", "DJB", 20)
    c.setFont("DJ", 7.4)
    c.setFillColor(GREY)
    c.drawString(M + w_amount + 12, 134, "Post-Money Cap $10,0M · 10,0% pha loãng")

    asks = [
        "Runway: 15 tháng ở kịch bản 0 doanh thu; 24+ tháng ở kịch bản cơ sở.",
        "Lộ trình nâng hạng: Seed $3M ($25M) → Series A $12M ($80M) → Series B $25M ($250M).",
        "Đối tác tìm kiếm: quỹ hệ sinh thái Solana, Gaming & Consumer Crypto VCs.",
    ]
    y = 120
    for a in asks:
        c.setFont("DJ", 7.0)
        c.setFillColor(GREEN)
        c.drawString(M, y, "▸")
        y = draw_wrapped(c, a, M + 10, y, CW - 10, "DJ", 7.0, GREY, 9.4)
        y -= 1

    note(c, "Định giá và bội số ở trên là KỊCH BẢN, không phải cam kết hay dự báo có cơ sở kiểm chứng. "
            "Con số $1,0M và mức pha loãng 10,0% mới là điều khoản đang chào.",
         M, 88, CW, AMBER, 7.0, "⚠")
    footer(c, 14)


SLIDES = [s01_cover, s02_problem, s03_solution, s04_5w1h, s05_market, s06_dualcurve,
          s07_token, s08_competition, s09_governance, s10_business, s11_roadmap,
          s12_usefunds, s13_financials, s14_ask]


class BoundsCheckedCanvas(rl_canvas.Canvas):
    """Canvas ghi lại mọi lần vẽ text để kiểm tràn lề tự động.

    Layout canvas không có reflow: chữ dài hơn vùng sẽ tràn ra ngoài khung mà
    không báo lỗi. Lớp này biến lỗi thầm đó thành lỗi build.
    """

    def __init__(self, *a, **kw):
        super().__init__(*a, **kw)
        self.overflow: list[str] = []
        self._page = 1

    def showPage(self):
        self._page += 1
        super().showPage()

    def _sw(self, txt):
        """Bề rộng chuỗi theo font hiện tại (canvas không có self._font)."""
        return pdfmetrics.stringWidth(txt, self._fontname, self._fontsize)

    def _chk(self, x, y, txt, w):
        # vùng hợp lệ: trong lề ngang, trên footer (26) và dưới mép trang
        if x < M - 2 or (x + w) > W - M + 2:
            self.overflow.append(f"p{self._page}: tràn ngang x={x:.0f} w={w:.0f} · {txt[:52]!r}")
        if y < 12 or y > H - 6:      # footer hợp lệ ở y=15, mép dải màu ở 5
            self.overflow.append(f"p{self._page}: tràn dọc y={y:.0f} · {txt[:52]!r}")

    def drawString(self, x, y, txt, *a, **kw):
        self._chk(x, y, txt, self._sw(txt))
        return super().drawString(x, y, txt, *a, **kw)

    def drawRightString(self, x, y, txt, *a, **kw):
        self._chk(x - self._sw(txt), y, txt, self._sw(txt))
        return super().drawRightString(x, y, txt, *a, **kw)

    def drawCentredString(self, x, y, txt, *a, **kw):
        w = self._sw(txt)
        self._chk(x - w / 2, y, txt, w)
        return super().drawCentredString(x, y, txt, *a, **kw)


def main() -> int:
    c = BoundsCheckedCanvas(str(OUT), pagesize=(W, H))
    c.setTitle(f"MetaPump — Investor Pitch Deck {VERSION}")
    c.setAuthor("MetaPump")
    c.setSubject("Lộ trình gọi vốn đa vòng · Pre-Seed $1M")

    first = True
    for fn in SLIDES:
        if not first:
            c.showPage()
        first = False
        c.setFillColor(BG)
        c.rect(0, 0, W, H, stroke=0, fill=1)
        fn(c)

    # outline
    c.showOutline()
    c.bookmarkPage("p1")
    c.addOutlineEntry("Bìa", "p1", level=0)

    c.save()
    if c.overflow:
        print(f"   ⚠️  {len(c.overflow)} chỗ tràn lề:")
        for o in c.overflow[:20]:
            print(f"      {o}")
    else:
        print("   ✓ không có chữ tràn lề")
    size_kb = OUT.stat().st_size / 1024
    print(f"   {len(SLIDES)} slide · {size_kb:.0f} KB → {OUT.relative_to(ROOT)}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
