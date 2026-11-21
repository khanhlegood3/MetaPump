# P02 · Frontend UX Agreement — Sign-off

| | |
|---|---|
| **Gate** | P02 · Frontend UX Agreement |
| **Owner (người ký)** | PO + Lead Designer |
| **Artifact chính** | `prototype/index.html` |
| **Trạng thái** | 🟡 AI-COMPLETE — **chờ ký** |
| **Ngày sinh** | 2026-11-18 — ngày sinh **artifact**, không phải ngày mở gate |
| **Hạn ký (SLA)** | 2026-11-19 — **24 giờ** kể từ ngày sinh (`docs/gates/README.md` §Quy tắc) |

> AI đã sinh artifact. Gate **chưa** được pass.
> Để pass: tick **toàn bộ** checklist, điền tên + ngày + commit hash.
> Nếu bất kỳ mục nào không tick ⇒ ghi `REJECTED`, nêu mục fail + lý do, append vào `## Lịch sử`.

## Checklist (mọi mục phải ✓)

- [ ] Mọi screen trong IA có spec: layout, 4 state (empty/loading/error/disabled), responsive, a11y
- [ ] Click-through được 6 luồng chính trong `prototype/index.html` (không dead link)
  - *Đã verify tự động:* `node scripts/check_prototype.mjs` → 15/15 màn hình render, 37 button click không lỗi, 0 anchor chết, 0 request ra ngoài. Vẫn cần người click 6 luồng và đánh giá.)
- [ ] Mọi CTA dẫn tới 1 API call hoặc 1 state transition có tên
- [ ] Contrast ≥ WCAG AA; keyboard-only đi hết luồng play → rate → claim
- [ ] Copy vi + en đã có (i18n keys), không hardcode chuỗi
- [ ] Usability test ≥ 5 người, có ghi chú kết quả
- [ ] Từ điển UI áp dụng (không dùng "bonding curve" làm nhãn chính, không dark pattern)

## Ký

| | |
|---|---|
| Người ký | `_______________________` |
| Vai trò | PO + Lead Designer |
| Ngày | `_______________________` |
| Commit hash của artifact | `_______________________` |
| Quyết định | ☐ **APPROVED** &nbsp;&nbsp; ☐ **REJECTED** |

## Lịch sử

| Ngày | Người | Hành động | Ghi chú |
|---|---|---|---|
| 2026-11-18 | AI (Claude) | Sinh artifact, mở gate | Chờ ký |
