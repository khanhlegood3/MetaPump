# P03 · API Contract & Data Model First — Sign-off

| | |
|---|---|
| **Gate** | P03 · API Contract & Data Model First |
| **Owner (người ký)** | Tech Lead + Architect |
| **Artifact chính** | `docs/03-api/openapi.yaml` |
| **Trạng thái** | 🟡 AI-COMPLETE — **chờ ký** |
| **Ngày sinh** | 2026-11-18 — ngày sinh **artifact**, không phải ngày mở gate |
| **Hạn ký (SLA)** | 2026-11-19 — **24 giờ** kể từ ngày sinh (`docs/gates/README.md` §Quy tắc) |

> AI đã sinh artifact. Gate **chưa** được pass.
> Để pass: tick **toàn bộ** checklist, điền tên + ngày + commit hash.
> Nếu bất kỳ mục nào không tick ⇒ ghi `REJECTED`, nêu mục fail + lý do, append vào `## Lịch sử`.

## Checklist (mọi mục phải ✓)

- [ ] `npx @redocly/cli lint docs/03-api/openapi.yaml` → **0 error**
- [ ] Mọi màn hình P02 ánh xạ 1-1 tới endpoint (bảng traceability trong api-conventions §7)
- [ ] DDL parse được trên PostgreSQL 16; mọi FK có index; mọi bảng có `created_at`
- [ ] `metapump.dbml` và `schema.sql` cùng danh sách bảng (CI check)
- [ ] Mọi mutation tiền tệ có idempotency key, hoặc chứng minh idempotent tự nhiên
- [ ] Event contract có `schema_version` + backwards-compat policy
- [ ] Không endpoint nào có thể nhận private key / seed phrase
- [ ] `sim/tokenomics_sim.py --check` pass toàn bộ assertion

## Ký

| | |
|---|---|
| Người ký | `_______________________` |
| Vai trò | Tech Lead + Architect |
| Ngày | `_______________________` |
| Commit hash của artifact | `_______________________` |
| Quyết định | ☐ **APPROVED** &nbsp;&nbsp; ☐ **REJECTED** |

## Lịch sử

| Ngày | Người | Hành động | Ghi chú |
|---|---|---|---|
| 2026-11-18 | AI (Claude) | Sinh artifact, mở gate | Chờ ký |
