# NFR Specification & Reference Architecture (P05)

> Gate owner: Principal Architect + Security Lead. Mỗi NFR phải **đo được** và có **cách kiểm** (test, dashboard, hoặc job). NFR không đo được là mong muốn, không phải yêu cầu.

---

## 1. Kiến trúc tham chiếu

```
┌──────────────────────────── Clients ─────────────────────────────┐
│  Portal (Next.js, RSC)   ·   Studio Console   ·   Trust Console   │
└───────┬─────────────────────────┬──────────────────────┬─────────┘
        │ HTTPS                   │ HTTPS                │ HTTPS
┌───────▼─────────────────────────▼──────────────────────▼─────────┐
│                     Edge: WAF · rate limit · CDN cache            │
└───────┬────────────────────────────────────────────┬─────────────┘
        │ REST /v1 (+SSE)                            │ /telemetry (5KB batches)
┌───────▼──────────────────────────────┐  ┌──────────▼─────────────┐
│ API (NestJS, HPA 3–20 pods)          │  │ Ingest edge (Node)      │
│  auth · registry · ratings · launch   │  │ verify sig · dedupe     │
│  BFF · moderation · payouts           │  │ → Redis Streams         │
└──┬────────┬──────────────┬────────────┘  └──────────┬─────────────┘
   │        │              │                          │
   │        │              │                   ┌──────▼──────────┐
   │        │              │                   │ Risk worker (Py)│
   │        │              │                   │ PoPW · sybil    │
   │        │              │                   └──┬───────────┬──┘
┌──▼─────┐ ┌▼──────────┐ ┌─▼──────────────┐      │           │
│ PG 16  │ │ Valkey 8  │ │ ClickHouse 24  │◄─────┘           │
│ primary│ │ cache/strm│ │ raw events     │                  │
│ + 2 RR │ └───────────┘ └────────────────┘                  │
└──┬─────┘                                                   │
   │              ┌────────────────────────────────────────────┐
   │              │ Scheduler (Temporal): season rollover,     │
   │              │ milestone check, merkle publish, reconcile  │
   │              └───────────────┬────────────────────────────┘
   │                              │
┌──▼──────────────────────────────▼──────────────────────────────┐
│ Indexer (Rust, Yellowstone gRPC) → read models + webhooks       │
└──────────────────────────────┬─────────────────────────────────┘
                               │
                    ┌──────────▼──────────┐
                    │ Solana: 4 programs  │
                    └─────────────────────┘
```

**Quyết định kiến trúc đáng chú ý:**
1. **Ingest tách khỏi API.** Telemetry là 90% traffic; nếu chung pod, một đợt bot sẽ làm sập API.
2. **Kafka không có mặt.** Ở scale này Valkey Streams đủ và rẻ hơn 5×. Nếu > 5k msg/s kéo dài ⇒ chuyển Kafka (ADR-0008).
   **Dùng Valkey, không dùng Redis 8+**: Redis 8 chuyển sang RSALv2/SSPLv1/AGPLv3 — không phù hợp SaaS thương mại
   ([ADR-0016](../08-adr/ADR-0016-license-compliance.md)). Valkey là BSD-3-Clause, drop-in, cùng Streams API.
3. **Indexer là Rust**, không phải Python: throughput 1k+ tx/s, memory thấp, không GIL.
4. **Risk Engine tách riêng** vì nó là "đồ thị sybil" cần bộ nhớ lớn và tái tính toán; không được làm chậm đường mua.
5. **Object storage dùng Cloudflare R2**, không self-host MinIO: MinIO là AGPL-3.0 **và đã bị archive** (2026-04).
   Xem [audit open-source](../10-opensource/README.md#6b-hai-repo-vừa-bị-archived--đây-là-lý-do-phải-audit-định-kỳ).
6. **Toàn bộ kiến trúc container được mô tả đầy đủ ở [C4 model](../10-architecture/c4-model.md)** — bảng component,
   ma trận giao tiếp, ranh giới quy tắc.

---

## 2. NFR theo nhóm (đo được)

### 2.1 Hiệu năng

| ID | Yêu cầu | Target | Cách đo |
|---|---|---|---|
| NFR-P-01 | Portal LCP (mobile 4G, p75) | < 2.5 s | Lighthouse CI mỗi PR |
| NFR-P-02 | Portal INP | < 200 ms | RUM (web-vitals) |
| NFR-P-03 | API read p95 | < 300 ms | Prometheus histogram |
| NFR-P-04 | API write p95 | < 800 ms | Prometheus |
| NFR-P-05 | Telemetry ingest p95 | < 120 ms (accept only) | Histogram |
| NFR-P-06 | Risk scoring lag | < 90 s sau batch | Queue depth metric |
| NFR-P-07 | Quote endpoint p95 | < 150 ms | Histogram |
| NFR-P-08 | Indexer read-model lag | < 3 s p95 (từ finalized) | `indexer_lag_slots` |
| NFR-P-09 | Search (tiếng Việt không dấu) p95 | < 250 ms với 20k game | Load test k6 |
| NFR-P-10 | Concurrent play sessions | 25,000 | Load test 2× expected |
| NFR-P-11 | Bundle SDK | ≤ 12 KB gzip | CI size check |
| NFR-P-12 | Mở hồ sơ (cổng → trang đầu) p95 | < 1.2 s trên 4G (file 10MB) | Cold-load test, 3 file mẫu kích thước khác nhau |

### 2.2 Khả dụng & độ bền

| ID | Yêu cầu | Target | Cách đo |
|---|---|---|---|
| NFR-A-01 | Portal uptime | 99.9 %/tháng | Synthetic check 1'/region |
| NFR-A-02 | API uptime | 99.9 %/tháng | SLI từ load balancer |
| NFR-A-03 | Claim success (lần đầu) | ≥ 99.5 % | Job đếm `claims` failed/finalized |
| NFR-A-04 | RTO (region failover) | ≤ 30 phút | Diễn tập hàng quý |
| NFR-A-05 | RPO | ≤ 5 phút (WAL streaming) | Backup verify job |
| NFR-A-06 | Indexer replay | ≤ 24 h dữ liệu, không mất event | Chạy lại từ slot bất kỳ trong test |
| NFR-A-07 | Graceful degradation | Khi RPC chết: đọc vẫn work, mua bị chặn với thông báo rõ | Chaos test |

### 2.3 Bảo mật

| ID | Yêu cầu | Target |
|---|---|---|
| NFR-S-01 | OWASP ASVS | Level 2 (verify qua checklist + scan) |
| NFR-S-02 | Dependency vuln | 0 critical/high chưa xử lý > 7 ngày |
| NFR-S-03 | Secret scan | 0 secret trong repo (gitleaks CI) |
| NFR-S-04 | SAST | 0 high (SonarQube gate) |
| NFR-S-05 | DAST | Chạy hàng tuần trên staging |
| NFR-S-06 | Auth token | Access 15', refresh 30d, rotation bắt buộc |
| NFR-S-07 | PII tối thiểu | Không lưu IP thô; hash + retention 90 ngày |
| NFR-S-08 | On-chain key | Không private key server-side; session key TTL ≤ 2h, scope hẹp |
| NFR-S-09 | Program authority | Squads 4/7 + timelock 48h |
| NFR-S-10 | Audit log | Bất biến, verify hàng ngày |
| NFR-S-11 | Token của link chia sẻ | Chỉ lưu `sha256(token)`; token gốc trả về đúng một lần, không có API đọc lại |
| NFR-S-12 | Mã xác thực email | 6 số, TTL 10 phút, dùng một lần, ≤ 10 lần thử / 10 phút / IP |
| NFR-S-13 | PII người xem tài liệu | Không lưu IP thô (chỉ hash + salt); email chỉ trong DB, không trong URL/analytics response |

### 2.4 Khả năng mở rộng

| ID | Yêu cầu | Target |
|---|---|---|
| NFR-C-01 | Số game | 20,000 (không đổi kiến trúc) |
| NFR-C-02 | Số version | 100,000 |
| NFR-C-03 | Play sessions / ngày | 500,000 |
| NFR-C-04 | Telemetry batches / ngày | 12 triệu (~140/s avg, 800/s peak) |
| NFR-C-05 | Trades / ngày | 50,000 |
| NFR-C-06 | Chiều cao partition | `telemetry_batches` theo tháng, drop sau 13 tháng |
| NFR-C-07 | Hồ sơ dự án | 5,000 hồ sơ · 20,000 file · 2 triệu phiên xem (không đổi kiến trúc) |

### 2.5 Chi phí (unit economics — bắt buộc cho WAF Cost pillar)

| ID | Yêu cầu | Target |
|---|---|---|
| NFR-$-01 | Infra / 1,000 VPH | < $0.90 |
| NFR-$-02 | On-chain cost / claim | < $0.02 (batch ≤ 20 claim/tx nếu cần) |
| NFR-$-03 | On-chain cost / launch (rent) | < $2 |
| NFR-$-04 | CDN / 1,000 session | < $0.40 |
| NFR-$-05 | Tổng chi phí tháng ở 120k VPH/tuần | < $9,000 |
| NFR-$-06 | Lưu trữ hồ sơ / 1,000 lượt xem | < $0.05 (phương án nhúng PDF, không render ảnh — [ADR-0018](../08-adr/ADR-0018-document-drm-posture.md)) |

Tính toán chi tiết ở [`waf-review.md`](waf-review.md#5-cost-optimization).

### 2.6 Tuân thủ & pháp lý

| ID | Yêu cầu |
|---|---|
| NFR-L-01 | GDPR: DSAR (export/xoá) trong 30 ngày; dữ liệu on-chain không xoá được ⇒ công bố rõ trong privacy policy |
| NFR-L-02 | Người dùng < 13 tuổi: chặn đăng ký, không thu thập dữ liệu (COPPA-style) |
| NFR-L-03 | Geo-fence: chặn tính năng launchpad ở jurisdiction chưa có legal opinion (cấu hình theo region) |
| NFR-L-04 | Mọi tài liệu marketing về token phải qua review compliance (không hứa lợi nhuận) |
| NFR-L-05 | Transparency report hàng quý, công khai |
| NFR-L-06 | Lưu audit log ≥ 5 năm |

| NFR-L-07 | Người xem phải được **nói trước** rằng email của họ sẽ in lên mọi trang | Bắt buộc hiển thị ở cổng, trước khi xác thực — không giấu trong điều khoản | Có test DOM kiểm chuỗi này xuất hiện |
| NFR-L-08 | Lưu email người xem | Chỉ khi họ tự nhập; xoá theo yêu cầu trong 30 ngày; ghi rõ trong chính sách riêng tư | Job xoá + audit |
| NFR-L-09 | Tài liệu hết hạn / thu hồi | Nội dung không phục vụ nữa ngay; xoá cứng sau 90 ngày (trừ khi đang có tranh chấp) | Job lifecycle |

### 2.7 Khả năng quan sát

| ID | Yêu cầu |
|---|---|
| NFR-O-01 | Mọi request có `trace_id` xuyên suốt (OpenTelemetry) |
| NFR-O-02 | 4 golden signals cho mọi service |
| NFR-O-03 | SLO dashboard công khai (uptime page) |
| NFR-O-04 | Alert < 60 s từ khi sự cố; có runbook link trong alert |
| NFR-O-05 | Log retention 30 ngày hot, 1 năm cold |
| NFR-O-06 | On-chain: alert khi authority thay đổi, khi balance ví hệ thống biến động > 20% |

### 2.8 Khả năng truy vết (traceability — đặc thù AI-Agile)

| ID | Yêu cầu |
|---|---|
| NFR-T-01 | Mọi endpoint trong code có trong `openapi.yaml` (job `docs-drift`) |
| NFR-T-02 | Mọi bảng trong DB có trong `metapump.dbml` và data dictionary |
| NFR-T-03 | Mọi BDD scenario có ID và được reference trong test name |
| NFR-T-04 | Mọi ADR được tham chiếu từ ít nhất 1 tài liệu khác |
| NFR-T-05 | Coverage ≥ 80% tổng, ≥ 90% module tiền tệ |

---

## 3. SLO & error budget

| SLI | SLO | Error budget (30 ngày) | Hành động khi cháy budget |
|---|---|---|---|
| API availability | 99.9% | 43 phút | Freeze feature, chỉ fix reliability |
| API latency (read p95 < 300ms) | 99% request | 1% | Điều tra top offender |
| Trade success (không fail vì hệ thống) | 99.5% | 0.5% | Dừng launch mới |
| Telemetry accepted | 99% | 1% | Kiểm tra ingest |
| Claim finalize < 5 phút | 99% | 1% | Tăng batch size, kiểm RPC |

**Chính sách:** budget cháy ⇒ **không release feature mới** cho tới khi hồi. Đây là cam kết, không phải khuyến nghị.

---

## 4. Quyết định kiến trúc ảnh hưởng NFR

| Quyết định | Ảnh hưởng | ADR |
|---|---|---|
| Redis Streams thay Kafka | Đơn giản hơn, rẻ 5×, nhưng mất replay dài hạn | [ADR-0008](../08-adr/ADR-0008-redis-streams.md) |
| ClickHouse cho raw event | Query funnel nhanh; chi phí lưu thấp | ADR-0009 |
| Indexer Rust | Throughput cao; khó tuyển người hơn | ADR-0010 |
| Guest-first (no wallet) | Tăng conversion mạnh; cần chống abuse mạnh hơn | [ADR-0004](../08-adr/ADR-0004-guest-first.md) |
| Modular monolith trước microservice | Deploy đơn giản; một bug có thể ảnh hưởng toàn app ⇒ bắt buộc tách ingest | [ADR-0012](../08-adr/ADR-0012-modular-monolith.md) |
| Single-region, RTO 30' | Tiết kiệm 40% hạ tầng; đổi lại downtime 30' khi mất region | [ADR-0013](../08-adr/ADR-0013-single-region.md) |
| Server không giữ key | Giảm rủi ro pháp lý & bảo mật; UX kém hơn (phải ký) | [ADR-0003](../08-adr/ADR-0003-non-custodial.md) |

---

## 5. Điều kiện qua gate P05

- [ ] Mọi NFR ở trên có metric trong dashboard **trước** khi GA (không phải "sẽ làm sau").
- [ ] Load test 2× expected traffic pass, ghi lại kết quả trong repo.
- [ ] Chaos test: RPC down, DB failover, Redis restart — hệ thống degrade đúng như NFR-A-07.
- [ ] WAF review hoàn tất, mọi gap có quyết định ([`waf-review.md`](waf-review.md)).
- [ ] STRIDE đầy đủ, mỗi threat có mitigation + alert ([`threat-model.md`](threat-model.md)).
- [ ] Unit economics đã tính với 3 mức traffic (pessimistic/base/optimistic).
