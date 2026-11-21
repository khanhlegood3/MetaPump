# P04 · AI-Accelerated Backend Build — Sign-off

| | |
|---|---|
| **Gate** | P04 · AI-Accelerated Backend Build |
| **Owner (người ký)** | Dev Lead |
| **Artifact chính** | `programs/` |
| **Trạng thái** | 🟡 AI-COMPLETE — **chờ ký** |
| **Ngày sinh** | 2026-11-18 — ngày sinh **artifact**, không phải ngày mở gate |
| **Hạn ký (SLA)** | 2026-11-19 — **24 giờ** kể từ ngày sinh (`docs/gates/README.md` §Quy tắc) |

> AI đã sinh artifact. Gate **chưa** được pass.
> Để pass: tick **toàn bộ** checklist, điền tên + ngày + commit hash.
> Nếu bất kỳ mục nào không tick ⇒ ghi `REJECTED`, nêu mục fail + lý do, append vào `## Lịch sử`.

## Checklist (mọi mục phải ✓)

- [ ] Coverage ≥ 80% dòng, ≥ 90% module tiền tệ (ledger, claims, payouts, launchpad)
- [ ] Không secret trong diff (gitleaks pass)
- [ ] `anchor test` pass; Trident fuzz ≥ 10k runs, 0 panic; không `unwrap()` trong on-chain code
- [ ] Differential test (on-chain vs mô hình Python) khớp ±1 lamport trên 1.000 scenario
- [ ] AI review summary đính kèm PR (không thay người review)
- [ ] 100% error code có test
- [ ] 100% BDD scenario ID có test tương ứng

## Ký

| | |
|---|---|
| Người ký | `_______________________` |
| Vai trò | Dev Lead |
| Ngày | `_______________________` |
| Commit hash của artifact | `_______________________` |
| Quyết định | ☐ **APPROVED** &nbsp;&nbsp; ☐ **REJECTED** |

## Lịch sử

| Ngày | Người | Hành động | Ghi chú |
|---|---|---|---|
| 2026-11-18 | AI (Claude) | Sinh artifact, mở gate | Chờ ký |
