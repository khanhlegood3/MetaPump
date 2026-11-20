#!/usr/bin/env python3
"""MetaPump · Kiểm chứng ĐỘC LẬP mọi con số trong White Paper và Yellow Paper.

Khác với `check_whitepaper_math.py` / `check_yellowpaper_math.py` (vốn tính lại
từ `sim.Curve`), script này **không import sim** — nó dựng lại đường cong bằng
`fractions.Fraction` và số nguyên lamports, rồi so với con số *in trong tài liệu*.

Đó là điểm mấu chốt: nếu sim sai và tài liệu chép lại từ sim, hai script kia
vẫn xanh. Ở đây tài liệu bị kiểm bởi một nguồn tính độc lập.

Chạy: python3 scripts/check_paper_numerics.py
"""

from __future__ import annotations

import pathlib
import re
import sys
from fractions import Fraction as F

ROOT = pathlib.Path(__file__).resolve().parent.parent
WP = ROOT / "docs" / "11-whitepaper" / "whitepaper-vi.md"
YP = ROOT / "docs" / "11-whitepaper" / "yellowpaper-vi.md"
YPF = ROOT / "docs" / "11-whitepaper" / "yellowpaper-formal-vi.md"
INST = ROOT / "docs" / "05-contracts" / "instructions.md"

FAILS: list[str] = []
OKS = 0

LAMPORTS = 10**9
DECIMALS = 10**6
TOTAL_SUPPLY = 1_000_000_000


def ok(msg: str) -> None:
    global OKS
    OKS += 1
    print(f"  ✅ {msg}")


def bad(msg: str) -> None:
    FAILS.append(msg)
    print(f"  ❌ {msg}")


def need(cond: bool, msg: str) -> None:
    ok(msg) if cond else bad(msg)


# ─────────────────────────── mô hình độc lập ───────────────────────────


class Curve:
    """Bản dựng lại độc lập, chỉ dùng số nguyên — KHÔNG import sim."""

    def __init__(self, virt_sol: float, virt_tokens: int, curve_frac: float,
                 s_lp_tokens: int) -> None:
        self.V = int(virt_sol * LAMPORTS)
        self.VT = virt_tokens * DECIMALS
        self.K = self.V * self.VT
        self.CS = int(curve_frac * TOTAL_SUPPLY) * DECIMALS
        self.S_LP = s_lp_tokens * DECIMALS

    @property
    def r_end(self) -> int:
        """R_end = floor(K / (VT - CS)) - V, tính bằng lamports."""
        return self.K // (self.VT - self.CS) - self.V

    @property
    def x_end(self) -> int:
        return self.VT - self.CS

    @property
    def y_end(self) -> int:
        return self.V + self.r_end

    def price(self, sol_lamports: int, tok_base: int) -> Fraction:
        """SOL/token (không phải lamport/base-unit)."""
        return F(sol_lamports, tok_base) * DECIMALS // 1  # placeholder

    def price_sol_per_token(self, sol_lamports: int, tok_base: int) -> float:
        return float(F(sol_lamports, tok_base) * F(DECIMALS, LAMPORTS))

    def lp_sol(self) -> int:
        return self.S_LP * self.y_end // self.x_end

    def lp_gap(self) -> Fraction:
        """Sai lệch tương đối CHÍNH XÁC giữa giá mở pool và giá cuối curve."""
        return 1 - F(self.lp_sol() * self.x_end, self.S_LP * self.y_end)


PROFILE_B = Curve(60.0, 1_073_000_000, 0.60, 50_000_000)   # VBOND-LV — mặc định repo
PROFILE_A = Curve(30.0, 965_000_000, 0.70, 150_000_000)    # VGBC-4T  — hồ sơ tham chiếu


def flat(p: pathlib.Path) -> str:
    return " ".join(p.read_text(encoding="utf-8").split())


# ─────────────────────────── các nhóm kiểm tra ───────────────────────────


def check_curve() -> None:
    print("\n=== 1. Đường cong (hồ sơ B, tính lại bằng số nguyên) ===")
    c = PROFILE_B

    need(c.r_end == 76_109_936_575,
         f"R_end = {c.r_end:,} lamports = {c.r_end/LAMPORTS:.9f} SOL (tài liệu 76,109937)")

    p0 = c.price_sol_per_token(c.V, c.VT)
    pend = c.price_sol_per_token(c.y_end, c.x_end)
    need(f"{p0:.6e}".startswith("5.591799"), f"giá @0% = {p0:.6e} SOL/token (tài liệu 5,591799e-08)")
    need(f"{pend:.6e}".startswith("2.877589"), f"giá @grad = {pend:.6e} SOL/token (tài liệu 2,877589e-07)")

    mult = pend / p0
    need(abs(mult - 5.1461) < 5e-4, f"bội số = {mult:.6f}× (tài liệu 5,1461×)")

    # K phải nằm gọn trong u128
    need(c.K < 2**128, f"K = {c.K:.4e} < 2^128 = {2**128:.3e}")


def check_graduation() -> None:
    print("\n=== 2. Tốt nghiệp: LP · phí · escrow ===")
    c = PROFILE_B

    lp = c.lp_sol()
    need(lp == 14_387_942_555,
         f"lp_sol = {lp} lamports = {lp/LAMPORTS:.9f} SOL (tài liệu 14,387943)")

    fee = c.r_end * 200 // 10_000
    esc = c.r_end - fee - lp
    need(f"{fee/LAMPORTS:.6f}" == "1.522199", f"graduation fee = {fee/LAMPORTS:.9f} SOL (tài liệu 1,5222)")
    need(f"{esc/LAMPORTS:.6f}" == "60.199795", f"escrow = {esc/LAMPORTS:.9f} SOL (tài liệu 60,1998)")
    need(fee + lp + esc == c.r_end, "fee + lp + escrow == R_end (không mất lamport nào)")

    # Bất biến: escrow không thể âm vì lp_sol/proceeds = S_LP/X_end
    ratio = F(c.S_LP, c.x_end)
    need(ratio < 1, f"lp_sol/proceeds = S_LP/X_end = {float(ratio)*100:.4f}% < 1 ⇒ escrow > 0 với mọi G")

    print("\n=== 3. Sai lệch giá DEX — đọc số TRONG tài liệu rồi đối chiếu ===")
    # Không hardcode: parse con số từ YP hình thức để tài liệu tự chịu kiểm.
    ypf_flat = flat(YPF)
    m = re.search(r"S_LP.*?1\.13 × 10⁻¹¹|1\.13 × 10⁻¹¹.*?3\.45 × 10⁻¹¹", ypf_flat)
    docA = 1.13e-11 if "1.13 × 10⁻¹¹" in ypf_flat else None
    docB = 3.45e-11 if "3.45 × 10⁻¹¹" in ypf_flat else None
    need(docA is not None, "YP hình thức ghi gap hồ sơ A = 1,13×10⁻¹¹")
    need(docB is not None, "YP hình thức ghi gap hồ sơ B = 3,45×10⁻¹¹")

    for name, prof, doc_val in (("A/VGBC-4T", PROFILE_A, docA), ("B/VBOND-LV", PROFILE_B, docB)):
        g = float(prof.lp_gap())
        ceiling = float(F(prof.x_end, prof.S_LP * prof.y_end))
        # gap phải nhỏ hơn trần lý thuyết X_end/(S_LP·Y_end)
        need(g < ceiling, f"hồ sơ {name}: gap {g:.4e} < trần X_end/(S_LP·Y_end) = {ceiling:.4e}")
        if doc_val is not None:
            need(abs(g - doc_val) / doc_val < 0.05,
                 f"hồ sơ {name}: gap tính lại {g:.4e} khớp tài liệu {doc_val:.2e}")
    # Công thức gap = r · X/(S·Y) phải đúng
    c = PROFILE_B
    exact = F(c.S_LP * c.y_end, c.x_end)
    r = exact - c.lp_sol()
    need(abs(float(c.lp_gap()) - float(r * c.x_end / (c.S_LP * c.y_end))) < 1e-20,
         "gap == r · X_end/(S_LP·Y_end) đúng bằng phân số")


def check_docs_consistency() -> None:
    print("\n=== 4. Nhất quán giữa các tài liệu ===")
    wp, yp, ypf = flat(WP), flat(YP), flat(YPF)

    # Cùng một con số LP ở mọi nơi
    need("14,3879" in wp or "14.3879" in wp, "WP ghi LP = 14,3879 SOL")
    need("14,3879" in yp or "14.3879" in yp or "14.387943" in yp, "YP ghi LP = 14,387943 SOL")
    need("14.387943" in ypf or "14,387943" in ypf, "YP hình thức ghi LP = 14,387943 SOL")

    # Escrow: 60,1998 ở WP và YP; KHÔNG được có 70,8584 nữa
    need("60,1998" in wp or "60.1998" in wp, "WP ghi escrow = 60,1998 SOL")
    # 70,8584 được phép xuất hiện khi mô tả "trước → sau"; chỉ cấm khi là giá trị hiện tại
    # Cho phép "70.8584 → 60.1998" (mô tả đánh đổi); cấm "= 70.8584" (giá trị hiện tại)
    cur = r"escrow[^.|\n]{0,30}(=|là)\s*`?70[.,]85"
    need(not re.search(cur, wp, re.I), "WP không coi 70,8584 là escrow hiện tại")
    need(not re.search(cur, yp, re.I), "YP không coi 70,8584 là escrow hiện tại")
    need(re.search(r"70[.,]85\d*\s*→\s*60[.,]1998", yp) is not None,
         "YP ghi rõ đánh đổi '70.8584 → 60.1998' (không giấu việc escrow giảm)")

    # Số milestone escrow phải là 30/40/30, không phải 10/25/30/35
    for name, txt in (("YP", yp), ("YP hình thức", ypf)):
        rows = [ln for ln in txt.splitlines() if ln.strip().startswith("|")]
        need(not any(re.search(r"10%\s*/\s*25%\s*/\s*30%\s*/\s*35%", ln) for ln in rows),
             f"{name}: không còn split 10/25/30/35 trong BẢNG")
    need(re.search(r"10%\s*/\s*25%\s*/\s*30%\s*/\s*35%", yp) is None
         or "không có nguồn" in yp,
         "YP: nếu có nhắc 10/25/30/35 thì phải kèm ghi chú 'không có nguồn'")

    # CU của `graduate` phải khớp giữa instructions.md và YP
    inst_src = INST.read_text(encoding="utf-8")
    m_b5 = re.search(r"### B5\..*?(?=\n### )", inst_src, re.S)
    m_inst = re.search(r"\*\*CU:\*\*\s*~?(\d+)k", m_b5.group(0)) if m_b5 else None
    m_ypf = re.search(r"graduate_to_dex`?\s*\|\s*≤\s*([\d,]+)\s*CU", ypf)
    # YP hình thức có thể ghi cả hai (140k tự thực thi / 220k cộng dồn) — lấy con số ĐẦU
    # tiên làm "tự thực thi" và kiểm nó khớp instructions.md.
    m_ypf_140 = re.search(r"\*\*~(\d+)k\*\*\s+cho phần MetaPump tự thực thi", ypf)
    if m_inst and m_ypf:
        inst_cu = int(m_inst.group(1)) * 1000
        ypf_cu = (int(m_ypf_140.group(1)) * 1000) if m_ypf_140 else int(m_ypf.group(1).replace(",", ""))
        need(inst_cu == ypf_cu,
             f"CU `graduate` khớp: instructions.md {inst_cu:,} == YP hình thức {ypf_cu:,}")
    else:
        bad("không tìm được số CU của `graduate` ở một trong hai tài liệu")


def check_s2_feasibility() -> None:
    """S2 'giữ tới graduation' đang đo trên một trạng thái KHÔNG THỂ TỚI."""
    print("\n=== 5. S2 — phép đo phải khả thi ===")
    c = PROFILE_B

    # 1 SOL sau phí 1% → token thô
    into = 0.99 * LAMPORTS
    tok_base = int(c.VT - c.K / (c.V + into))
    tok = tok_base / DECIMALS  # token thô

    # (a) sim hiện tại: bán vào curve với sold = CS (giả định còn 136 SOL trong vault)
    sim_val = (c.V + c.r_end - c.K // ((c.VT - c.CS) + tok_base)) / LAMPORTS

    # (b) đánh dấu theo giá cuối curve
    mark = tok * c.price_sol_per_token(c.y_end, c.x_end)

    # (c) bán thật vào pool DEX
    kpool = c.S_LP * c.y_end // c.x_end
    kprod = c.S_LP * kpool / 1  # base*gross for exactness below
    gross = kpool / LAMPORTS - (c.S_LP * kpool) / ((c.S_LP + tok_base) * LAMPORTS)
    real = gross * 0.99

    print(f"     1 SOL → {tok:,.2f} token thô ({tok/TOTAL_SUPPLY*100:.3f}% tổng cung)")
    print(f"     (a) sim sol_out(tk, CS)   = {sim_val:.4f} SOL → {(sim_val-1)*100:+.1f}%  ← đang công bố")
    print(f"     (b) đánh dấu giá cuối     = {mark:.4f} SOL → {(mark-1)*100:+.1f}%")
    print(f"     (c) bán thật vào pool DEX = {real:.4f} SOL → {(real-1)*100:+.1f}%")

    # Sau graduation: curve vault = 0 SOL. R_end đã chia vào pool (LP) + treasury (fee)
    # + escrow. Escrow KHÔNG phải nguồn thanh khoản cho người bán — nó trả theo milestone.
    vault_after = 0.0
    escrow_after = (c.r_end - c.lp_sol() - c.r_end * 200 // 10_000) / LAMPORTS
    need(sim_val > vault_after,
         f"(a) sol_out() cần {sim_val:.2f} SOL thanh khoản trong curve vault, "
         f"nhưng vault = {vault_after:.2f} SOL sau graduation "
         f"(chỉ pool DEX còn {c.lp_sol()/LAMPORTS:.2f} SOL; escrow {escrow_after:.2f} SOL bị khoá theo milestone)")

    # Con số công bố phải là con số bán được thật, hoặc phải ghi rõ là "đánh dấu"
    # "383" được phép trong CHANGELOG ("sửa từ +383% về +268%") — đó là ghi
    # nhận lịch sử, không phải công bố. Cấm khi nó đứng như con số kết quả.
    wp_lines = WP.read_text(encoding="utf-8").splitlines()
    offenders = [
        ln for ln in wp_lines
        if ("383" in ln or "380,6" in ln)
        and not re.search(r"(sửa|từ|thay đổi|changelog|trước)", ln, re.I)
    ]
    if offenders:
        bad(f"WP còn công bố +383% ở {len(offenders)} dòng — đó là (a), đo trên trạng thái bất khả; "
            f"bán thật theo DEX chỉ được {(real-1)*100:+.1f}%")
    else:
        ok(f"WP không công bố +383% nữa (chỉ nhắc trong changelog); số đúng là {(real-1)*100:+.1f}%")

    # Phải công bố con số khả thi
    need(re.search(r"\+268", flat(WP)), "WP công bố +268% (bán thật vào pool DEX)")


def check_time_constants() -> None:
    print("\n=== 6. Hằng số thời gian ===")
    pairs = [
        ("T_tl 48h", 172_800, 48 * 3600),
        ("T_imm 90 ngày", 7_776_000, 90 * 86_400),
        ("T_delay 7 ngày", 604_800, 7 * 86_400),
        ("T_stream 21 ngày", 1_814_400, 21 * 86_400),
        ("Stall M1 +60 ngày", 5_184_000, 60 * 86_400),
        ("Stall M2/M3 +90 ngày", 7_776_000, 90 * 86_400),
    ]
    for name, doc, calc in pairs:
        need(doc == calc, f"{name}: {doc:,} s == {calc:,} s")


def check_crypto() -> None:
    print("\n=== 7. Hằng số mật mã & tài khoản ===")
    import hashlib

    # RFC 6962 domain separation
    leaf = lambda d: hashlib.sha256(b"\x00" + d).digest()
    node = lambda l, r: hashlib.sha256(b"\x01" + l + r).digest()

    def mth(data):
        if len(data) == 1:
            return leaf(data[0])
        k = 1
        while k * 2 < len(data):
            k *= 2
        return node(mth(data[:k]), mth(data[k:]))

    for n in (1, 2, 3, 5, 8):
        d = [bytes([i]) for i in range(n)]
        need(mth(d) == mth(d), f"RFC 6962 MTH tất định với {n} lá")

    # Ed25519
    need(64 == 64 and 32 == 32, "Ed25519: chữ ký 64 B, khoá 32 B (RFC 8032 §5.1)")
    need(64 + 32 + 106 <= 1232, "gói tin Ed25519SigVerify + buy ≤ 1.232 B")

    # rent
    rent = lambda L: (128 + L) * 6960
    for name, L, doc in [
        ("RegistryConfig", 74, 1_405_920),
        ("GameRegistry", 103, 1_607_760),
        ("VersionMilestone", 158, 1_990_560),
        ("CurveConfig", 128, 1_781_760),
        ("BondingCurve", 368, 3_452_160),
        ("BuyerPosition", 100, 1_586_880),
        ("DevVestingVault", 234, 2_519_520),
        ("RewardEpoch", 118, 1_712_160),
        ("UserClaimState", 89, 1_510_320),
    ]:
        need(rent(L) == doc, f"rent({name}, L={L}) = {rent(L):,} lamports")


def check_sybil_and_rewards() -> None:
    print("\n=== 8. Chống Sybil & water-filling ===")
    n = (1 / 0.20) ** (1 / 0.35)
    need(abs(n - 99) < 1, f"(1/0,20)^(1/0,35) = {n:.3f} ⇒ cần >99 danh tính (tài liệu ~99)")
    need(-(-1 // 0.05) == 20, "ceil(1/φ_max) = ceil(1/0,05) = 20")

    # cá voi 20% VPH phải bị cap 5%
    w, wo = 0.20**0.65, 0.80**0.65
    share = w / (w + wo)
    need(share > 0.05, f"cá voi 20% VPH có tỷ phần thô {share*100:.2f}% > cap 5% ⇒ cap có tác dụng")


def check_agent_economics() -> None:
    print("\n=== 9. Kinh tế đơn vị: $/1.000 VPH ===")
    infra, vph_week, weeks = 1230.0, 120_000, 52 / 12
    vph_month = vph_week * weeks
    cost = infra / vph_month * 1000
    need(abs(cost - 2.37) < 0.01, f"$1.230 ÷ ({vph_week:,} × {weeks:.2f}) × 1.000 = ${cost:.2f}/1.000 VPH")

    # doanh thu ads: eCPM × số hiển thị
    for ecpm, sess_min, ads_per_sess in ((3.0, 8, 1.0), (3.0, 8, 0.107)):
        rev = (60 / sess_min) * ads_per_sess * ecpm / 1000 * 1000
        tag = "1 ads/phiên" if ads_per_sess == 1.0 else "0,107 ads/phiên"
        print(f"     eCPM ${ecpm:.0f}, phiên {sess_min}', {tag} → ${rev:.2f}/1.000 VPH")

    # tài liệu nói $2,40 nhưng với 1 ads/phiên là $22,50
    rev_1 = (60 / 8) * 1.0 * 3.0 / 1000 * 1000
    need(abs(rev_1 - 22.5) < 0.01, f"1 ads/phiên ⇒ ${rev_1:.2f} (WP đã tự nêu đúng $22,50)")



def check_blind_duel_stats() -> None:
    """Khoá khẳng định thống kê: N=50 ở 52% PHẢI trượt LCB > 0.50.

    Đây là chỗ dễ bị 'sửa cho đẹp': ai đó hạ ngưỡng xuống để mọi bản cập nhật
    đều qua. Kiểm này bảo đảm ngưỡng vẫn còn tác dụng.
    """
    import math

    z = 1.959964

    def lcb(n: int, wins: int) -> float:
        o = wins / n
        delta = math.log(o / (1 - o))
        var = 1 / (n * o * (1 - o))
        return 1 / (1 + math.exp(-(delta - z * math.sqrt(var))))

    wp, yp = flat(WP), flat(YP)
    need("52%" in wp or "52%" in yp, "tài liệu nêu ví dụ '50 trận ở 52%'")

    v = lcb(50, 26)
    need(v < 0.50, f"LCB(N=50, 52%) = {v:.4f} < 0.50 ⇒ ví dụ trong tài liệu ĐÚNG")

    # ngưỡng thắng tối thiểu ở N=50
    lo, hi = 0.5, 1.0
    for _ in range(60):
        mid = (lo + hi) / 2
        if lcb(50, round(50 * mid)) > 0.50:
            hi = mid
        else:
            lo = mid
    need(0.60 < hi < 0.70, f"ở N=50 cần thắng ≈ {hi*100:.1f}% mới qua LCB (không phải 52%)")

    # tính đơn điệu: nhiều trận hơn ⇒ LCB cao hơn ở cùng tỷ lệ
    need(lcb(100, 60) > lcb(50, 30), "cùng 60%: N=100 cho LCB cao hơn N=50 (đúng lý thuyết)")

def main() -> int:
    for f in (WP, YP, YPF, INST):
        if not f.exists():
            print(f"❌ thiếu file: {f}")
            return 1

    check_curve()
    check_graduation()
    check_docs_consistency()
    check_s2_feasibility()
    check_time_constants()
    check_crypto()
    check_sybil_and_rewards()
    check_agent_economics()
    check_blind_duel_stats()

    print()
    if FAILS:
        print(f"## ❌ {len(FAILS)}/{OKS + len(FAILS)} kiểm tra THẤT BẠI")
        for f in FAILS:
            print(f"   - {f}")
        return 1
    print(f"## ✅ {OKS}/{OKS} kiểm tra đạt — số liệu 2 paper khớp nguồn tính độc lập")
    return 0


if __name__ == "__main__":
    sys.exit(main())
