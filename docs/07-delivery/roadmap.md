# Roadmap triển khai — 12 sprint (24 tuần)

> Mục tiêu: từ repo trống tới **GA Phase 1** (launchpad thật, permissioned) trong 24 tuần, với 4 gate HITL cứng.
> Nguyên tắc: **mỗi module phải chạy được end-to-end một mình**, không có "big bang integration".

---

## 1. Nguyên tắc lập lịch

1. **Không bắt đầu S(n+1) khi gate của S(n) chưa ký.** Delay gate là tín hiệu, không phải trở ngại.
2. **Mỗi sprint có 1 "vertical slice" chạy được**: FE + API + DB + test. Không có sprint "chỉ làm backend".
3. **On-chain bắt đầu từ S6**, sau khi P02 + P03 được ký cho module launchpad. Không viết code tiền trước khi UX + API + data model được duyệt.
4. **20% capacity dự phòng** cho audit findings và sự cố. Roadmap không có buffer là roadmap sẽ trượt.

---

## 2. Timeline tổng

```
S0   ── [Gate P01] [Gate P02]  kickoff, prototype, ADR, repo skeleton
S1-S2 ── Foundation + Registry             ── [Gate P03 core]
S3-S4 ── Play runtime + Proof-of-Play + Arena ── [Gate P03 play]
S5   ── Discovery + Moderation v1 + merkle  ── [Gate P05 off-chain]
S6-S7 ── Curve program + escrow + indexer   ── [Audit #1]
S8   ── Graduation, refund, season engine   ── [Gate P05 on-chain]
S9-S10 ── Claim, payout, transparency, sybil v2
S11  ── Hardening, load test, pen-test, audit remediation ── [Gate P06]
S12  ── Buffer + GA Phase 1                          ── [Go-live]
```

---

## 3. Chi tiết từng sprint

### S0 · Kickoff & Design (2 tuần)
| Việc | Output | Gate |
|---|---|---|
| Review PRD, chốt Open Questions Q-01..Q-07 | PRD v1.1, signoff P01 | **P01 ✅** |
| Prototype 6 luồng, usability test với 5 người | `prototype/` + report | **P02 ✅** |
| ADR-0001..0008 | `docs/08-adr/` | — |
| Repo skeleton: monorepo, CI, lint | `.github/workflows/` | — |
| Chốt legal posture (Q-06) | Legal memo | block GA |

**Rủi ro chính:** Q-01 (ai là PO) và Q-06 (giấy phép) chưa đóng ⇒ dừng ở đây. Đây là **hard stop**.

### S1 · Foundation (2 tuần)
| Story | Ghi chú |
|---|---|
| MP-101, 102, 103, 104 — guest + SIWS + upgrade | Đường auth là đường tiền; viết test trước |
| MP-105 — i18n vi/en | ICU messages, không hardcode |
| MP-106, 107, 108 — flags, idempotency, audit log | Audit là append-only từ ngày 1, không retrofit |

**Definition of Done:** đăng nhập được bằng Phantom (devnet), guest chơi được 1 game giả, audit log có ≥ 20 entry từ test.

### S2 · Registry & Publish (2 tuần)
MP-201..204 (studio, game, version, compliance check), MP-501, 502 (discovery cơ bản).
**Output:** studio có thể tạo game + version + chạy 6 check; portal hiển thị grid.
**Gate P03 core:** OpenAPI core + DDL core được ký.

### S3 · Play runtime & Telemetry (2 tuần)
MP-301..304, MP-205, MP-209.
**Output:** game chạy trong iframe sandbox, SDK gửi batch đã ký, server tính phút.
**Đo:** LCP < 2.5s trên Moto G4 profile.

### S4 · Arena & Risk v1 (2 tuần)
MP-401..404, MP-305, MP-306.
**Output:** rating có trọng số; brigading detection chạy trên dữ liệu seed; PoPW v1.
**Gate P03 play:** API play + rating được ký.

### S5 · Discovery, Moderation, Merkle (2 tuần)
MP-503..505, MP-801..803, MP-407, MP-408.
**Output:** muối merkle root publish hourly (devnet), moderation queue hoạt động, transparency report skeleton.
**Gate P05 off-chain:** NFR + WAF + STRIDE cho off-chain được ký.

**M11 · Hồ sơ dự án** bắt đầu ở đây: `MP-1001` (tạo hồ sơ + upload PDF) dùng lại hạ tầng upload của module publish, nên xếp cùng sprint với Registry/Publish để không phải dựng storage hai lần.

### S6 · Curve program (2 tuần)
MP-601, 602, 605, 606.
**Output:** `metapump_curve` trên devnet: `register_launch`, `buy`, `sell` với play-gate + epoch cap; Trident fuzz bắt đầu.
**Chú ý:** đây là sprint rủi ro cao nhất; nếu trượt, dời GA chứ không cắt test.

### S7 · Escrow, graduation, indexer (2 tuần)
MP-607, 608, 611, 210.
**Output:** graduation → escrow; indexer đọc Geyser vào read model; đối soát chain↔DB.
**Audit #1** (internal review + bắt đầu external).

### S8 · Refund, creator console, season (2 tuần)
MP-609, 610, 208, 701, 702.
**Output:** refund path hoạt động end-to-end; creator thấy escrow + analytics; season engine chạy.
**Gate P05 on-chain:** audit findings Critical/High đã đóng.

### S9 · Claims, payouts, transparency (2 tuần)
MP-703..706, 805, 901, 902.
**Output:** claim gộp nhiều kỳ; payout USDC; public API minh bạch.
**Alert bổ sung** (WAF gap G-02, G-03).

### S10 · Sybil v2, disputes, A/B, analytics (2 tuần)
MP-707, 804, 207, 903 + WAF fixes G-01, G-05, G-09, G-11, G-12, G-16.
**Output:** identity clustering v2; dispute flow; A/B với CI; analytics theo version.

### S10 · Sybil v2, disputes, A/B & dossier

**M11 phần hai:** `MP-1004..1007` — watermark + link có kiểm soát + truy vết. Đặt ở S10 vì phụ thuộc: (a) hệ thống role đã ổn định từ S9, (b) audit log + moderator console đã có từ S5, (c) chưa cần cho GA nếu GA chỉ mở hồ sơ công khai.

### S11 · Hardening & audit remediation (2 tuần)
MP-904, 905, 806..808 + **pen-test độc lập** + **audit #2** + bug bounty launch.
**Gate P06:** staging 24h synthetic, rollback drill, docs complete.

### S12 · GA Phase 1 (2 tuần, có buffer)
- Launch với 20 studio đã chọn (permissioned).
- On-call luân phiên, daily review metrics.
- Backlog tiếp: MP-W7 (force graduate), MP-506 (collections).

---

## 3b. Phân bổ story → sprint (đầy đủ, 73/73)

Bảng này là **nguồn sự thật** cho việc "story nào rơi vào sprint nào". CI (`scripts/check_sprint_allocation.py`)
fail nếu một story không được phân bổ, hoặc tổng điểm lệch so với backlog.

| Sprint | Chủ đề | Story | Số story | Điểm |
|---|---|---|---|---|
| **S0** | Kickoff & Design | — | 0 | 0 |
| **S1** | Foundation | MP-101, MP-103, MP-104, MP-105, MP-106, MP-107, MP-108 | 7 | 16 |
| **S2** | Registry & Publish | MP-201, MP-202, MP-203, MP-501, MP-502, MP-503, MP-505, MP-506 | 8 | 23 |
| **S3** | Publish pipeline & Play runtime | MP-204, MP-205, MP-208, MP-301, MP-302, MP-303, MP-504 | 7 | 31 |
| **S4** | Telemetry, Proof-of-Play & Arena v1 | MP-102, MP-304, MP-305, MP-306, MP-307, MP-401, MP-402 | 7 | 27 |
| **S5** | Ranking, Moderation & Merkle | MP-308, MP-309, MP-403, MP-404, MP-405, MP-406, MP-407, MP-408, MP-801, MP-802, MP-803, MP-1001 | 12 | 41 |
| **S6** | Curve program | MP-601, MP-602, MP-605, MP-606 | 4 | 21 |
| **S7** | Escrow, graduation & indexer | MP-206, MP-603, MP-604, MP-607, MP-608, MP-610, MP-611, MP-211 | 8 | 33 |
| **S8** | Rewards, season & creator console | MP-609, MP-701, MP-702, MP-703 | 4 | 16 |
| **S9** | Claims, payouts & transparency | MP-704, MP-705, MP-706, MP-805, MP-807, MP-808, MP-901, MP-902, MP-903, MP-1002, MP-1003 | 11 | 42 |
| **S10** | Sybil v2, disputes, A/B & dossier | MP-207, MP-209, MP-210, MP-707, MP-804, MP-806, MP-904, MP-905, MP-1004, MP-1005, MP-1006, MP-1007 | 12 | 40 |
| **S11** | Hardening & audit remediation | — | 0 | 0 |
| **S12** | GA Phase 1 | — | 0 | 0 |
| **Tổng** | | | **80** | **290** |

**Đọc bảng này thế nào:**

- **S0** không có story code — chỉ gate P01/P02, prototype, ADR, repo skeleton. Nếu S0 trượt gate, dời toàn bộ timeline, không dồn việc.
- **S6–S7** nặng nhất về rủi ro (on-chain). Hai sprint này không nhận thêm story từ nơi khác.
- **S11** chỉ có hardening + audit remediation. Story mới **không** được thêm vào S11; nếu S6–S10 trượt, dùng S12 buffer.
- Mỗi story **phải** hoàn thành trong đúng sprint đã ghi; chuyển story giữa sprint phải ghi lý do vào sprint review.

---

## 4. Team & capacity

| Vai trò | Số người | Ghi chú |
|---|---|---|
| Tech lead / Architect | 1 | Sở hữu gate P03/P05 |
| Backend (NestJS) | 2 | |
| Frontend (Next.js) | 2 | 1 senior về animation/performance |
| Solana (Rust/Anchor) | 2 | **Bắt buộc có kinh nghiệm mainnet đã ship** |
| Data/ML (Risk Engine) | 1 | Python, graph, anomaly |
| SRE/Platform | 1 | Terraform, observability |
| Product Owner | 1 | Không kiêm nhiệm |
| Designer | 1 (0.5 FTE) | P02 heavy, sau đó 0.5 |
| Trust/Moderation | 1 | Từ S5 |
| Compliance/Legal | 0.3 FTE | Từ S0 |

**Tổng ~11 người.** Backlog hiện có **290 điểm** (80 story, E1–E10) trong 12 sprint ⇒ ≈ **24 điểm/sprint**.
Capacity thực tế ước tính 26–30 điểm/sprint (11 người, trừ PO/compliance) ⇒ **buffer ~15–25%**, dùng cho
audit remediation (S11) và các mục `Could`. Nếu velocity tụt dưới 22 điểm/sprint 2 sprint liên tiếp,
cắt theo thứ tự: REQ-M11-013 → REQ-M4-010 → MP-W1…W7 → MP-209/MP-210 (P2 reporting) trước khi cắt test/audit.

**Nếu chỉ có 6 người:** bỏ MP-W1..W7 hoàn toàn, dời GA Phase 1 sang tháng 8, giữ nguyên gate. Không cắt test/audit.

---

## 5. Phụ thuộc & critical path

```
P01 signoff ─▶ P02 signoff ─▶ P03 core ─▶ S6 (curve) ─▶ Audit#1 ─▶ S8 ─▶ Audit#2 ─▶ GA
                    │                              ▲
                    └─▶ Legal Q-06 ────────────────┘  (block: không được launch ở VN nếu chưa rõ)
```

| Phụ thuộc | Loại | Ảnh hưởng nếu trễ |
|---|---|---|
| Legal opinion (Q-06) | **hard** | Không mở launchpad ở VN |
| Audit slot (đặt trước 8 tuần) | hard | Trượt 4+ tuần |
| Studio pilot (20 studio) | soft | Ít nội dung ngày GA |
| RPC/Geyser provider | soft | Indexer chậm |
| Apple/Google policy | không áp dụng (web-only) | — |

---

## 6. Định nghĩa GA Phase 1

| Điều kiện | Ngưỡng |
|---|---|
| Audit | 0 Critical, 0 High mở |
| Pen-test | 0 High mở |
| Bug bounty | live ≥ 14 ngày, không có finding Critical |
| Load test | 2× traffic dự kiến pass |
| Rollback drill | ≤ 15 phút, có log |
| Staging soak | ≥ 24h, SLO xanh |
| Legal | opinion cho cơ chế bond; geo-fence hoạt động |
| Content | ≥ 20 studio, ≥ 40 game live |
| On-call | 2 tuần shadow trước GA |

---

## 7. Sau GA (Phase 2 → 3)

| Phase | Điều kiện vào | Nội dung |
|---|---|---|
| **Phase 2** (mở quyền launch) | 3 tháng vận hành không sự cố; contribution margin > 0 | Studio tier Bronze được launch; force-graduate; collections; self-host bundle |
| **Phase 3** (mở rộng) | 6 tháng; > 250k VPH/tuần | Multi-region; AMM riêng; SDK cho Unity/Godot chính thức; mở SEA |
| Phase 4 (nếu có) | — | DAO cho treasury allocation, tournament mode, creator marketplace |

---

## 8. Công cụ PM — ba lệnh, một nguồn

> Quyết định ở [ADR-0020](../08-adr/ADR-0020-backlog-single-source.md). `backlog.md` là nguồn duy nhất; GitHub Issues và portal là **bản chiếu một chiều**.

| Việc cần làm | Lệnh |
|---|---|
| Sửa/ thêm story | Sửa `docs/01-requirements/backlog.md` §2 (bảng 8 cột) và `roadmap.md` §3b |
| Cập nhật portal | `node scripts/build_backlog_manifest.mjs` |
| Đẩy lên GitHub Issues | `node scripts/sync_backlog_issues.mjs` (thêm `--dry-run` để xem trước) |
| Kiểm mọi thứ khớp | `python3 scripts/check_backlog_sync.py` |
| Xem hạn ký cổng | `python3 scripts/check_gate_deadlines.py` |

**Sync làm gì và không làm gì**

| Làm | Không làm |
|---|---|
| Tạo issue còn thiếu, tiêu đề `[MP-xxx] <user story>` | Không sửa `backlog.md` (một chiều) |
| Cập nhật title/body/label khi backlog đổi | Không đóng issue khi story bị xoá — chỉ cảnh báo |
| Tạo label còn thiếu (`epic:`, `module:`, `moscow:`, `points:`, `sprint:`) | Không đụng issue không có marker `[MP-*]` |
| Chạy lại bao nhiêu lần cũng cho cùng kết quả | Không lưu bảng ánh xạ (tiêu đề tự mang khoá) |

**Trạng thái thật của công việc không nằm ở `backlog.md`.** Đang làm / đã xong / PR nào — ở GitHub (issue state, PR, project). Sync chỉ đẩy *định nghĩa* story, cố ý không đẩy trạng thái: nếu ghi ngược trạng thái vào `backlog.md` thì nó hết là nguồn chuẩn.

**Bug và việc nội bộ portal** dùng khoá `WK-*` trong `portal/lib/seed.mjs`, không dùng `MP-*` — chúng không phải story sản phẩm. Trước đây seed dùng `MP-1008`…`MP-1105` cho chúng, và 7 trong số đó **không tồn tại** trong backlog.
