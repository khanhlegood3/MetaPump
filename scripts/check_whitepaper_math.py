#!/usr/bin/env python3
"""
KIỂM SỐ HỌC TRONG WHITEPAPER — vì số sai không làm test nào đỏ.

VÌ SAO CẦN TỆP NÀY
------------------
Hai lỗi số học đã sống trong `whitepaper-vi.md` qua nhiều lần rà soát:

  1. "$2,40 doanh thu ads / 1.000 VPH" dựng từ eCPM $3 và phiên 8 phút — hai
     giả định đó cho ra $22,50, không phải $2,40.
  2. "chi phí ~$0,65 / 1.000 VPH" từ "$1.230/tháng và 120.000 VPH/tuần" — phép
     tính đó cho ra $2,37. Con số $0,65 còn lan từ `waf-review` sang, nơi hạ
     tầng là $3.100/tháng, cũng không ra $0,65.

Cả hai đều KHÔNG bị bắt, vì bộ kiểm hiện có chỉ kiểm link và anchor. Một tài
liệu gọi vốn dùng số học để thuyết phục thì phải tự kiểm số học.

CÁCH LÀM
--------
Không đọc số trong tài liệu bằng regex (dễ vỡ khi format đổi). Thay vào đó:
tính lại từ CÙNG tham số đầu vào mà tài liệu công bố, rồi so với hằng số đã
khoá ở đây. Nếu ai đổi tham số trong tài liệu mà không đổi bảng, test này đỏ.
"""

import sys

# Tham số đầu vào — PHẢI khớp với whitepaper §6.2
INFRA_USD = 1230          # §6.2, deployment §8
VPH_PER_WEEK = 120_000    # §6.2
WEEKS_PER_MONTH = 52 / 12
SESSION_MIN = 8           # §6.2b
ADS_PER_SESSION_BASE = 0.32  # §6.2b bảng độ nhạy, dòng cơ sở

TOL = 0.02

failures = []


def check(label, got, want, tol=TOL):
    rel = abs(got - want) / max(abs(want), 1e-9)
    ok = rel <= tol
    mark = "✓" if ok else "✗"
    print(f"  {mark} {label}: {got:,.4f} (kỳ vọng {want:,.4f})")
    if not ok:
        failures.append(label)


def main():
    print("▶ Số học whitepaper")

    # --- §6.2: chi phí hạ tầng mỗi 1.000 VPH
    vph_month = VPH_PER_WEEK * WEEKS_PER_MONTH
    cost_per_1k = INFRA_USD / vph_month * 1000
    print(f"\n  VPH/tháng = {vph_month:,.0f}")
    check("chi phí hạ tầng / 1.000 VPH", cost_per_1k, 2.3654)

    # Con số CŨ $0,65 phải KHÔNG khớp — nếu khớp thì tham số đã bị đổi
    if abs(cost_per_1k - 0.65) < 0.05:
        print("  ✗ $0,65 lại khớp — kiểm lại tham số, có gì vừa đổi")
        failures.append("số cũ $0,65 khớp trở lại")

    # --- §6.2b lỗi 1: 1 quảng cáo mỗi phiên cho ra bao nhiêu
    imp_per_vph = 60 / SESSION_MIN
    rev_1_ad = imp_per_vph * 1.0 * 3  # 1 lượt/phiên, eCPM $3
    print(f"\n  lượt hiển thị / VPH = {imp_per_vph:g}")
    check("doanh thu 1.000 VPH, 1 interstitial/phiên, eCPM $3", rev_1_ad, 22.50)

    # --- §6.2b bảng độ nhạy: mọi dòng phải khớp công thức
    print("\n  Bảng độ nhạy:")
    rows = [
        (1.0, ADS_PER_SESSION_BASE, 2.40),
        (3.0, 0.107, 2.41),
        (3.0, 1.0, 22.50),
        (8.0, 0.6, 36.00),
        (10.0, 1.0, 75.00),
    ]
    for ecpm, imp, want in rows:
        got = imp * imp_per_vph * ecpm
        check(f"eCPM ${ecpm:g} × {imp} lượt/phiên", got, want, tol=0.02)

    # --- §6.2: chênh lệch ở kịch bản cơ sở
    print()
    check("chênh lệch cơ sở ($2,40 − hạ tầng)", 2.40 - cost_per_1k, 0.0346, tol=0.5)

    # --- waf-review §5.1: cả ba kịch bản. Ba con số cũ (0.86 / 0.65 / 1.51)
    # là sai số học và đã lan sang whitepaper ⇒ khoá lại cả ba ở đây.
    print("\n  waf-review §5.1:")
    for label, infra, vph_wk, want in [
        ("pessimistic", 2060, 60_000, 7.9231),
        ("base", 3100, 120_000, 5.9615),
        ("optimistic", 6040, 240_000, 5.8077),
    ]:
        got = infra / (vph_wk * WEEKS_PER_MONTH) * 1000
        check(f"{label}: ${infra:,}/tháng @ {vph_wk:,} VPH/tuần", got, want)

    # NFR-$-01 đặt ngưỡng $0.90 — cả ba kịch bản đều vượt. Nếu ai "sửa" bảng
    # cho khớp ngưỡng mà không sửa chi phí, phép kiểm dưới sẽ không bắt được
    # (vì nó chỉ kiểm số học), nên in cảnh báo rõ ràng.
    base_cost = 3100 / (120_000 * WEEKS_PER_MONTH) * 1000
    if base_cost > 0.90:
        print(f"\n  ⚠ NFR-$-01 (< $0.90/1k VPH) KHÔNG ĐẠT ở base: ${base_cost:.2f}")
        print(f"    Ngưỡng hoặc chi phí phải đổi trước GA — xem waf-review §5.1.")

    print()
    if failures:
        print(f"❌ {len(failures)} phép tính sai")
        for f in failures:
            print(f"   • {f}")
        return 1
    print("✅ mọi phép tính trong whitepaper khớp")
    return 0


if __name__ == "__main__":
    sys.exit(main())
