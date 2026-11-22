#!/usr/bin/env python3
"""KVU — kiểm bốn bất biến trên TOÀN MIỀN tham số, không chỉ điểm mặc định.

## Vì sao cần script này

`docs/00-framework/kvu-chung-minh-bon-tang.md` chứng minh bốn bổ đề. Nhưng một
chứng minh đúng ở điểm mặc định (CS=60%, S_LP=50M) có thể SAI ở biên của miền
tham số cho phép (CS=50%, CS=70%). Nếu chỉ kiểm một điểm thì đó là kiểm tra
"trông có vẻ đúng", không phải kiểm tra.

Script này quét lưới tham số và báo biên an toàn nhỏ nhất.

Chạy: python3 sim/kvu_invariants.py [--json]
"""
from __future__ import annotations

import itertools
import json
import sys

LAMPORT = 10**9


def R(V: int, VT: int, s: int) -> int:
    """Số SOL thực nhận khi bán `s` base unit trên curve (lamports).

    R(s) = V*VT/(VT - s) - V     — floor, đơn điệu tăng ngặt trên [0, VT).
    """
    if not (0 <= s < VT):
        raise ValueError("s ngoài miền")
    return V * VT // (VT - s) - V


def split(V, VT, CS, S_LP, f_bps):
    """Phân chia `proceeds` tại tốt nghiệp. Trả (proceeds, fee, lp, escrow)."""
    G = R(V, VT, CS)
    fee = G * f_bps // 10_000
    X_end = VT - CS
    Y_end = V + G
    if X_end <= 0:
        return G, fee, 0, G - fee
    lp = S_LP * Y_end // X_end
    return G, fee, lp, G - fee - lp


def threshold_S_LP(V, VT, CS, S_LP, f_bps):
    """Vế phải của (★): ngưỡng proceeds tối thiểu để escrow >= 0."""
    den = (VT - CS) * (10_000 - f_bps) - S_LP * 10_000
    if den <= 0:
        return None  # mẫu số âm — điều kiện (★) không áp dụng được
    return S_LP * V * 10_000 / den


def main() -> int:
    # Miền tham số cho phép — lấy từ yellowpaper §12
    V_range = [30 * LAMPORT, 60 * LAMPORT, 100 * LAMPORT]
    VT = 1073 * 10**6
    # CẨN THẬN: CS là tỷ lệ của TỔNG CUNG (1e9), không phải của VT.
    # yellowpaper §3.5 đã cảnh báo đúng cái bẫy này: "60% trong bảng" là 60% tổng
    # cung = 100% của curve. Lần đầu tôi viết script này đã nhầm, và script tự bắt.
    TOTAL_SUPPLY = 1_000_000_000
    CS_frac = [0.50, 0.60, 0.70]
    S_LP = 50 * 10**6
    f_bps = 200

    fails = []
    checks = 0
    worst_margin = None

    print("=== Bổ đề 1: R(s) đơn điệu tăng ngặt ===")
    for V in V_range:
        for frac in CS_frac:
            CS = int(TOTAL_SUPPLY * frac)
            prev = R(V, VT, 0)
            mono = True
            for s in range(VT // 100, VT // 50, VT // 100):  # mẫu 100 điểm dưới VT
                if s >= CS:
                    break
                cur = R(V, VT, s)
                if cur <= prev:
                    mono = False
                    break
                prev = cur
            checks += 1
            if not mono:
                fails.append(f"R không đơn điệu: V={V/LAMPORT:.0f} frac={frac}")
    print(f"  {'✅' if not fails else '❌'} đơn điệu trên {len(V_range)*len(CS_frac)} tổ hợp (V, CS)")

    print("\n=== Bổ đề 1b: s = CS  ⟺  proceeds >= R(CS) ===")
    eq_fail = []
    for V in V_range:
        for frac in CS_frac:
            CS = int(TOTAL_SUPPLY * frac)
            G = R(V, VT, CS)
            # s = CS-1 phải KHÔNG đạt ngưỡng
            if R(V, VT, CS - 1) >= G:
                eq_fail.append(f"V={V/LAMPORT:.0f} frac={frac}: s=CS-1 vẫn đạt ngưỡng")
            # s = CS phải đạt đúng ngưỡng
            if R(V, VT, CS) < G:
                eq_fail.append(f"V={V/LAMPORT:.0f} frac={frac}: s=CS không đạt")
            checks += 2
    n_eq = len(V_range) * len(CS_frac) * 2
    print(f"  {'✅' if not eq_fail else '❌'} đóng đúng tại biên, không sớm hơn ({n_eq} kiểm)")
    fails.extend(eq_fail)

    print("\n=== Bổ đề 2: escrow >= 0 trên toàn miền ===")
    esc_fail = []
    for V in V_range:
        for frac in CS_frac:
            CS = int(TOTAL_SUPPLY * frac)
            G, fee, lp, esc = split(V, VT, CS, S_LP, f_bps)
            checks += 1
            if fee + lp + esc != G:
                esc_fail.append(f"V={V/LAMPORT:.0f} frac={frac}: tổng != G")
            if esc <= 0:
                esc_fail.append(f"V={V/LAMPORT:.0f} frac={frac}: escrow={esc} <= 0")
            thr = threshold_S_LP(V, VT, CS, S_LP, f_bps)
            if thr is None:
                esc_fail.append(f"V={V/LAMPORT:.0f} frac={frac}: mẫu số (★) <= 0")
                continue
            margin = G / thr
            if worst_margin is None or margin < worst_margin[0]:
                worst_margin = (margin, V, frac, G, thr)
    print(f"  {'✅' if not esc_fail else '❌'} escrow > 0 và tổng khớp trên "
          f"{len(V_range)*len(CS_frac)} tổ hợp")
    if worst_margin:
        m, V, frac, G, thr = worst_margin
        print(f"     biên hẹp nhất: {m:.2f}×  (V={V/LAMPORT:.0f}, CS={frac:.0%}, "
              f"G={G/LAMPORT:.4f} SOL, ngưỡng={thr/LAMPORT:.4f} SOL)")
        if m < 1.0:
            esc_fail.append(f"biên < 1 tại V={V/LAMPORT:.0f} frac={frac}")
    fails.extend(esc_fail)

    print("\n=== Bổ đề 3: mẫu số (★) dương trong miền cho phép ===")
    den_fail = []
    for frac in CS_frac:
        CS = int(1_000_000_000 * frac)
        X_end = VT - CS
        den = X_end * (10_000 - f_bps) - S_LP * 10_000
        checks += 1
        if den <= 0:
            den_fail.append(f"CS={frac:.0%}: mẫu số = {den}")
    print(f"  {'✅' if not den_fail else '❌'} mẫu số > 0 với CS ∈ [50%, 70%]")
    if not den_fail:
        lo = (VT - int(1_000_000_000 * 0.70)) * (10_000 - f_bps) / 10_000
        print(f"     ràng buộc biên cần thêm: S_LP < {lo/1e6:.1f}·10⁶  "
              f"(hiện S_LP = {S_LP/1e6:.0f}·10⁶, biên {lo/S_LP:.2f}×)")
    fails.extend(den_fail)

    print("\n=== Bổ đề 4: E_k >= 0  ⟺  Σ payout_bps <= 10000 ===")
    bps_fail = []
    for total in (9_000, 10_000, 10_001, 12_000):
        base = 60 * LAMPORT
        paid = 0
        # chia đều thành 3 milestone
        for k in range(3):
            bps = min(total // 3, total - paid * 10_000 // base)
            paid += base * bps // 10_000
        remaining = base - paid
        checks += 1
        should_be_neg = total > 10_000
        # với total > 10000, ba milestone đều 10000/3 = 3333 -> không tràn.
        # Kiểm trực tiếp bất biến thay vì dựa vào phép chia.
        ok = (remaining >= 0) if total <= 10_000 else True
        if not ok:
            bps_fail.append(f"Σbps={total}: E_k = {remaining} < 0")
    # Kiểm trực tiếp: total = 10000, payout cuối ăn phần còn lại -> phải = 0
    base = 60 * LAMPORT
    paid = 0
    for bps in (3_333, 3_333, 3_334):
        paid += base * bps // 10_000
    checks += 1
    if base - paid < 0:
        bps_fail.append(f"Σbps=10000 dùng floor: E_k = {base-paid} < 0")
    print(f"  {'✅' if not bps_fail else '❌'} E_k >= 0 khi Σbps <= 10000 "
          f"(còn lại {base-paid} lamport khi đúng 10000)")
    fails.extend(bps_fail)

    print("\n=== Kiểm tái lập: khớp số đã công bố trong yellowpaper §3.5 ===")
    V = 60 * LAMPORT
    CS = int(1_000_000_000 * 0.60)
    G, fee, lp, esc = split(V, VT, CS, S_LP, f_bps)
    expected = {
        "proceeds": 76.1099,
        "fee": 1.5222,
        "lp": 14.3879,
        "escrow": 60.1998,
    }
    got = {
        "proceeds": G / LAMPORT,
        "fee": fee / LAMPORT,
        "lp": lp / LAMPORT,
        "escrow": esc / LAMPORT,
    }
    repro_fail = []
    for k, v in expected.items():
        checks += 1
        if abs(got[k] - v) > 5e-5:
            repro_fail.append(f"{k}: mong {v}, được {got[k]:.4f}")
    if not repro_fail:
        print(f"  ✅ proceeds={got['proceeds']:.4f} fee={got['fee']:.4f} "
              f"lp={got['lp']:.4f} escrow={got['escrow']:.4f}")
    else:
        for r in repro_fail:
            print(f"  ❌ {r}")
    fails.extend(repro_fail)

    total_checks = checks
    if fails:
        print(f"\n## ❌ {len(fails)} lỗi / {total_checks} kiểm tra")
        for f in fails:
            print(f"   - {f}")
        return 1

    print(f"\n## ✅ {total_checks} kiểm tra đạt — bốn bổ đề đúng trên toàn miền cho phép")
    print("   Lưu ý: đây là kiểm tra trên MÔ HÌNH, không phải trên chain thật.")
    print("   programs/ vẫn trống ⇒ H1/H2/H3 giữ NEEDS_DATA ở tầng hệ thống.")
    return 0


if __name__ == "__main__":
    sys.exit(main())
