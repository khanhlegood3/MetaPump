# Solana Programs (P04)

> **Trạng thái: chưa implement.** Thư mục này được tạo ở S0 để CI contract có chỗ đặt;
> code thật bắt đầu ở **sprint S6** ([roadmap §S6](../docs/07-delivery/roadmap.md)).

Thiết kế đầy đủ (account layout, instruction, tokenomics, threat model) đã xong:

| Program | Spec | Số instruction |
|---|---|---|
| `metapump_registry` | [instructions §A](../docs/05-contracts/instructions.md#a-metapump_registry) | 3 |
| `metapump_curve` | [instructions §B](../docs/05-contracts/instructions.md#b-metapump_curve) | 6 |
| `metapump_escrow` | [instructions §C](../docs/05-contracts/instructions.md#c-metapump_escrow) | 6 |
| `metapump_rewards` | [instructions §D](../docs/05-contracts/instructions.md#d-metapump_rewards) | 5 |

## Workspace dự kiến (Anchor 0.32.x)

```
programs/
  metapump-registry/     Cargo.toml  src/lib.rs  src/state.rs  src/instructions/*.rs
  metapump-curve/
  metapump-escrow/
  metapump-rewards/
  tests/                 bankrun integration + adversarial
  trident-tests/         property/fuzz
Anchor.toml
Cargo.toml               workspace
```

## Gate bắt buộc trước khi merge program code

Xem [P04 signoff](../docs/gates/P04-signoff.md) và [ci-cd §2\[6\]](../docs/07-delivery/ci-cd.md):

```bash
anchor build --verifiable          # ghi lại hash
anchor test                        # bankrun, nhanh
trident fuzz run invariant --iterations 10000
python3 sim/differential_curve_test.py   # Rust vs mô hình Python, ±1 lamport
grep -rn "\.unwrap()" programs/*/src/    # phải rỗng
```

## Nguyên tắc code (bắt buộc review)

1. Không `unwrap()` / `expect()` trong đường tiền.
2. Mọi arithmetic dùng `checked_*`.
3. Mọi authority check tường minh (`is_signer`), không dựa vào `has_one` một mình.
4. Không `find_program_address` runtime trong instruction chuyển tiền — lưu `bump` trong state.
5. Mỗi instruction có test cho **mọi** error code.
6. `#\[cfg(test)\]` không được là lý do để dùng `unwrap` ở code production.
