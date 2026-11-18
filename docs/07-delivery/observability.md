# Observability & Telemetry (P06)

> Nguyên tắc: **không có alert nào không dẫn tới hành động.** Alert không ai xử lý là noise, và noise giết on-call.

---

## 1. Ba trụ cột

| Trụ cột | Công cụ | Retention | Ghi chú |
|---|---|---|---|
| Metrics | Prometheus + Grafana | 90 ngày raw, 2 năm downsampled | Mọi service expose `/metrics` |
| Logs | Loki (hoặc CloudWatch) | 30 ngày hot, 1 năm cold | Structured JSON, có `trace_id` |
| Traces | Tempo (OTLP) | 7 ngày, sample 10% | 100% cho request lỗi |
| Product analytics | ClickHouse + Metabase | 13 tháng | Tách khỏi observability |

**Không** dùng chung ClickHouse cho cả log và product event — truy vấn trên-call sẽ bị chậm bởi query analyst.

---

## 2. Golden signals theo service

| Service | Latency | Traffic | Errors | Saturation |
|---|---|---|---|---|
| API | `http_request_duration_p95` | `http_requests_total` | `http_5xx_ratio` | CPU, pool active |
| Ingest | `ingest_accept_duration_p95` | `batches_total` | `ingest_reject_ratio` | Redis stream lag |
| Risk worker | `risk_score_duration_p95` | `sessions_scored` | `risk_errors` | queue depth |
| Indexer | `indexer_lag_slots` | `tx_processed` | `replay_failures` | RPC reconnect rate |
| Payout worker | `payout_duration_p95` | `payouts_total` | `payout_failures` | pending queue |

---

## 3. Business SLI (quan trọng hơn infra metric)

| SLI | Định nghĩa | SLO |
|---|---|---|
| `VPH_verified` | giờ chơi đã xác thực / tuần | ≥ 120k (tháng 12) |
| `RatingTrust` | % rating có PoPW ≥ 5' | ≥ 85% |
| `BotShare` | % VPH bị flag | ≤ 8% |
| `TradeSuccess` | % tx mua/bán thành công (không fail vì hệ thống) | ≥ 99.5% |
| `ClaimFinalizeRate` | % claim finalized trong 5' | ≥ 99% |
| `LaunchGraduateRate` | % launch đạt graduation | theo dõi, không target |
| `CreatorPayoutOnTime` | % payout đúng hạn | 100% |

Đây là những metric PO xem hàng ngày; infra metric là của SRE.

---

## 4. Dashboards

### D1 · Platform Health (SRE)
- Request rate / error rate / p95 per endpoint.
- DB: connections, slow query, replication lag.
- Redis: memory, stream lag, evictions.
- ClickHouse: insert rate, merge backlog, query duration.
- Indexer: `lag_slots`, reconnect count, processed tx/s.

### D2 · Money (PO + SRE, xem mỗi sáng)
- SOL trong `curve_vault` mỗi launch vs `real_sol` (phải bằng nhau ± rent).
- Escrow tổng, giải ngân 24h.
- Claim pending, failed.
- Payout period status.
- On-chain balance ví hệ thống (alert nếu ± 20%).

### D3 · Trust & Abuse
- BotShare, SybilRatio, EarlyTierShare, WashRatio (từ [anti-abuse §9](../09-tokenomics/anti-abuse-design.md)).
- Moderation queue depth, SLA breach count.
- Rating burst events.

### D4 · Product Funnel
- Home → game → play → 5' → rate → return D7, tách theo version.
- Quest completion rate theo version.
- Launch page → quote → tx → confirmed.

### D5 · Creator Health
- Số version publish / tuần, compliance pass rate.
- Top creator bị alert.
- Escrow milestone trễ hạn.

---

## 5. Alert catalog (mỗi alert có runbook link)

| # | Alert | Điều kiện | Severity | Runbook |
|---|---|---|---|---|
| A01 | API 5xx cao | ratio > 2% trong 5' | P1 | [rb-api-5xx](../07-delivery/runbook.md#1-api-5xx-a01) |
| A02 | API latency | p95 > 1s trong 10' | P2 | rb-api-latency |
| A03 | DB connections | > 85% max | P1 | rb-db-conn |
| A04 | Replication lag | > 30s | P1 | rb-replica-lag |
| A05 | Indexer lag | > 100 slots trong 5' | P1 | rb-indexer-lag |
| A06 | Indexer reconnect loop | > 5 lần/10' | P2 | rb-indexer-reconnect |
| A07 | Chain↔DB mismatch | `curve_vault` ≠ `real_sol` > 0.1 SOL | **P0** | rb-chain-mismatch |
| A08 | Claim failure rate | > 2% trong 1h | P1 | rb-claim-fail |
| A09 | Oracle divergence | A vs B lệch > 20% trong 1h | P1 | rb-oracle-divergence |
| A10 | Merkle publish failed | Không publish trong 2h | P2 | rb-merkle |
| A11 | Play proof jump | > 5% ví tăng tier trong 1h | P1 | rb-playproof |
| A12 | Escrow outflow spike | > 30% escrow trong 1h | **P0** | rb-escrow-spike |
| A13 | System wallet balance | ± 20% trong 1h | **P0** | rb-wallet-balance |
| A14 | On-chain authority change | Bất kỳ thay đổi | **P0** | rb-authority |
| A15 | BotShare cao | > 12% trong 24h | P2 | rb-botshare |
| A16 | Rating burst | > 100 rating/10' cho 1 version | P2 | rb-rating-burst |
| A17 | Queue backlog | risk queue > 5k | P2 | rb-queue |
| A18 | Docs drift | PR check fail | P3 | — |
| A19 | Certificate expiry | < 14 ngày | P2 | rb-cert |
| A20 | Backup failure | 1 lần | P1 | rb-backup |

**P0 = đánh thức on-call ngay, mọi giờ.** P1 = trong 15 phút. P2 = trong giờ làm việc. P3 = ticket.

---

## 6. Tracing

Mọi request mang `trace_id` (W3C traceparent). Chuỗi span cho một lần mua bond:

```
POST /launches/{id}/prepare-buy                (api)      120ms
 ├─ auth.verifyJwt                              (api)       2ms
 ├─ launch.load                                 (api)       4ms
 ├─ playproof.check                             (api)      11ms
 ├─ quote.compute                               (api)       1ms
 └─ tx.build                                    (api)      96ms
     └─ rpc.getLatestBlockhash                  (rpc)      90ms   ← thường là điểm chậm
POST /tx/submit                                (api)       45ms
 └─ rpc.sendTransaction                         (rpc)      40ms
[async] indexer.detect                         (indexer)  1.2s
[async] readmodel.upsert                       (indexer)   8ms
```

**Quy tắc:** span của RPC call phải có `rpc.provider` attribute để phát hiện provider nào chậm.

---

## 7. Logging standards

```json
{
  "ts": "2026-11-18T09:00:00.123Z",
  "level": "warn",
  "service": "api",
  "env": "prod",
  "trace_id": "4bf92f3577b34da6a3ce929d0e0e4736",
  "span_id": "00f067aa0ba902b7",
  "actor": { "type": "user", "id": "usr_01JCV..." },
  "event": "play_gate.blocked",
  "http": { "method": "POST", "route": "/launches/{id}/prepare-buy", "status": 403 },
  "meta": { "launch_id": "L_123", "verified_minutes": 3.2, "required": 10 },
  "duration_ms": 118
}
```

**Không log:** token, chữ ký, IP thô, private key, nội dung review đầy đủ (chỉ id).

Redaction list được test trong CI: log sample phải không match regex `(private|seed|secret|bearer\s)`. 

---

## 8. Synthetic monitoring

| Check | Tần suất | Từ đâu |
|---|---|---|
| Home + game page reachable | 1' | 3 region |
| Play session create (không thật sự chơi) | 5' | 2 region |
| Quote endpoint trả số hợp lệ | 5' | 1 region |
| Public API trades | 10' | 1 region |
| On-chain: `getAccountInfo` cho 1 launch | 5' | indexer host |
| Claim dry-run (simulate tx) | 15' | 1 region |

---

## 9. Sampling & chi phí

- Trace: 10% baseline, 100% error, 100% slow (> 1s).
- Log: tất cả warn/error; info sample 25%; debug tắt ở prod.
- Metric: histogram với bucket phù hợp (không dùng default bucket cho latency p95 < 300ms — bucket bắt đầu ở 5ms).
- Budget observability ≤ 8% tổng infra cost (xem [WAF §5](../06-nfr/waf-review.md#5-cost-optimization)).
