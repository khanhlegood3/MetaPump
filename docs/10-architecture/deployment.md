# C4 · Deployment View

> Bổ sung cho [c4-model.md](c4-model.md) — tầng **deploy** không có trong C4 gốc nhưng bắt buộc
> để trả lời "chạy ở đâu, mấy môi trường, ai được deploy".
>
> Trạng thái: 🟡 AI-COMPLETE — chờ ký [P06](../gates/P06-signoff.md)

---

## 1. Môi trường

| Env | Mục đích | Solana | Dữ liệu | Ai được deploy | Ai được xem log |
|---|---|---|---|---|---|
| `local` | Dev máy cá nhân | `solana-test-validator` | Seed | Mọi dev | Dev |
| `preview` | Mỗi PR (Vercel preview) | devnet | Seed | CI tự động | Cả team |
| `staging` | Soak test, drill | **devnet** | Synthetic + anonymized | CI sau merge `main` | Cả team |
| `prod` | Người dùng thật | **mainnet-beta** | Thật | Release Manager (qua approval) | On-call + Lead |

**Luật:** không có môi trường nào được dùng mainnet trước khi [P06](../gates/P06-signoff.md) pass.
Staging **luôn** devnet — không có "staging mainnet", vì nó tạo cảm giác an toàn giả.

## 2. Sơ đồ deploy

```
┌──────────────────────────── Cloudflare (edge, global) ────────────────────────────┐
│  DNS · WAF · Rate limit · CDN cache · R2 (bundle/thumbnail) · Bot management       │
└───────────────────────┬───────────────────────────────────────┬───────────────────┘
                        │                                       │
          ┌─────────────▼──────────────┐          ┌─────────────▼──────────────┐
          │ Vercel (Next.js)           │          │ VPS / Fly.io region SGP-1  │
          │ Portal · Studio · Trust    │          │ (single region, ADR-0013)  │
          │ Preview per PR             │          │                            │
          └─────────────┬──────────────┘          │  ┌──────────────────────┐  │
                        │ HTTPS /v1               │  │ API pods (HPA 3–20)  │  │
                        └────────────────────────▶│  ├──────────────────────┤  │
                                                  │  │ Ingest (2–8)         │  │
                                                  │  ├──────────────────────┤  │
                                                  │  │ Risk worker (2–6)    │  │
                                                  │  ├──────────────────────┤  │
                                                  │  │ Indexer (1–2, stateful)│ │
                                                  │  ├──────────────────────┤  │
                                                  │  │ Payout worker (1)    │  │
                                                  │  └──────────────────────┘  │
                                                  │                            │
                                                  │  ┌──────────────────────┐  │
                                                  │  │ Managed PG 16 + 2 RR │  │
                                                  │  │ Valkey 8 (cluster)   │  │
                                                  │  │ ClickHouse 24        │  │
                                                  │  │ Temporal             │  │
                                                  │  └──────────────────────┘  │
                                                  └─────────────┬──────────────┘
                                                                │ RPC + gRPC
                                                  ┌─────────────▼──────────────┐
                                                  │ Solana mainnet-beta        │
                                                  │ 4 program · Squads 4/7     │
                                                  └────────────────────────────┘
```

## 3. Vì sao chia Vercel + VPS, không all-in một nơi

| | Vercel (frontend) | VPS/Fly (backend) |
|---|---|---|
| Lý do chọn | Preview per PR miễn phí, edge cache, ISR tốt cho discovery | Cần long-lived process (indexer gRPC, Temporal worker), cần kiểm soát network tới RPC |
| Không chọn ngược lại vì | Tự host Next.js = mất preview + tự lo CDN | Vercel serverless không chạy được process giữ kết nối gRPC liên tục |

**Điểm nối:** frontend gọi backend qua **relative path** `/v1/*`, Vercel rewrite sang backend.
Lý do: browser không được biết origin backend (tránh CORS + tránh lộ hạ tầng),
và đổi backend không cần đổi frontend.

## 4. Secret & quyền

| Secret | Nơi lưu | Ai đọc được | Rotate |
|---|---|---|---|
| DB credential | Secret manager (không trong repo) | API, Risk, Payout | 90 ngày |
| RPC API key | Secret manager | API, Indexer | 90 ngày |
| Squads proposer key | **Hardware wallet / Squads UI** — không ở server | 4/7 signer | — |
| Deploy key | CI secret | Release Manager | 180 ngày |
| Webhook HMAC | Secret manager | Indexer | 180 ngày |

**Luật tuyệt đối:** không private key nào của người dùng hoặc của treasury nằm trên server.
Nếu một secret bị lộ, xoay được mà không cần deploy code.

## 5. Quy trình release

```
PR merged main
   │
   ├─▶ build image (ghi digest, không dùng tag :latest)
   ├─▶ deploy staging  ──▶ smoke test ──▶ soak 2h
   │                          │
   │                          └─ fail ⇒ dừng, không lên prod
   └─▶ Release Manager approval
            │
            ├─▶ deploy prod (blue-green: 10% → 50% → 100%)
            ├─▶ canary metric 15' (error rate, p95, trade success)
            └─ rollback tự động nếu vượt ngưỡng (runbook §11)
```

Chi tiết: [ci-cd.md](../07-delivery/ci-cd.md).

## 6. Program upgrade

| Bước | Ai | Thời gian |
|---|---|---|
| 1. Build verifiable, ghi hash | CI | auto |
| 2. Deploy lên devnet, test | Dev | auto (staging) |
| 3. Tạo Squads proposal | On-chain dev | 15' |
| 4. 4/7 signer ký | Squads | ≤ 48h |
| 5. Timelock 48h | Program | 48h |
| 6. Execute | ai ký cuối | 5' |

**Sau 90 ngày:** authority chuyển sang immutable ⇒ không upgrade được nữa.
Xem [ADR-0007](../08-adr/ADR-0007-program-upgrade-policy.md). Không có ngoại lệ "khẩn cấp" —
đó chính là điểm của quyết định này.

## 7. Backup & DR

| Thành phần | Backup | RPO | RTO | Drill |
|---|---|---|---|---|
| PostgreSQL | PITR liên tục | 5' | 30' | D6 |
| ClickHouse | Snapshot ngày | 24h | 4h | — |
| R2 | Versioning bật | 0 | 0 | — |
| Valkey | AOF everysec (**không** phải sự thật) | mất được | 0 | D9 |
| On-chain | Không cần backup | 0 | 0 | — |

**Điểm quan trọng:** Valkey mất dữ liệu là **chấp nhận được** vì nó không phải sự thật.
Postgres mất dữ liệu là **không chấp nhận được** vì nó là sổ cái.

## 8. Chi phí hạ tầng (base scenario)

| Mục | $/tháng |
|---|---|
| Cloudflare (WAF + R2 + bandwidth) | ~120 |
| Vercel Pro | 20 |
| VPS backend (4 vCPU × 3) | ~180 |
| Managed Postgres | ~250 |
| Valkey cluster | ~120 |
| ClickHouse | ~180 |
| Temporal (self-host trên VPS) | 0 |
| RPC provider | ~300 |
| Monitoring | ~60 |
| **Tổng** | **~1,230** |

Chênh so với [WAF review](../06-nfr/waf-review.md) base $3,100 là phần **nhân sự vận hành** và buffer,
không phải hạ tầng. Cả hai con số đúng, đo hai thứ khác nhau.
