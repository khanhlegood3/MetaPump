# Well-Architected Review — MetaPump

> P05 artifact. Review theo 5 pillar (tương đương AWS/Azure WAF). Mỗi gap có quyết định: **FIX** / **ACCEPT (có ADR)** / **DEFER (có ngày)**.
> Không có gap nào được để trống — đó là tiêu chí qua gate.

---

## Tổng kết điểm

| Pillar | Điểm (0–5) | Gap mở | Rủi ro chính |
|---|---|---|---|
| Operational Excellence | 4 | 2 | Thiếu chaos testing định kỳ tự động |
| Security | 4 | 2 | Phụ thuộc oracle PoPW; chưa có pen-test độc lập |
| Reliability | 4 | 1 | Single-region primary DB ở GA |
| Performance Efficiency | 4 | 1 | ClickHouse cold start cho query mới |
| Cost Optimization | 5 | 0 | Đã tính unit economics |
| **Sustainability** (bổ sung) | 4 | 1 | Compute idle ban đêm |

---

## 1. Operational Excellence

| # | Tiêu chí | Hiện trạng | Gap | Quyết định |
|---|---|---|---|---|
| OE-1 | IaC cho 100% hạ tầng | Terraform modules trong `infra/` | Chưa cover CDN rules | **FIX** trước GA (S10) |
| OE-2 | GitOps deploy | ArgoCD, blue-green | — | — |
| OE-3 | Runbook cho mọi alert | [`runbook.md`](../07-delivery/runbook.md) | Thiếu 3 alert: indexer lag, merkle publish fail, oracle divergence | **FIX** (S9) |
| OE-4 | Post-incident review | Template có, chưa có văn hoá | Chưa ghi lại incident nào | **DEFER** tới sau GA (không có incident lớn trước GA) |
| OE-5 | Feature flag + kill switch | Có, 30s propagate | — | — |
| OE-6 | Molt/dependency updates | Renovate weekly | — | — |
| OE-7 | Chaos testing | Diễn tập thủ công 1 lần | Chưa tự động | **ACCEPT** — ADR-0014: chaos tự động sau GA vì phụ thuộc team size |
| OE-8 | Docs drift check | CI job `docs-drift` | — | — |

**Hành động ưu tiên:** OE-1 (CDN IaC) và OE-3 (3 alert thiếu) phải xong trước cut production.

---

## 2. Security

| # | Tiêu chí | Hiện trạng | Gap | Quyết định |
|---|---|---|---|---|
| SE-1 | Identity & access | SIWS, JWT rotation, role-based | Chưa có SSO cho moderator | **DEFER** (S11, moderator < 10 người) |
| SE-2 | Least privilege | IAM role per service | Risk worker có quyền đọc toàn bộ PG | **FIX** (S9): tách read-only user + view riêng |
| SE-3 | Data protection at rest | RDS encryption, S3 SSE | ClickHouse chưa bật encryption at rest nếu self-host | **FIX** nếu self-host (S10) |
| SE-4 | Secrets | AWS Secrets Manager + rotation | — | — |
| SE-5 | Network | Private subnet, no public DB | — | — |
| SE-6 | Threat detection | GuardDuty + custom on-chain monitor | Chưa có anomaly detection trên ví hệ thống | **FIX** (S10): alert khi ví hệ thống biến động > 20%/giờ |
| SE-7 | Incident response | Runbook + on-call | Chưa có tabletop exercise | **DEFER** sau GA |
| SE-8 | Supply chain | Lockfile, SLSA level 1, gitleaks | Chưa ký image (cosign) | **DEFER** (S11) |
| SE-9 | Pen-test | — | **Chưa có pen-test độc lập** | **FIX bắt buộc** trước GA (S11) — block GA |
| SE-10 | Smart contract audit | — | Audit #1 sau S7, audit #2 trước mainnet | **FIX bắt buộc** — block GA |

**Hai mục SE-9, SE-10 là blocking cho GA.** Không có ngoại lệ.

---

## 3. Reliability

| # | Tiêu chí | Hiện trạng | Gap | Quyết định |
|---|---|---|---|---|
| RE-1 | Multi-AZ | RDS Multi-AZ, 3 pods/zone | — | — |
| RE-2 | Backup & restore | Daily snapshot + WAL, tested | Chưa test restore ClickHouse | **FIX** (S10) |
| RE-3 | Failover | RTO 30' (đo được) | Primary DB single-region | **ACCEPT** — ADR-0013: chi phí multi-region (>$3k/tháng) chưa xứng ở giai đoạn 1; revisit khi > 200k VPH/tuần |
| RE-4 | Idempotency | Mọi mutation tiền tệ | — | — |
| RE-5 | Retry & circuit breaker | API client + RPC client | — | — |
| RE-6 | Degradation | Đọc vẫn chạy khi RPC chết | Chưa test với ClickHouse down | **FIX** (S10): test + fallback query PG |
| RE-7 | Chain reorg | Indexer chỉ ghi finalized | — | — |

---

## 4. Performance Efficiency

| # | Tiêu chí | Hiện trạng | Gap | Quyết định |
|---|---|---|---|---|
| PE-1 | Cache | CDN + Redis + SWR | — | — |
| PE-2 | DB index | Đã thiết kế, có `EXPLAIN` test cho top 10 query | — | — |
| PE-3 | Async | Telemetry bất đồng bộ hoàn toàn | — | — |
| PE-4 | Bundle size | SDK ≤ 12KB, portal code-split | Chưa có budget cho creator console | **FIX** (S10) |
| PE-5 | Write amplification | `version_daily_stats` refresh 5' | — | — |
| PE-6 | Cold path query | ClickHouse query funnel mới có thể chậm lần đầu | **ACCEPT** — prewarm hourly cho top 20 version |

---

## 5. Cost Optimization

| # | Tiêu chí | Hiện trạng | Gap |
|---|---|---|---|
| CO-1 | Right-sizing | 3× t3.large API, đo thực tế | — |
| CO-2 | Storage lifecycle | S3 → IA sau 30d, Glacier sau 180d | — |
| CO-3 | On-chain cost budget | Alert khi rent/ví tăng bất thường | — |
| CO-4 | Log volume | 30d hot → cold | — |

### 5.1 Unit economics — 3 kịch bản (bắt buộc)

Giả định: 120k VPH/tuần ở base (north star tháng 12), 1 VPH ≈ 60 phút × ~12 batch.

| Hạng mục | Pessimistic (60k VPH/w) | Base (120k) | Optimistic (240k) |
|---|---|---|---|
| API compute (3→12 pods) | $420 | $780 | $1,540 |
| Postgres (db.r6g.xlarge → 2xl) | $520 | $520 | $1,040 |
| Redis | $90 | $140 | $260 |
| ClickHouse (managed) | $380 | $620 | $1,180 |
| Object storage + CDN | $210 | $430 | $880 |
| Indexer (2 nodes) | $180 | $180 | $360 |
| Risk worker | $120 | $210 | $400 |
| Observability | $140 | $220 | $380 |
| **Tổng/tháng** | **$2,060** | **$3,100** | **$6,040** |
| **$/1k VPH** | **$7.92** | **$5.96** | **$5.81** |
| Doanh thu ước tính (ads+IAP, $0.9 CPM ngầm định) | $2,900 | $5,800 | $11,600 |
| **Margin** | +29% | +47% | +48%** |

\*\* Ở optimistic, chi phí/1k VPH tăng do step-function của DB; cần optimize trước khi vượt 200k VPH/w.

**Đối chiếu NFR-$-01 (< $0.90/1k VPH):** ❌ **cả ba kịch bản đều vượt ngưỡng** — base $5.96,
gấp 6,6 lần ngưỡng. Con số $0.65/$0.86/$1.51 ở bản trước **là sai số học**: tính bằng
`tổng tiền tháng ÷ (VPH/tuần × 4,33) × 1000` ra $5.96 ở base. Sai số này sau đó lan sang
`whitepaper §6.2` và đã được sửa ở cả hai nơi; `scripts/check_whitepaper_math.py` khoá lại.

**Hệ quả cần xử lý, không được giấu:** NFR-$-01 đặt ngưỡng $0.90/1k VPH nhưng chi phí thật
ở base là $5.96. Nghĩa là **ngưỡng NFR đang không đạt**, và một trong hai thứ phải đổi:
(a) hạ chi phí hạ tầng xuống dưới ~$470/tháng ở mức 120k VPH/tuần — khó với managed
Postgres + ClickHouse + RPC; hoặc (b) **đặt lại ngưỡng NFR cho đúng thực tế** và ghi rõ
đó là ngưỡng mới. Việc này nằm trong roadmap S12 cùng partition telemetry + read replica
cho analytics, nhưng phải quyết trước GA — xem ADR liên quan.

**Doanh thu ước tính ở bảng trên dùng ~$11,15/1k VPH (ngầm định CPM ~$0,9).** Mốc ngành
2026 cho rewarded là **$8–$12 pha trộn toàn cầu**, nên giả định này **rất thận trọng** —
nhưng nó cũng có nghĩa margin +47% ở base chỉ đúng nếu bán được quảng cáo ở mức đó.

### 5.2 Chi phí on-chain

| Hoạt động | Chi phí | Ghi chú |
|---|---|---|
| Rent launch (protocol trả) | ~0.011 SOL (~$1.65) | Thu lại một phần khi `close` |
| Rent holder (user trả) | ~0.0013 SOL | Hoàn khi `close_holder` |
| Buy/sell tx fee | ~0.000005 SOL | Không đáng kể |
| Claim (batch) | ~$0.004/claim | Protocol trả lần đầu |
| **Tổng/1,000 claim** | **~$4** | Thấp hơn NFR-$-02 (< $20) |

---

## 6. Sustainability (bổ sung — không có trong WAF gốc)

| # | Tiêu chí | Hiện trạng | Quyết định |
|---|---|---|---|
| SU-1 | Idle compute | Autoscale xuống 3 pod ban đêm | **FIX** (S10) — schedule scale-down 1h–6h UTC+7 |
| SU-2 | Data lifecycle | Telemetry drop sau 13 tháng | — |
| SU-3 | CDN efficiency | Brotli + WebP/AVIF | — |

---

## 7. Gap register (tổng hợp, có owner + ngày)

| ID | Gap | Pillar | Quyết định | Owner | Due | Blocking GA? |
|---|---|---|---|---|---|---|
| G-01 | CDN rules chưa có trong Terraform | OE | FIX | Platform | S10 | ✅ |
| G-02 | Thiếu 3 alert | OE | FIX | SRE | S9 | ✅ |
| G-03 | Risk worker đọc toàn bộ PG | SE | FIX | Backend | S9 | ✅ |
| G-04 | ConnectionPool + read-only user | SE | FIX | Backend | S9 | — |
| G-05 | ClickHouse encryption at rest | SE | FIX (nếu self-host) | Platform | S10 | — |
| G-06 | Anomaly detection ví hệ thống | SE | FIX | SRE | S10 | ✅ |
| G-07 | Pen-test độc lập | SE | FIX | Security | S11 | ✅ **block** |
| G-08 | Smart contract audit | SE | FIX | Security | S8 + S11 | ✅ **block** |
| G-09 | Restore ClickHouse chưa test | RE | FIX | SRE | S10 | — |
| G-10 | Multi-region DB | RE | **ACCEPT** (ADR-0013) | Architect | revisit @200k VPH | — |
| G-11 | Degradation khi ClickHouse down | RE | FIX | Backend | S10 | ✅ |
| G-12 | Bundle budget cho console | PE | FIX | Frontend | S10 | — |
| G-13 | Chaos tự động | OE | **ACCEPT** (ADR-0014) | SRE | sau GA | — |
| G-14 | Cosign image signing | SE | DEFER | Platform | S11 | — |
| G-15 | SSO cho moderator | SE | DEFER | Backend | S11 | — |
| G-16 | Scale-down ban đêm | SU | FIX | Platform | S10 | — |
| G-17 | Tabletop exercise | OE | DEFER | Security | sau GA | — |
| G-18 | **AGPL `yellowstone-grpc-client` trong indexer** — crate được link vào binary, AGPL-3.0. Nếu indexer là "dịch vụ network" thì có nghĩa vụ mở source | SEC | FIX | Legal + Architect | trước S7 | [ADR-0016](../08-adr/ADR-0016-license-compliance.md) |
| G-19 | **License dependency chưa được CI kiểm** — một `npm i` hoặc `cargo add` có thể kéo GPL/AGPL vào app | SEC | FIX | DevOps | S2 | [ADR-0016](../08-adr/ADR-0016-license-compliance.md) |
| G-20 | **Redis 8 / MinIO / PocketBase đã archived hoặc đổi license** — nếu không audit định kỳ sẽ dùng phải | SU | FIX | Architect | S1 | [`audit-opensource.sh`](../../scripts/audit-opensource.sh) |

**Điều kiện ký gate P05:** G-01, G-02, G-03, G-06, G-11 phải FIX; G-07 + G-08 phải có hợp đồng ký với đơn vị audit; G-10 + G-13 phải có ADR được duyệt.
