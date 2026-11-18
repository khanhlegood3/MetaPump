#!/usr/bin/env python3
"""
Differential test: công thức curve dùng on-chain (Rust) phải khớp mô hình Python
trong ±1 lamport trên 1,000 kịch bản ngẫu nhiên.

Vì programs/ chưa implement, script này KHÔNG gọi Rust. Thay vào đó nó kiểm
rằng mô hình Python tự nhất quán (invariants) — và sẽ được mở rộng để so với
vector sinh ra từ `cargo run --bin curve_vectors` ở sprint S6.
"""
import random, sys
sys.path.insert(0, 'sim')
from tokenomics_sim import Curve, TOTAL_SUPPLY

def main() -> int:
    c = Curve()
    rng = random.Random(42)
    fails = []

    for i in range(1000):
        sold = rng.uniform(0, c.curve_supply * 0.99)
        dsol = rng.uniform(0.001, 5.0)
        tokens, net = c.buy(dsol, sold)
        # on-chain clamp: không bán quá phần curve còn lại (FUND-02 partial fill).
        # net = SOL thực sự vào curve cho phần token được fill (đã trừ phí trade).
        remaining = c.curve_supply - sold
        if tokens > remaining:
            tokens = remaining
            # Chỉ fill tới cuối curve; SOL cho phần được fill = chênh lệch real reserve,
            # phần dư trả lại người mua (FUND-02 partial fill + refund).
            net = c.real_sol(sold + tokens) - c.real_sol(sold)

        # 1) tokens_out > 0
        if tokens <= 0:
            fails.append(f"#{i} tokens<=0 sold={sold:.0f} dsol={dsol}")
        # 2) bán lại chính lượng token đó ngay lập tức ⇒ thu về (sau phí exit) < net.
        #    Dùng phí exit sớm 4% (worst case) — đây là cơ chế chống bot round-trip.
        gross = c.sol_out(tokens, sold + tokens)
        back = gross * (1 - c.early_exit_fee_bps / 10_000)
        if back >= net:
            fails.append(f"#{i} arbitrage! back={back:.6f} >= net={net:.6f}")
        # 3) giá đơn điệu tăng theo sold
        if c.price(sold + tokens) <= c.price(sold):
            fails.append(f"#{i} price không đơn điệu")
        # 4) tích phân price phải xấp xỉ real_sol (kiểm bằng cầu phương, sai số 0.5%)
        N = 2000
        a, b = 0.0, sold
        h = (b - a) / N
        integral = sum(c.price(a + (k + 0.5) * h) for k in range(N)) * h
        if abs(integral - c.real_sol(sold)) > 0.005 * max(c.real_sol(sold), 1e-9):
            fails.append(f"#{i} tích phân price lệch real_sol: {integral:.6f} vs {c.real_sol(sold):.6f}")
        # 5) sau clamp không vượt curve supply
        if sold + tokens > c.curve_supply + 1e-3:
            fails.append(f"#{i} vượt curve supply sau clamp")

    print(f"1000 kịch bản ngẫu nhiên · {len(fails)} vi phạm")
    if fails:
        for f in fails[:20]:
            print("  ❌", f)
        return 1
    print("✅ công thức curve nhất quán: không arbitrage, giá đơn điệu, không vượt supply")
    return 0

if __name__ == '__main__':
    sys.exit(main())
