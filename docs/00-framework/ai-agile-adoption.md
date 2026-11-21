# MetaPump · Vận hành theo AI-Agile Framework

> Framework gốc: *AI-Agile Product Development Framework* — Principal Architect's Process Guide v1.0
> (AI-native · HITL-governed · Cloud-native · Frontend-first), 6 phase P01→P06.

Tài liệu này là **hiến pháp vận hành** của dự án MetaPump: nó nói *ai* sinh artifact, *ai* ký, *khi nào* được sang phase tiếp theo, và *cái gì* được coi là bằng chứng hoàn thành. Mọi tài liệu khác trong `docs/` phải tuân theo đây; nếu mâu thuẫn, file này thắng và phải mở ADR để sửa.

---

## 1. Bốn nguyên tắc, cụ thể hoá cho MetaPump

| Nguyên tắc framework | Cụ thể hoá ở MetaPump |
|---|---|
| **01 Frontend-First, Contract-Driven** | Không một dòng code backend nào cho một module trước khi [screen specs](../02-ux/screen-specs.md) được ký. OpenAPI **suy ra từ** màn hình đã ký, không phải từ trí tưởng tượng của backend. Mock server (Prism) chạy trong CI và là thứ frontend bind vào từ Day 1. |
| **02 AI Generates, Humans Approve** | AI viết PRD/OpenAPI/DDL/Anchor code. Con người **ký gate** bằng file `*.signoff.md` có commit hash + tên + ngày. Không có sign-off ⇒ không merge vào `main`, không deploy. |
| **03 Code is a Side-Effect** | Chuỗi suy dẫn bắt buộc: `Requirement → Screen → API → Data model → Code → Tests`. Mỗi lớp phải *truy vết được* về lớp trên. Test case ID mang prefix nguồn (`BDD-PLAY-014`), code mang tag module. |
| **04 GitHub is Single Source** | Backlog = GitHub Issues (mirror từ `backlog.md`), gate = PR, quyết định = ADR, telemetry của sprint = GitHub Projects. Không có quyết định nào sống ngoài repo (kể cả trong Slack/DM). Cơ chế mirror: `scripts/sync_backlog_issues.mjs` (một chiều, idempotent) + `scripts/check_backlog_sync.py` (CI đỏ khi lệch) — [ADR-0020](../08-adr/ADR-0020-backlog-single-source.md). |

**HITL Core Principle:** mỗi artifact AI sinh cần sign-off có cấu trúc trước khi gate tiến. Sign-off không phải "like" — nó là một checklist có thể fail (xem §4).

---

## 2. Mapping 6 phase → module MetaPump

| Phase | Artifact bàn giao | Module MetaPump được mở khoá | Thời gian mục tiêu |
|---|---|---|---|
| **P01** Requirement Intelligence | PRD, personas/JTBD, backlog MoSCoW, BDD scenarios | Toàn bộ scope | 1–2 ngày |
| **P02** Frontend UX Agreement | IA, user flows, screen specs, design tokens, prototype click được | M2, M4 (portal, rating UI) | 2–4 ngày |
| **P03** API Contract & Data Model | OpenAPI 3.1, ERD, DDL, event contracts | M1, M3, M5–M9 | 4–8 giờ/domain |
| **P04** Backend Build | API deploy được, integration tests, coverage ≥ 80% | M0–M10 | theo sprint |
| **P05** NFR & WAF Review | NFR spec, WAF gap report, STRIDE, ADR | Trước mọi cut production | 1 ngày/domain |
| **P06** Cloud Deployment | IaC, GitOps pipeline, dashboards, runbook | GA | 4–8 giờ IaC |

Với MetaPump, P01→P03 được chạy **một lần cho platform core** và **lặp lại theo từng module** (increment). Lý do: on-chain program (P04) phụ thuộc chặt vào tham số kinh tế — mà tham số kinh tế là yêu cầu sản phẩm, không phải chi tiết kỹ thuật. Xem [ADR-0001](../08-adr/ADR-0001-modular-phase-loop.md).

---

## 3. Chuỗi công cụ AI (toolchain) của MetaPump

| Phase | Primary AI | MCP / connector | Tool phụ | Ghi chú MetaPump |
|---|---|---|---|---|
| P01 | Claude (Projects, system prompt `docs/00-framework/prompts/p01-prd.md`) | GitHub Issues, Notion, Linear | — | System prompt yêu cầu AI **nêu giả định** thay vì hỏi vòng vo; mọi giả định nằm ở PRD §11 |
| P02 | Claude + v0/Stitch | Figma MCP | Vercel preview, GitHub PR, Chromatic | Prototype tĩnh trong `prototype/` là bản preview của gate P02 |
| P03 | Claude (spec gen) | Stoplight, Swagger | Prism, MSW, dbdiagram, Redocly CLI | OpenAPI lint + DDL parse là gate tự động |
| P04 | Claude Code | GitHub, SonarQube | Anchor 0.32.x, `solana-test-validator`, Trident (fuzzing) | Contract phải qua `anchor test` + fuzz trước khi review người |
| P05 | Claude (analysis) | Azure Advisor | arc42, C4/Structurizr, OWASP Threat Dragon | STRIDE cho cả off-chain **và** on-chain program |
| P06 | Claude (IaC gen) | GitHub Actions, ArgoCD | Terraform, Grafana, Prometheus, Tempo | Blue-green cho API; upgrade program qua Squads multisig |

Bổ sung riêng cho Solana (ngoài framework gốc) — vì on-chain code là **bất biến sau deploy**:

- **Simulation-first**: mọi thay đổi tham số curve phải kèm `tests/params/*.json` + mô phỏng Monte-Carlo (xem [tokenomics §7](../05-contracts/tokenomics.md#7-mô-phỏng--kiểm-chứng-tham-số)).
- **Audit gate**: P05 với program có tiền thật ⇒ bắt buộc third-party audit + bug bounty trước khi `set_authority` sang multisig.
- **Upgrade policy**: [ADR-0007](../08-adr/ADR-0007-program-upgrade-policy.md) — program immutable sau 90 ngày kể từ GA, trừ khẩn cấp qua multisig 4/7.

---

## 4. HITL gate: checklist có thể FAIL

Một gate chỉ được ký khi **tất cả** mục dưới đây pass. Gate owner có quyền reject kèm lý do; reject ⇒ AI sửa và mở PR lại (không "vá bằng comment").

### P01 — Requirement sign-off  (owner: Product Owner)
- [ ] Mỗi tính năng trong backlog truy vết được về ≥ 1 JTBD hoặc ≥ 1 mục tiêu OKR.
- [ ] 100% user story có acceptance criteria dạng BDD (`Given/When/Then`), ≥ 1 happy path + ≥ 1 negative path.
- [ ] Mọi ambiguity được liệt kê ở PRD §11 (Assumptions & Open Questions) **kèm người quyết**.
- [ ] MoSCoW đã chốt; không có mục "Must" nào thiếu estimate.
- [ ] Rủi ro pháp lý (token, revenue share, KYC) có owner và có phương án fallback.

### P02 — UX sign-off  (owner: PO + Lead Designer)
- [ ] Mọi screen trong IA có spec: layout, state (empty/loading/error/disabled), responsive, a11y.
- [ ] Click-through được toàn bộ 6 luồng chính trong `prototype/` (không dead link).
- [ ] Mọi CTA dẫn tới một API call hoặc một state transition có tên.
- [ ] Contrast ≥ WCAG AA, keyboard-only đi hết luồng play → rate → claim.
- [ ] Copy tiếng Việt + tiếng Anh đã có (i18n keys), không hardcode chuỗi.

### P03 — API + Data model sign-off  (owner: Tech Lead + Architect)
- [ ] `redocly lint` pass, 0 error; mọi endpoint có `operationId`, schema lỗi, ví dụ.
- [ ] Mọi màn hình P02 ánh xạ 1-1 tới endpoint (bảng traceability trong [api-conventions §7](../03-api/api-conventions.md)).
- [ ] DDL parse được trên PostgreSQL 16, mọi FK có index, mọi bảng có `created_at`.
- [ ] Mọi mutation có idempotency key **hoặc** chứng minh được là idempotent tự nhiên.
- [ ] Event contract (telemetry, indexer) có schema version + backwards-compat policy.

### P04 — Backend PR approval  (owner: Dev Lead)
- [ ] Coverage ≥ 80% dòng, ≥ 90% trên module tiền tệ (launchpad, rewards, payout).
- [ ] Không có secret trong diff (gitleaks pass).
- [ ] Anchor: `anchor test` + fuzz ≥ 10k runs trên instruction chuyển tiền; không panic path.
- [ ] AI review summary đính kèm PR (SonarQube + tự động diff-risk).

### P05 — Architecture review board  (owner: Principal Architect + Security Lead)
- [ ] STRIDE đầy đủ, mỗi threat có mitigation + test/alert tương ứng.
- [ ] WAF 5 pillar: mọi gap có quyết định "fix / accept (có ADR) / defer (có ngày)".
- [ ] Unit economics đã tính: cost/1k play hour, cost/1k claim, rent budget cho PDA.

### P06 — Go-live approval  (owner: Release Manager + PO)
- [ ] Staging chạy ≥ 24h với synthetic traffic; SLO dashboard xanh.
- [ ] Rollback đã diễn tập ≤ 15 phút (có video/log).
- [ ] Program authority đã chuyển multisig; runbook in-chain emergency có trong repo.

**SLA gate:** ≤ 24 giờ. Quá SLA ⇒ tự động escalate, không tự động approve.

### 4.1 Portal kiểm các mục này thay bạn

Checklist trên là **nguồn sự thật**. Cổng [portal](../../portal/) đọc thẳng nó và biến thành bảng bấm được cho người không đọc code:

| | |
|---|---|
| Mã nguồn | [`portal/lib/gates.mjs`](../../portal/lib/gates.mjs) |
| Ràng buộc | [`scripts/check_portal_gates.py`](../../scripts/check_portal_gates.py) — fail nếu lệch tài liệu một chữ, sai số mục, sai owner, sai SLA |
| Ai ký | Chỉ **Project Owner**. AI không bao giờ ký, kể cả khi mang vai trò maintainer |
| Ký khi nào | Chỉ khi **100%** mục đạt. Mục chưa chạy (`null`) **không** tính là đạt. Không có "ký tạm" |
| Ghi lại gì | Tên người ký + thời điểm + commit ref; mỗi cổng đúng một bản ghi |

Ba trạng thái mỗi mục — phân biệt được "chưa ai chạy" và "chạy và hỏng":

| Trạng thái | Nghĩa |
|---|---|
| `true` | Có bằng chứng chạy được (tên script hoặc ghi chú) |
| `false` | Đã chạy và hỏng |
| `null` | **Chưa ai chạy** |

Xem [docs/portal](../portal/README.md) để biết cách vận hành.

---

## 5. Nhịp Scrum AI-native (sprint 2 tuần)

| Sự kiện | AI làm gì | Người làm gì |
|---|---|---|
| Vision & OKR (hàng quý) | Phân tích thị trường, đề xuất OKR có số | Chốt OKR, chấp nhận/từ chối |
| Refinement (thứ 4) | Sinh story + BDD + estimate 3-point | Chấm lại estimate, cắt scope |
| Daily | Tổng hợp blocker từ PR/Issue | Quyết định ưu tiên |
| Sprint Review | Sinh demo script + metrics report | Ký increment |
| Retro | Phân tích cycle time, đề xuất 2 action | Chọn action, gán owner |

**Definition of Ready (DoR):** story có BDD, có screen ref (P02), có endpoint ref (P03), estimate, và không phụ thuộc mục đang `blocked`.
**Definition of Done (DoD):** code + test + docs cập nhật + telemetry + feature flag + runbook note + PR approved bởi ≥ 1 người.

---

## 6. Chỉ số đo chính quá trình (không chỉ đo sản phẩm)

| Metric | Target | Nguồn |
|---|---|---|
| Deployment frequency | ≥ 1 / sprint / service | GitHub Actions |
| Lead time for changes | < 2 ngày | PR open → prod |
| MTTR | < 1 giờ | PagerDuty/Grafana |
| Change failure rate | < 5% | rollback count |
| HITL gate SLA | < 24h | thời gian từ PR gate-ready → approved |
| Test coverage | ≥ 80% | SonarQube |
| **Doc freshness** | 0 file docs lệch schema/OpenAPI | CI job `docs-drift` |
| **AI rework rate** | < 25% PR bị reject vì lỗi requirement | label `rework:req` |

`docs-drift` là fitness function đặc thù của MetaPump: CI parse `schema.sql` + `openapi.yaml` rồi so với data dictionary; lệch ⇒ fail. Mục tiêu: living docs không bị mục.

---

## 7. Vì sao MetaPump phải là "frontend-first" nghiêm ngặt

Trong game portal, **80% rủi ro sản phẩm nằm ở màn hình**: một game card không đủ thông tin ⇒ player không click; một rating widget không giải thích được trọng số ⇒ player mất niềm tin; một curve chart không hiển thị phí ⇒ player thấy bị lừa. Những rủi ro này không thể phát hiện bằng review API.

Vì vậy: P02 phải xong **trước** P03 cho từng module, kể cả khi backend team rảnh. Thời gian backend "chờ" được bù bằng việc họ viết mock + contract test từ OpenAPI (P03 chạy song song P02 cho module kế tiếp — xem [roadmap](../07-delivery/roadmap.md#3-chi-tiết-từng-sprint)).
