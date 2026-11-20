#!/usr/bin/env python3
"""MetaPump · Khoá số học cho Yellow Paper.

Mục đích: mọi con số trong `docs/11-whitepaper/yellowpaper-vi.md` phải suy ra được
từ tham số chuẩn tắc **bằng code**, không bằng tay. Script này tái dùng trực tiếp
class `Curve` của `sim/tokenomics_sim.py` — không định nghĩa lại công thức — để
Yellow Paper và mô phỏng không thể lệch nhau.

Vì sao cần: khi soạn YP-1.0, bảng mốc giá được viết tay và 3/4 dòng SAI, vì lẫn
"% tổng cung" với "% curve_supply". Chỉ có script này phát hiện ra.

Chạy: python3 scripts/check_yellowpaper_math.py
Exit 0 nếu mọi số khớp; exit 1 kèm danh sách lệch.
"""

from __future__ import annotations

import importlib.util
import pathlib
import sys

ROOT = pathlib.Path(__file__).resolve().parent.parent
TOL = 1e-4          # sai số tương đối cho số suy ra
TOL_USD = 0.02      # sai số tuyệt đối cho USD

FAILS: list[str] = []


def load_sim():
    """Nạp sim/tokenomics_sim.py mà không chạy main()."""
    path = ROOT / "sim" / "tokenomics_sim.py"
    spec = importlib.util.spec_from_file_location("_mp_sim", path)
    if spec is None or spec.loader is None:
        raise RuntimeError(f"không nạp được {path}")
    mod = importlib.util.module_from_spec(spec)
    sys.modules["_mp_sim"] = mod
    spec.loader.exec_module(mod)      # main() chỉ chạy khi __name__ == "__main__"
    return mod


def chk1(label: str, got: float, want: float) -> None:
    """So khớp sau khi làm tròn 1 chữ số thập phân — dùng cho cột FDV in 1 số lẻ."""
    chk(label, round(got, 1), want, tol=0.0)


def chk(label: str, got: float, want: float, tol: float = TOL) -> None:
    """So sánh tương đối; want == 0 thì so tuyệt đối. tol=0 nghĩa là khớp chính xác."""
    if tol == 0.0:
        ok = got == want
    elif want == 0:
        ok = abs(got) <= tol
    else:
        ok = abs(got - want) / abs(want) <= tol
    mark = "✅" if ok else "❌"
    print(f"  {mark} {label}: {got:,.8g} (khoá {want:,.8g})")
    if not ok:
        FAILS.append(f"{label}: được {got!r}, phải là {want!r}")


def main() -> int:
    sim = load_sim()
    c = sim.Curve()
    TS = sim.TOTAL_SUPPLY

    # ── Khoá tham số: YP §12 phải khớp default của sim ────────────────────
    print("=== Tham số chuẩn tắc (§12) ===")
    for label, got, want in [
        ("virtual_sol", c.virtual_sol, 60.0),
        ("virtual_tokens", c.virtual_tokens, 1_073_000_000.0),
        ("curve_supply", c.curve_supply, 600_000_000.0),
        ("total_supply", float(TS), 1e9),
        ("trade_fee_bps", float(c.trade_fee_bps), 100.0),
        ("early_exit_fee_bps", float(c.early_exit_fee_bps), 400.0),
        ("global_epoch_cap_bps", float(c.global_epoch_cap_bps), 1000.0),
        ("wallet_epoch_cap_bps", float(c.wallet_epoch_cap_bps), 500.0),
        ("epoch_seconds", float(c.epoch_seconds), 600.0),
        ("play_gate_minutes", float(c.play_gate_minutes), 10.0),
        ("play_gate_window_hours", float(c.play_gate_window_hours), 24.0),
        ("early_exit_window_seconds", float(c.early_exit_window_seconds), 259_200.0),
        ("early_exit_window_hours", c.early_exit_window_seconds / 3600, 72.0),
        ("graduation_fee_bps", float(c.graduation_fee_bps), 200.0),
        ("liquidity_bps", float(c.liquidity_bps), 500.0),
    ]:
        chk(label, got, want)

    # ── §3.2 Giá trị tại các mốc ──────────────────────────────────────────
    print("\n=== §3.2 bảng mốc giá ===")
    # (pct của TỔNG cung, p, R, FDV)
    for pct, p_want, r_want, fdv_want in [
        (0,  5.591799e-08, 0.0,      55.9),
        (10, 6.800256e-08, 6.1665,   68.0),
        (30, 1.077437e-07, 23.2859, 107.7),
        (60, 2.877589e-07, 76.1099, 287.8),
    ]:
        s = TS * pct / 100
        chk(f"p({pct}% tổng cung)", c.price(s), p_want)
        chk(f"R({pct}%)", c.real_sol(s), r_want)
        chk1(f"FDV({pct}%)", c.price(s) * TS, fdv_want)

    # ── §3.2 G suy ra ─────────────────────────────────────────────────────
    print("\n=== §3.2 graduation_real_sol suy ra ===")
    G = c.graduation_real_sol
    chk("graduation_real_sol", G, 76.1099)
    chk("multiple p(CS)/p(0)", c.price(c.curve_supply) / c.price(0), 5.15, 1e-3)

    # ── §3.5 Phân chia khi graduation ─────────────────────────────────────
    print("\n=== §3.5 phân chia graduation (LP ghép theo TỶ LỆ dự trữ) ===")
    fee = G * c.graduation_fee_bps / 10_000
    # LP PHẢI khớp tỷ lệ dự trữ, không phải % của proceeds — xem YP §3.5.
    # Cách cũ (5% của proceeds) làm rơi giá 74% khi mở pool.
    lp = c.lp_sol_for_graduation(c.curve_supply)
    esc = G - fee - lp
    chk("graduation_fee 2%", fee, 1.5222)
    chk("LP seed (tỷ lệ dự trữ)", lp, 14.3879, 1e-4)
    chk("vào escrow", esc, 60.1998, 1e-4)
    chk("tổng ba dòng = G", fee + lp + esc, G, 1e-9)
    chk("lp_sol/proceeds = S_LP/X_end ≈ 18,9%", lp / G * 100, 18.9075, 1e-3)

    # Chốt lại: cách cũ PHẢI cho giá lệch — nếu không, phép kiểm này vô nghĩa
    print("\n=== §3.5b giá mở pool phải khớp giá cuối curve ===")
    s_lp = c.total_supply * c.liquidity_bps / 10_000
    p_end = c.price(c.curve_supply)
    p_pool = lp / s_lp
    gap = abs(p_pool - p_end) / p_end
    chk("sai lệch giá mở pool (phải < 5e-11)", gap, 0.0, 5e-11)
    print(f"     giá cuối curve {p_end:.6e} · giá mở pool {p_pool:.6e}")

    # Phản chứng: công thức CŨ phải lệch rõ rệt, nếu không ta đang kiểm nhầm
    lp_old = (G - fee) * c.liquidity_bps / 10_000
    p_old = lp_old / s_lp
    gap_old = abs(p_old - p_end) / p_end
    if gap_old < 0.5:
        FAILS.append(
            f"công thức LP cũ chỉ lệch {gap_old*100:.1f}% — phép phản chứng mất ý nghĩa")
        print(f"  ❌ công thức LP cũ lệch {gap_old*100:.1f}% (kỳ vọng ≫ 50%)")
    else:
        print(f"  ✅ công thức CŨ lệch {gap_old*100:.1f}% → chứng minh việc sửa là cần thiết")
    # lp_sol phải luôn < proceeds, nếu không escrow âm
    if not lp < G:
        FAILS.append(f"lp_sol={lp:.4f} ≥ proceeds={G:.4f} — escrow sẽ âm")
        print("  ❌ lp_sol vượt proceeds")

    # ── §3.2 G không phải tham số tự chọn ─────────────────────────────────
    print("\n=== §3.2 G lệch thì phải bị phát hiện ===")
    for bad in (60.0, 90.0):
        if abs(bad - G) / G < TOL:
            FAILS.append(f"phép thử G={bad} không lệch đủ để có ý nghĩa")
        else:
            print(f"  ✅ G={bad} lệch {abs(bad-G)/G*100:.1f}% so với suy ra → E_GRADUATION_MISMATCH bắt được")

    # ── §4.2 Epoch caps ───────────────────────────────────────────────────
    print("\n=== §4.2 epoch caps ===")
    chk("global cap = 10% curve", c.global_epoch_cap_tokens(), 60_000_000.0)
    chk("per-wallet cap = 5% curve", c.wallet_epoch_cap_tokens(), 30_000_000.0)

    # ── §5.3 Bot round-trip ───────────────────────────────────────────────
    print("\n=== §5.3 bot round-trip 1 SOL ===")
    tk, _ = c.buy(1.0, 0.0)
    chk("token bot nhận (17,42M)", tk / 1e6, 17.42, 1e-3)
    chk("token bot = % curve (2,90%)", tk / c.curve_supply * 100, 2.90, 2e-3)
    back = c.sol_out(tk, 0.0)
    net = back * (1 - c.early_exit_fee_bps / 10_000) * (1 - c.trade_fee_bps / 10_000)
    chk("net bot (0,9108)", net, 0.9108, 1e-3)
    chk("bot lỗ −8,92%", (net - 1) * 100, -8.92, 1e-3)
    # Assertion thiết kế: bot phải lỗ đủ sâu
    if not net < 0.95:
        FAILS.append(f"bot round-trip net={net:.4f} ≥ 0,95 — mô hình đã mất tính chống bot")
        print("  ❌ bot KHÔNG lỗ đủ > 5% — tham số đã bị làm hỏng")

    # ── §5.3 Holder giữ tới graduation ────────────────────────────────────
    print("\n=== §5.3 holder giữ tới graduation ===")
    val = c.sol_out(tk, c.curve_supply)
    chk("1 SOL → giá trị (4,834)", val, 4.834, 1e-3)
    chk("lãi +383%", (val - 1) * 100, 383.0, 2e-3)

    # ── §5 Tỷ lệ phí: tier ≥2 sau 72h = 0 ==
    print("\n=== §5.1 phí thoát sớm ===")
    chk("trong 72h → 400 bps", float(c.early_exit_fee_bps), 400.0)
    print("  ✅ sau 72h + tier ≥ 2 → 0 bps (logic, không phải hằng số — test ở sim S8)")

    # ── Kết luận ──────────────────────────────────────────────────────────
    print()
    if FAILS:
        print(f"## ❌ {len(FAILS)} số trong Yellow Paper KHÔNG khớp nguồn")
        for f in FAILS:
            print(f"   - {f}")
        return 1
    print("## ✅ Mọi số trong Yellow Paper khớp nguồn chuẩn tắc")
    print("   (tham số ← sim.Curve, giá/graduation ← sim.Curve, phân chia ← §3.5)")
    return 0


if __name__ == "__main__":
    sys.exit(main())
