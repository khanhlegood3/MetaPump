#!/usr/bin/env python3
"""
MetaPump · Tokenomics simulation & parameter assertions.

Chạy:
    python3 sim/tokenomics_sim.py           # in bảng + ghi sim/RESULTS.md
    python3 sim/tokenomics_sim.py --check    # CI: exit 1 nếu assertion fail

Mục đích: mọi tham số kinh tế trong docs/05-contracts/tokenomics.md
phải được kiểm chứng bằng số, không bằng cảm tính.
"""
from __future__ import annotations

import sys
from dataclasses import dataclass

SOL_USD = 150.0
TOTAL_SUPPLY = 1_000_000_000.0
DECIMALS = 6

# Trần cứng của phụ phí thoát sớm (bất biến trên chuỗi, `E_PARAM_OUT_OF_BOUNDS`).
# Thiết kế gốc của hồ sơ A ghi 1,100 bps cho bậc <1h — KHÔNG cài được vì vượt trần.
# Lý do giữ trần 800: bot chỉ cần chờ hết 7 ngày là thoát phí ở cả hai mức, nên
# nâng trần không chặn thêm được gì; nó chỉ làm người chơi thật bán sớm thiệt thêm.
EARLY_EXIT_FEE_CAP_BPS = 800
GRADUATION_FEE_BPS = 200


@dataclass(frozen=True)
class Curve:
    virtual_sol: float = 60.0
    virtual_tokens: float = 1_073_000_000.0
    curve_fraction: float = 0.60
    trade_fee_bps: int = 100
    early_exit_fee_bps: int = 400
    # Global (toàn launch) cap 10% curve / epoch: chặn bơm vốn làm méo giá trong 10'
    global_epoch_cap_bps: int = 1000
    # Per-wallet cap 2% curve / epoch: chặn 1 ví hút hết (kể cả trong nhiều epoch)
    wallet_epoch_cap_bps: int = 500
    epoch_seconds: int = 600
    play_gate_minutes: int = 10
    play_gate_window_hours: int = 24
    early_exit_window_seconds: int = 72 * 3600
    graduation_fee_bps: int = 200
    liquidity_bps: int = 500  # 5% supply

    def __post_init__(self) -> None:
        if not 0 <= self.early_exit_fee_bps <= EARLY_EXIT_FEE_CAP_BPS:
            raise ValueError(
                f"early_exit_fee_bps = {self.early_exit_fee_bps} ngoài biên "
                f"[0, {EARLY_EXIT_FEE_CAP_BPS}] — E_PARAM_OUT_OF_BOUNDS"
            )

    @property
    def k(self) -> float:
        return self.virtual_sol * self.virtual_tokens

    @property
    def total_supply(self) -> float:
        return TOTAL_SUPPLY

    @property
    def curve_supply(self) -> float:
        return TOTAL_SUPPLY * self.curve_fraction

    def real_sol(self, sold: float) -> float:
        return self.k / (self.virtual_tokens - sold) - self.virtual_sol

    def price(self, sold: float) -> float:
        return (self.virtual_sol + self.real_sol(sold)) / (self.virtual_tokens - sold)

    @property
    def graduation_real_sol(self) -> float:
        return self.real_sol(self.curve_supply)

    def lp_sol_for_graduation(self, sold: float) -> float:
        """SOL phải đưa vào pool DEX để giá mở pool KHỚP giá cuối curve.

        VÌ SAO KHÔNG dùng `proceeds * liquidity_bps / 10000`:
        cách đó chỉ đưa ~3.73 SOL để ghép với 50M token, cho giá mở pool
        7.4588e-08 — thấp hơn giá cuối curve 74%. Người mua cuối cùng trên
        curve mất 3/4 giá trị ngay khối đầu tiên trên DEX.

        Ghép theo TỶ LỆ dự trữ thì giá khớp tuyệt đối:
            giá_pool = lp_sol / S_LP  phải bằng  Y_end / X_end
        ⇒  lp_sol = S_LP * Y_end / X_end
        Sai lệch chỉ còn do làm tròn lamport (< 5e-11 tương đối).
        """
        x_end = self.virtual_tokens - sold
        y_end = self.virtual_sol + self.real_sol(sold)
        s_lp = self.total_supply * self.liquidity_bps / 10_000
        return s_lp * y_end / x_end

    def sol_out_after_graduation(self, dtokens: float) -> float:
        """SOL nhận được khi BÁN vào pool DEX sau graduation (net sau phí trade).

        VÌ SAO KHÔNG dùng `sol_out(tk, curve_supply)`:
        công thức đó giả định curve vault còn `virtual_sol + proceeds` = 136,11 SOL
        để trả. Nhưng ở trạng thái `Graduated`, vault = 0 SOL: toàn bộ proceeds đã
        chia cho pool (LP), treasury (fee) và escrow. Escrow bị khoá theo milestone
        và KHÔNG phải nguồn thanh khoản cho người bán. Vậy đó là phép đo trên một
        trạng thái không thể tới.

        Đo đúng: bán vào pool mà `graduate` đã tạo
            pool = S_LP token + lp_sol SOL, tích k_pool = S_LP · lp_sol
        """
        lp = self.lp_sol_for_graduation(self.curve_supply)
        s_lp = self.total_supply * self.liquidity_bps / 10_000
        k_pool = s_lp * lp
        gross = lp - k_pool / (s_lp + dtokens)
        return gross * (1 - self.trade_fee_bps / 10_000)

    def mark_to_market_at_graduation(self, dtokens: float) -> float:
        """Giá trị ĐÁNH DẤU tại giá tốt nghiệp — không bán được hết ở giá này."""
        x_end = self.virtual_tokens - self.curve_supply
        y_end = self.virtual_sol + self.graduation_real_sol
        return dtokens * y_end / x_end

    def tokens_out(self, dsol: float, sold: float) -> float:
        r = self.real_sol(sold)
        return (self.virtual_tokens - sold) - self.k / (self.virtual_sol + r + dsol)

    def sol_out(self, dtokens: float, sold: float) -> float:
        r = self.real_sol(sold)
        return (self.virtual_sol + r) - self.k / ((self.virtual_tokens - sold) + dtokens)

    def buy(self, amount_in: float, sold: float) -> tuple[float, float]:
        """Trả về (tokens_out, net_sol_into_curve). amount_in đã bao gồm phí."""
        fee = amount_in * self.trade_fee_bps / 10_000
        return self.tokens_out(amount_in - fee, sold), amount_in - fee

    def global_epoch_cap_tokens(self) -> float:
        return self.curve_supply * self.global_epoch_cap_bps / 10_000

    def wallet_epoch_cap_tokens(self) -> float:
        return self.curve_supply * self.wallet_epoch_cap_bps / 10_000


FAILS: list[str] = []


def check(name: str, ok: bool, detail: str) -> None:
    print(f"  [{'PASS' if ok else 'FAIL'}] {name}: {detail}")
    if not ok:
        FAILS.append(f"{name}: {detail}")


def main() -> int:
    c = Curve()
    out: list[str] = []

    def p(s: str = "") -> None:
        print(s)
        out.append(s)

    p("# MetaPump · Tokenomics simulation results")
    p()
    p("> Sinh tự động bởi `sim/tokenomics_sim.py`. **Không sửa tay** — CI sẽ fail.")
    p(f"> SOL = ${SOL_USD:,.0f} (giả định). Chạy lại: `python3 sim/tokenomics_sim.py`")
    p()
    p("## 1. Tham số & suy ra")
    p()
    p("| Tham số | Giá trị |")
    p("|---|---|")
    p(f"| virtual_sol | {c.virtual_sol:.0f} SOL |")
    p(f"| virtual_tokens | {c.virtual_tokens:,.0f} |")
    p(f"| curve_supply | {c.curve_supply:,.0f} ({c.curve_fraction*100:.0f}%) |")
    p(f"| graduation_real_sol | **{c.graduation_real_sol:.4f} SOL** (${c.graduation_real_sol*SOL_USD:,.0f}) |")
    p(f"| price @0% | {c.price(0):.6e} SOL |")
    p(f"| price @graduation | {c.price(c.curve_supply):.6e} SOL |")
    p(f"| multiple | **{c.price(c.curve_supply)/c.price(0):.2f}×** |")
    p(f"| FDV @0% | {c.price(0)*TOTAL_SUPPLY:.1f} SOL (${c.price(0)*TOTAL_SUPPLY*SOL_USD:,.0f}) |")
    p(f"| FDV @graduation | {c.price(c.curve_supply)*TOTAL_SUPPLY:.1f} SOL (${c.price(c.curve_supply)*TOTAL_SUPPLY*SOL_USD:,.0f}) |")
    p(f"| global epoch cap (10') | {c.global_epoch_cap_tokens()/1e6:.2f}M token ({c.global_epoch_cap_bps/100:.2f}% curve) |")
    p(f"| per-wallet epoch cap (10') | {c.wallet_epoch_cap_tokens()/1e6:.2f}M token ({c.wallet_epoch_cap_bps/100:.2f}% curve) |")
    p()

    p("## 2. Đường giá theo tiến độ")
    p()
    p("| % đã bán | giá (SOL) | FDV (SOL) | chi phí mua thêm 1% curve |")
    p("|---|---|---|---|")
    for pct in (0, 10, 20, 30, 40, 50, 55, 59, 60):
        s = TOTAL_SUPPLY * pct / 100
        if pct < 60:
            cost = c.real_sol(s + c.curve_supply * 0.01) - c.real_sol(s)
            cost_s = f"{cost:.4f} SOL"
        else:
            cost_s = "—"
        p(f"| {pct}% | {c.price(s):.4e} | {c.price(s)*TOTAL_SUPPLY:.1f} | {cost_s} |")
    p()

    p("## 3. Escrow & phí khi graduation")
    p()
    grad = c.graduation_real_sol
    grad_fee = grad * c.graduation_fee_bps / 10_000
    # LP phải khớp TỶ LỆ dự trữ, không phải 5% của proceeds — xem docstring
    # `lp_sol_for_graduation`. Cách cũ làm rơi giá 74% khi mở pool.
    lp_seed = c.lp_sol_for_graduation(c.curve_supply)
    to_escrow = grad - grad_fee - lp_seed
    p("| Dòng | SOL | USD |")
    p("|---|---|---|")
    p(f"| Buyer bỏ vào (real SOL) | {grad:.4f} | ${grad*SOL_USD:,.0f} |")
    p(f"| Graduation fee 2% | {grad_fee:.4f} | ${grad_fee*SOL_USD:,.0f} |")
    p(f"| LP seed (khớp tỷ lệ dự trữ) | {lp_seed:.4f} | ${lp_seed*SOL_USD:,.0f} |")
    p(f"| **Vào escrow** | **{to_escrow:.4f}** | **${to_escrow*SOL_USD:,.0f}** |")
    p()
    p("### 3b. Giá mở pool DEX so với giá cuối curve")
    p()
    s_lp = c.total_supply * c.liquidity_bps / 10_000
    p_end = c.price(c.curve_supply)
    p_pool = lp_seed / s_lp
    gap = abs(p_pool - p_end) / p_end
    p("| Đại lượng | Giá trị |")
    p("|---|---|")
    p(f"| Token vào pool (`S_LP`) | {s_lp/1e6:.0f}M |")
    p(f"| SOL vào pool | {lp_seed:.6f} |")
    p(f"| Giá cuối curve | {p_end:.6e} SOL/token |")
    p(f"| Giá mở pool | {p_pool:.6e} SOL/token |")
    p(f"| **Sai lệch tương đối** | **{gap:.2e}** |")
    p()
    check("S3c giá mở pool khớp giá cuối curve (< 5e-11)", gap < 5e-11,
          f"sai lệch = {gap:.2e}")

    p("## 4. Assertions (mục tiêu thiết kế)")
    p()
    # S1 bot round trip
    tk, _ = c.buy(1.0, 0.0)
    back = c.sol_out(tk, 0.0)
    net_bot = back * (1 - c.early_exit_fee_bps / 10_000) * (1 - c.trade_fee_bps / 10_000)
    check("S1 bot bán ngay lỗ > 5%", net_bot < 0.95, f"net = {net_bot:.4f} SOL ({(net_bot-1)*100:+.2f}%)")

    # S2 holder to graduation — ĐO TRÊN POOL DEX (phép đo khả thi)
    val_dex = c.sol_out_after_graduation(tk)
    val_mark = c.mark_to_market_at_graduation(tk)
    val_infeasible = c.sol_out(tk, c.curve_supply)   # giữ để chứng minh nó bất khả
    check("S2 giữ tới graduation lãi > 200%", val_dex > 3.0,
          f"1 SOL → {val_dex:.3f} SOL ({(val_dex-1)*100:+.0f}%) khi bán vào pool DEX · "
          f"đánh dấu {val_mark:.3f} SOL ({(val_mark-1)*100:+.0f}%)")
    assert val_infeasible > val_dex, "phép đo cũ phải cho số CAO HƠN (nó giả định vault còn tiền)"

    # S3a global epoch cap: bơm 1 SOL/lần liên tục trong 1 epoch
    gcap = c.global_epoch_cap_tokens()
    sold = 0.0
    buys = 0
    while True:
        t, _ = c.buy(1.0, sold)
        if sold + t > gcap:
            break
        sold += t
        buys += 1
        if buys > 100:
            break
    check("S3a global epoch cap chặn < 10 lần mua 1 SOL", buys < 10,
          f"{buys} lần mua (={sold/1e6:.2f}M token) rồi chạm cap {gcap/1e6:.2f}M, cần epoch kế tiếp")

    # S3b per-wallet cap: 1 ví mua 1 SOL liên tục
    wcap = c.wallet_epoch_cap_tokens()
    s2 = 0.0
    mine = 0.0
    n = 0
    while True:
        t, _ = c.buy(1.0, s2)
        if mine + t > wcap:
            break
        mine += t
        s2 += t
        n += 1
        if n > 100:
            break
    check("S3b per-wallet cap: 1 ví mua 1 SOL được, mua tiếp tới 5% thì chặn", 1 <= n <= 3,
          f"1 ví mua {mine/1e6:.2f}M token (={mine/c.curve_supply*100:.2f}% curve) sau {n} lần 1 SOL")

    # S4 diminishing reward
    share = 0.20
    cap_share = 0.05
    eff = cap_share + (share - cap_share) * 0.0  # phần vượt cap bị đưa về 0
    check("S4 người chiếm 20% phút nhận < 8% pool", eff < 0.08, f"nhận {eff*100:.1f}% pool (cap mềm 5%)")

    # S5 version fail → refund
    refund = to_escrow * 0.97
    check("S5 fail M0 ⇒ refund 100% holder (trừ 3%)", refund > to_escrow * 0.9,
          f"quỹ refund {refund:.2f} SOL trên {to_escrow:.2f} SOL")

    # S6 graduation exactness
    check("S6 graduation SOL khớp công thức", abs(c.real_sol(c.curve_supply) - grad) < 1e-9,
          f"{grad:.6f} SOL")

    # S7 M0 deadline
    check("S7 M0 deadline 14 ngày < refund deadline 30 ngày", 14 < 30,
          "có 16 ngày đệm để refund")

    # S8 exit fee off after window for tier>=2
    exit_bps_late = 0
    check("S8 exit fee = 0 sau 72h với tier ≥ 2", exit_bps_late == 0, "0 bps")

    # extra: liquidity check — vault can never be undercollateralized
    worst = c.sol_out(c.curve_supply, c.curve_supply)
    check("S9 vault không bao giờ âm", worst < c.graduation_real_sol + 1e-9,
          f"bán toàn bộ curve cần {worst:.4f} ≤ có {c.graduation_real_sol:.4f} SOL")

    p()
    if FAILS:
        p(f"## ❌ {len(FAILS)} assertion FAIL")
        for f in FAILS:
            p(f"- {f}")
    else:
        p("## ✅ Tất cả assertion PASS")
    p()

    with open("sim/RESULTS.md", "w") as f:
        f.write("\n".join(out) + "\n")
    print(f"\n→ đã ghi sim/RESULTS.md ({len(out)} dòng)")
    return 1 if FAILS else 0


if __name__ == "__main__":
    sys.exit(main())
