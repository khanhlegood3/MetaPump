# MetaPump · Tokenomics simulation results

> Sinh tự động bởi `sim/tokenomics_sim.py`. **Không sửa tay** — CI sẽ fail.
> SOL = $150 (giả định). Chạy lại: `python3 sim/tokenomics_sim.py`

## 1. Tham số & suy ra

| Tham số | Giá trị |
|---|---|
| virtual_sol | 60 SOL |
| virtual_tokens | 1,073,000,000 |
| curve_supply | 600,000,000 (60%) |
| graduation_real_sol | **76.1099 SOL** ($11,416) |
| price @0% | 5.591799e-08 SOL |
| price @graduation | 2.877589e-07 SOL |
| multiple | **5.15×** |
| FDV @0% | 55.9 SOL ($8,388) |
| FDV @graduation | 287.8 SOL ($43,164) |
| global epoch cap (10') | 60.00M token (10.00% curve) |
| per-wallet epoch cap (10') | 30.00M token (5.00% curve) |

## 2. Đường giá theo tiến độ

| % đã bán | giá (SOL) | FDV (SOL) | chi phí mua thêm 1% curve |
|---|---|---|---|
| 0% | 5.5918e-08 | 55.9 | 0.3374 SOL |
| 10% | 6.8003e-08 | 68.0 | 0.4105 SOL |
| 20% | 8.4474e-08 | 84.5 | 0.5104 SOL |
| 30% | 1.0774e-07 | 107.7 | 0.6515 SOL |
| 40% | 1.4214e-07 | 142.1 | 0.8605 SOL |
| 50% | 1.9608e-07 | 196.1 | 1.1890 SOL |
| 55% | 2.3537e-07 | 235.4 | 1.4286 SOL |
| 59% | 2.7597e-07 | 276.0 | 1.6766 SOL |
| 60% | 2.8776e-07 | 287.8 | — |

## 3. Escrow & phí khi graduation

| Dòng | SOL | USD |
|---|---|---|
| Buyer bỏ vào (real SOL) | 76.1099 | $11,416 |
| Graduation fee 2% | 1.5222 | $228 |
| LP seed (khớp tỷ lệ dự trữ) | 14.3879 | $2,158 |
| **Vào escrow** | **60.1998** | **$9,030** |

### 3b. Giá mở pool DEX so với giá cuối curve

| Đại lượng | Giá trị |
|---|---|
| Token vào pool (`S_LP`) | 50M |
| SOL vào pool | 14.387943 |
| Giá cuối curve | 2.877589e-07 SOL/token |
| Giá mở pool | 2.877589e-07 SOL/token |
| **Sai lệch tương đối** | **0.00e+00** |

## 4. Assertions (mục tiêu thiết kế)


## ✅ Tất cả assertion PASS

