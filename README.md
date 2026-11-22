# Game9K Launchpad

**Portal game + launchpad phiên bản trên Solana.**
Phân phối game như Poki, đánh giá theo *từng phiên bản* như arena.io, huy động & minh bạch hoá dòng tiền như Pump.fun, và vòng lặp tăng trưởng chống bot như Notcoin — nhưng đơn vị tăng trưởng là **VERSION**, không phải con game.

> Đơn vị khan hiếm của Game9K không phải "game", mà là **phiên bản game**.
> Mỗi version là một sự kiện launch: có curve riêng, có escrow theo milestone, có điểm uy tín riêng,
> và chỉ được "lên tier" khi có **bằng chứng chơi thật** (proof-of-play) từ người chơi thật.

---

## 1. Vấn đề & định vị

| Thị trường hiện tại | Vấn đề | Game9K giải |
|---|---|---|
| Poki / CrazyGames | Curation tốt nhưng đóng, doanh thu chỉ từ ads, dev VN khó vào | Portal mở + SDK tương thích Poki + revenue share minh bạch on-chain |
| arena.io | Rating theo version nhưng không có kinh tế, không chống review bomb | Rating theo version **có trọng số proof-of-play**, neo merkle on-chain |
| Pump.fun | Launch cực nhanh nhưng 98% token chết, bot snipe sớm rồi xả lên retail | Version Bond: gate bằng lịch sử chơi thật, vesting-theo-play, exit-fee tái phân phối về player pool |
| Notcoin | Tăng trưởng cực mạnh nhưng reward không gắn với chất lượng sản phẩm | Emission chỉ mở khi version đạt **Traction Milestone** (play, rating, retention) |

**North-star metric:** `Verified Play Hours / Version / Week` (VPH) — số giờ chơi đã được xác thực, theo từng version.

---

> **Starter Kit:** game mẫu đầu tiên (đua khủng long **tất định**, 4 làn, route TikTok + YouTube
> qua bridge trung lập) nằm ở [`starter-kit/`](starter-kit/README.md) · quyết định: [ADR-0027](docs/08-adr/ADR-0027-starter-kit-game-mau-dua-khung-long.md) ·
> chạy: `npm run test:kit`.
>
> **Quy trình gate:** khi một mục bị từ chối, phải ghi **mã lý do** (4 mã), không chỉ ✅/❌ —
> và chữ ký **không** phải số phiếu. Học từ `lm-sys/FastChat` + `Arena-OSS/arena-rank`:
> [ADR-0028](docs/08-adr/ADR-0028-hoc-co-che-cham-tu-arena-open-source.md) ·
> lý lẽ đầy đủ: [`hoc-tu-arena-open-source.md`](docs/00-framework/hoc-tu-arena-open-source.md).
>
> **Đọc mức độ chắc chắn trước khi ký:** `node scripts/decide_gate.mjs docs/gates/P05-signoff.md`
> — hỏi Gemini Decisions API xem tài liệu có chỗ nào chưa chắc. Nó **không** ký hộ, **không** chạy
> trong CI, và **chưa được thử với API thật**: [ADR-0029](docs/08-adr/ADR-0029-gemini-decisions-api-cho-gate.md).
>
> **Cái gì còn mở:** `node scripts/open_questions.mjs` — đọc PRD §11, in 11 mục chưa đóng và
> sinh câu hỏi đóng cho từng mục. Hiện **Q-01** (ai là PO) và **Q-06** (giấy phép game VN) đang
> `BLOCKING`: [ADR-0030](docs/08-adr/ADR-0030-proactive-co-creator-cho-muc-con-mo.md).
>
> **Xem được từ sản phẩm:** tab **"Câu hỏi mở"** trên `https://game9k.vercel.app/portal` hiển thị đúng 11 mục đó.
> Nó **chỉ đọc** — không câu trả lời nào được ghi hộ, đóng một mục vẫn là việc của người chịu trách nhiệm
> ghi trong PRD: [ADR-0031](docs/08-adr/ADR-0031-portal-hien-thi-cau-hoi-mo.md).
>
> **Chơi thử:** Playground có hai game đua khủng long — bản **nội bộ** (tất định theo seed, kiểm lại được)
> và bản **LIVE demo** nhúng từ project ngoài `Game9K-Starter-Kit` (không chép mã, không nối live thật):
> [ADR-0032](docs/08-adr/ADR-0032-nhung-game-ngoai-vao-playground.md).

> **Trước khi sửa bất kỳ con số nào, đọc [`AGENTS.md`](AGENTS.md)** — ba luật cứng (số liệu có
> nguồn, không sửa PDF tay, khai báo khoảng trống) và luật thứ tư *grep trước khi khẳng định*,
> thêm sau tám lần vi phạm định danh.

## 2. Bản đồ tài liệu (AI-Agile Framework · P01 → P06)

Tài liệu là **living docs**: mỗi gate là một PR, mỗi quyết định là một ADR. AI sinh artifact, con người ký gate.

| Gate | Phase | Artifact chính | Owner sign-off | Trạng thái |
|---|---|---|---|---|
| **P01** | Requirement Intelligence | [`docs/01-requirements/PRD-game9k.md`](docs/01-requirements/PRD-game9k.md) · [personas](docs/01-requirements/personas-jtbd.md) · [backlog](docs/01-requirements/backlog.md) · [BDD](docs/01-requirements/bdd/) | Product Owner | 🟡 AI-COMPLETE · chờ ký |
| **P02** | Frontend UX Agreement | [`docs/02-ux/`](docs/02-ux/) · [IA](docs/02-ux/information-architecture.md) · [user flows](docs/02-ux/user-flows.md) · [screen specs](docs/02-ux/screen-specs.md) · [prototype](prototype/index.html) | PO + Lead Designer | 🟡 AI-COMPLETE · chờ ký |
| **P03** | API Contract & Data Model First | [`docs/03-api/openapi.yaml`](docs/03-api/openapi.yaml) · [conventions](docs/03-api/api-conventions.md) · [ERD](docs/04-data/erd.md) · [`schema.sql`](docs/04-data/schema.sql) | Tech Lead + Architect | 🟡 AI-COMPLETE · chờ ký |
| **P04** | Backend Build | [`docs/07-delivery/roadmap.md`](docs/07-delivery/roadmap.md) + [`programs/`](programs/README.md) (Anchor workspace, spec-only) | Dev Lead | ⚪ Not started (S6) |
| **P05** | NFR & Well-Architected Review | [`docs/06-nfr/`](docs/06-nfr/) · [NFR spec](docs/06-nfr/nfr-spec.md) · [WAF gap](docs/06-nfr/waf-review.md) · [STRIDE](docs/06-nfr/threat-model.md) | Principal Architect + Security | 🟡 AI-COMPLETE · chờ ký |
| **P06** | Cloud Deployment | [`docs/07-delivery/ci-cd.md`](docs/07-delivery/ci-cd.md) · [observability](docs/07-delivery/observability.md) · [runbook](docs/07-delivery/runbook.md) · [test strategy](docs/07-delivery/test-strategy.md) | Release Manager + PO | 🟡 AI-COMPLETE · chờ ký |

**Tài liệu kiến trúc (C4)**: [`c4-model.md`](docs/10-architecture/c4-model.md) — Context L1, Container L2, Component L3, Code L4 + [deploy view](docs/10-architecture/deployment.md) + [dynamic views](docs/10-architecture/dynamic-views.md) (6 luồng có thứ tự gọi, timeout, điểm fail).

**Demo chạy thật (M11)**: [`demo/docsend/`](demo/docsend/README.md) — hồ sơ dự án kiểu DocSend: upload PDF, duyệt, link `public`/`email`/`private`, watermark theo phiên, kill switch, truy vết nguồn rò rỉ. **Zero-dependency**, 51 test.

**Portal đóng góp mở + Playground**: [`docs/portal/`](docs/portal/README.md) · [`portal/`](portal/) — cửa cho dev ngoài, AI agent và đối tác nộp/nhận việc. 5 vai trò, **Project Owner là chốt chặn cuối ở mọi đường đi**, AI **không bao giờ** duyệt/ký/merge (kiểm ở tầng hàm, không phải ẩn nút). Checklist 6 cổng đọc thẳng từ framework §4 và được CI đối chiếu từng chữ. Playground chỉ để đo tiến độ — **không phải sản phẩm**. Zero-dependency, 168 test + 39 kiểm tra DOM thật.

**Tài liệu gọi vốn**: [`docs/11-whitepaper/whitepaper-vi.md`](docs/11-whitepaper/whitepaper-vi.md) — white paper có 5W1H, SWOT/TOWS, kinh tế đơn vị, và mục *"điều chúng tôi KHÔNG hứa"*.

**Tài liệu open-source**: [`docs/10-opensource/`](docs/10-opensource/README.md) — audit 23 repo (stars/license/archived thật từ GitHub API), quyết định dùng/đọc/không-dùng. Kèm [`scripts/audit-opensource.sh`](scripts/audit-opensource.sh) để kiểm lại mỗi quý.

Phụ lục bắt buộc cho Solana: [`docs/05-contracts/`](docs/05-contracts/) (kiến trúc program, PDA graph, tokenomics, threat model on-chain), [`docs/09-tokenomics/`](docs/09-tokenomics/) (thiết kế chống bot/xả) và [`docs/08-adr/`](docs/08-adr/) (**19 ADR** nền tảng).

**Bảng ký gate (HITL — bắt buộc trước khi coi phase là xong):** [`docs/gates/`](docs/gates/README.md) · [P01](docs/gates/P01-signoff.md) · [P02](docs/gates/P02-signoff.md) · [P03](docs/gates/P03-signoff.md) · [P04](docs/gates/P04-signoff.md) · [P05](docs/gates/P05-signoff.md) · [P06](docs/gates/P06-signoff.md)

> Quy ước trạng thái: ⚪ chưa có · 🟡 AI sinh xong, **chưa được người ký** · 🟢 đã ký (có commit hash trong file `.signoff.md`) · 🔴 bị reject.
> AI **không bao giờ** tự chuyển gate sang 🟢.

---

## 3. Kiến trúc trong một trang

```
                     ┌──────────────────────────── Player (web / mini-app) ───────────────────────────┐
                     │  Portal SPA (Next.js) · Game runtime iframe · Game9K SDK (Poki-compatible)   │
                     └───────────────┬───────────────────────────────────────────┬────────────────────┘
                                     │ REST /v1 + SSE                            │ telemetry (batched, signed)
┌────────────────────────────────────▼───────────────────┐        ┌──────────▼──────────────────────┐
│  API Gateway (NestJS) — auth SIWS, rate limit, idem     │        │  Ingest edge (WAF, 5KB batched) │
│  Game Registry · Ratings · Launchpad BFF · Rewards      │        │  → Redis Streams → worker       │
└──────┬──────────────┬───────────────┬───────────────────┘        └──────────┬──────────────────────┘
       │              │               │                                       │
┌──────▼─────┐ ┌──────▼──────┐ ┌──────▼─────────┐                  ┌──────────▼──────────┐
│ PostgreSQL │ │ Valkey      │ │ ClickHouse     │◄─────────────────│ Risk Engine (Py)    │
│ (OLTP)     │ │ (cache/strm)│ │ (OLAP events)  │                  │ PoPW + anomaly      │
└──────┬─────┘ └─────────────┘ └────────────────┘                  └──────────┬──────────┘
       │                                                                      │
┌──────▼───────────────────────── Solana ──────────────────────────────────────▼──────────┐
│  game9k_registry · game9k_curve · game9k_escrow · game9k_rewards   (4 programs)   │
│ (Anchor 0.32.x)        + SPL Token-2022 (transfer hook + permanent delegate cho vesting)   │
└─────────────────────────────────────────┬──────────────────────────────────────────────┘
                                          │ Geyser/Yellowstone
                                   ┌──────▼───────┐
                                   │  Indexer     │ → Postgres read models, webhooks
                                   └──────────────┘
```

Chi tiết: [kiến trúc hệ thống](docs/06-nfr/nfr-spec.md#1-kiến-trúc-tham-chiếu) · [C4 container](docs/02-ux/information-architecture.md#0-sơ-đồ-ngữ-cảnh-c4-level-1) · [PDA graph](docs/05-contracts/overview.md#3-pda-graph).

---

## 4. Cấu trúc repo

```
docs/                     Living documentation (nguồn sự thật duy nhất)
  00-framework/           Cách Game9K vận hành theo AI-Agile
  01-requirements/        P01 — PRD, personas, backlog, BDD features
  02-ux/                  P02 — IA, user flows, screen specs, design system
  03-api/                 P03 — OpenAPI 3.1, conventions, event contracts
  04-data/                P03 — schema.sql, ERD, DBML, data dictionary
  05-contracts/           Solana design: program map, tokenomics, account layouts
  06-nfr/                 P05 — NFR, WAF gap report, STRIDE threat model
  07-delivery/            P06 — roadmap, CI/CD, observability, runbook, test strategy
  08-adr/                 Architecture Decision Records (ADR-0001 … ADR-0019)
  09-tokenomics/          Thiết kế chống bot / chống xả (anti-abuse design)
  10-architecture/        **C4 model L1–L4**, deploy view, dynamic views
  10-opensource/          Audit open-source: dùng gì, đọc gì, không đụng gì
  11-whitepaper/          **White paper gọi vốn**: 5W1H, SWOT/TOWS, kinh tế đơn vị
  gates/                  HITL sign-off P01 … P06 (file để người ký, AI không tự ký)
  portal/                 Portal đóng góp mở: quyền, cổng Owner, tích hợp GitHub
prototype/                P02 clickable prototype (static, no build step)
portal/                   Portal + playground (zero-dep Node, SQLite)
demo/docsend/             Demo M11 chạy thật (zero-dep Node, 51 test)
programs/                 Anchor workspace (spec-only; code bắt đầu sprint S6)
sim/                      Mô phỏng tokenomics + differential test (khoá tham số curve)
scripts/                  Fitness-function checks (links, BDD, ADR, gates, traceability)
.github/workflows/        CI: docs, api-contract, economics, solana-programs, security
```

---

## 5. Chạy & kiểm tra (Definition of Done của docs)

```bash
# 1) Prototype P02 (không cần build)
python3 -m http.server 4173 -d prototype      # http://localhost:4173

# 2) Validate OpenAPI 3.1 (bắt buộc pass trước khi ký P03)
npx @redocly/cli lint docs/03-api/openapi.yaml

# 3) Validate PostgreSQL DDL
psql -v ON_ERROR_STOP=1 -f docs/04-data/schema.sql postgres://localhost/game9k_dev

# 4) Anchor build + test (P04)
anchor build && anchor test

# 5) Vẽ ERD
npx dbml2sql docs/04-data/game9k.dbml --postgres > /tmp/erd-check.sql

# 6) Mô phỏng kinh tế + differential test (bắt buộc khi đổi tham số curve)
python3 sim/tokenomics_sim.py --check      # S1–S9 assertions
python3 sim/differential_curve_test.py     # 1.000 kịch bản: không arbitrage

# 7) Fitness function của docs (chạy local, y như CI)
for s in scripts/check_*.py; do python3 "$s" || break; done
```

Mỗi fitness function mã hoá một luật, không phải "nice to have":

| Check | Bắt được lỗi gì |
|---|---|
| [`check_links.py`](scripts/check_links.py) | Link nội bộ trỏ file không tồn tại |
| [`check_doc_refs.py`](scripts/check_doc_refs.py) | **Định danh được dẫn nhưng không tồn tại** — `ADR-NNNN`, `REQ-*`, `NFR-*`, đường dẫn `docs/`+`scripts/`, mục `llms.txt`, tài liệu mồ côi. `check_links.py` chỉ kiểm link Markdown có đích là tệp, nên bỏ sót `FR-POP-01`, `d̄_act`, `docs/17`, `§54` |
| [`check_anchors.py`](scripts/check_anchors.py) | Link đúng file nhưng `#mục` không tồn tại |
| [`check_bdd.py`](scripts/check_bdd.py) | 79 kịch bản BDD không có ID / ID trùng / không được truy vết |
| [`check_req_mapping.py`](scripts/check_req_mapping.py) | REQ trong PRD không map sang story nào (yêu cầu mồ côi) |
| [`check_sprint_allocation.py`](scripts/check_sprint_allocation.py) | Story không nằm trong sprint nào, hoặc điểm lệch backlog |
| [`check_traceability.py`](scripts/check_traceability.py) | Screen không có endpoint, hoặc operationId mồ côi |
| [`check_dbml_parity.py`](scripts/check_dbml_parity.py) | `schema.sql` và `game9k.dbml` lệch bảng |
| [`check_adr_refs.py`](scripts/check_adr_refs.py) | ADR tồn tại mà không tài liệu nào dẫn (quyết định chết) |
| [`check_gates.py`](scripts/check_gates.py) | Gate thiếu cấu trúc, hoặc **AI đã tự ký** gate |
| [`check_prototype.mjs`](scripts/check_prototype.mjs) | Prototype không render, `data-go` sai, button ném lỗi, request ra ngoài |

CI chạy đúng các bước trên (`.github/workflows/docs.yml`, `api.yml`, `sim.yml`, `security.yml`);
docs sai schema/lint/link ⇒ **không merge** (fitness function).

---

## 6. Đọc nhanh trong 10 phút

1. [PRD §3 Cơ chế cốt lõi](docs/01-requirements/PRD-game9k.md#3-cơ-chế-cốt-lõi-4-vòng-lặp) — 4 vòng lặp: Play → Rate → Fund → Grow.
2. [Chống bot & chống xả](docs/09-tokenomics/anti-abuse-design.md) — trả lời trực tiếp yêu cầu "chống bot đầu cơ sớm rồi xả lên đầu game thủ".
3. [Version Bond curve](docs/05-contracts/tokenomics.md) — tham số curve, phí, vesting-theo-play.
4. [Roadmap 12 sprint](docs/07-delivery/roadmap.md) — triển khai từng module.
5. [Gate sign-off P01–P06](docs/gates/README.md) — cái gì cần con người ký, và điều kiện để pass.
6. [C4 model](docs/10-architecture/c4-model.md) — kiến trúc 4 tầng nếu bạn là dev mới.
7. [Open-source audit](docs/10-opensource/README.md) — vì sao không fork portal nào.
8. [White paper](docs/11-whitepaper/whitepaper-vi.md) — bản dành cho nhà đầu tư (SWOT, 5W1H).

---

---

## 7. Quyết định đang chờ (blocking)

| # | Quyết định | Chặn cái gì | ADR |
|---|---|---|---|
| 1 | Ai là Product Owner | Không ai ký được gate P01 | — |
| 2 | Giấy phép game tại VN | GA | [ADR-0011](docs/08-adr/ADR-0011-legal-posture.md) |
| 3 | **Redis 8 → Valkey, MinIO → R2** | Sprint S1 (dựng hạ tầng) | [ADR-0016](docs/08-adr/ADR-0016-license-compliance.md) |
| 4 | **Anchor 0.30.1 → 0.32.x** | Sprint S6 (code on-chain đầu tiên) | [ADR-0017](docs/08-adr/ADR-0017-anchor-version.md) |
| 5 | AGPL `yellowstone-grpc` (G-18) | Sprint S7 (indexer) | [ADR-0016](docs/08-adr/ADR-0016-license-compliance.md) |

*Game9K · PRD v1.0 · soạn theo AI-Agile-Framework (Gotik Consulting) · 2026-11*
