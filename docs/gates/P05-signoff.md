# P05 · NFR & Well-Architected Review — Sign-off

| | |
|---|---|
| **Gate** | P05 · NFR & Well-Architected Review |
| **Owner (người ký)** | Principal Architect + Security Lead |
| **Artifact chính** | `docs/06-nfr/` |
| **Trạng thái** | 🟡 AI-COMPLETE — **chờ ký** |
| **Ngày sinh** | 2026-11-18 — ngày sinh **artifact**, không phải ngày mở gate |
| **Hạn ký (SLA)** | 2026-11-19 — **24 giờ** kể từ ngày sinh (`docs/gates/README.md` §Quy tắc) |

> AI đã sinh artifact. Gate **chưa** được pass.
> Để pass: tick **toàn bộ** checklist, điền tên + ngày + commit hash.
> Nếu bất kỳ mục nào không tick ⇒ ghi `REJECTED`, nêu mục fail + lý do, append vào `## Lịch sử`.

## Checklist (mọi mục phải ✓)

- [ ] STRIDE đầy đủ; mỗi threat có mitigation + cách phát hiện
- [ ] WAF 5 pillar: mọi gap có quyết định FIX / ACCEPT (có ADR) / DEFER (có ngày)
- [ ] Unit economics đã tính với 3 mức traffic (pessimistic / base / optimistic)
- [ ] Gap G-01, G-02, G-03, G-06, G-11, **G-18, G-19, G-20** đã FIX
- [ ] [C4 model](../10-architecture/c4-model.md) L1–L4 đã review: container, component, ranh giới, ma trận giao tiếp
- [ ] [ADR-0016 license compliance](../08-adr/ADR-0016-license-compliance.md) đã ký (Valkey/R2/G-18)
- [ ] [ADR-0017 Anchor version](../08-adr/ADR-0017-anchor-version.md) đã quyết (0.32.x hoặc lý do giữ)
- [ ] Hợp đồng pen-test độc lập + smart contract audit đã ký — BLOCKING GA
- [ ] 4 kịch bản tấn công (A–D trong threat-model §6) đã diễn tập trên giấy
- [ ] Alert catalog (20 alert) đã test bằng fire drill

## Ký

| | |
|---|---|
| Người ký | `_______________________` |
| Vai trò | Principal Architect + Security Lead |
| Ngày | `_______________________` |
| Commit hash của artifact | `_______________________` |
| Quyết định | ☐ **APPROVED** &nbsp;&nbsp; ☐ **REJECTED** |

## Lịch sử

| Ngày | Người | Hành động | Ghi chú |
|---|---|---|---|
| 2026-11-18 | AI (Claude) | Sinh artifact, mở gate | Chờ ký |
