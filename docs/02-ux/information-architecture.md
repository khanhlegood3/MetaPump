# Information Architecture — MetaPump Portal

> P02 artifact. Mọi màn hình có ID `SCR-xx` được tham chiếu từ [backlog](../01-requirements/backlog.md) và [openapi.yaml](../03-api/openapi.yaml).
> Nguyên tắc: **một màn hình = một quyết định của người dùng**. Nếu màn hình không giúp người dùng quyết định gì, nó không nên tồn tại.

---

## 0. Sơ đồ ngữ cảnh (C4 level 1)

```
                    ┌──────────────┐
     ┌──────────────│   Player     │──────────────┐
     │              └──────────────┘              │
     │  (web, guest/ví)                            │ (web, ví + multisig)
┌────▼─────────────────────────────────────────────────────────┐
│                        MetaPump Platform                       │
│   Portal · Creator Console · Trust Console · Public Data API   │
└──┬───────────────┬────────────────┬───────────────┬───────────┘
   │               │                │               │
┌──▼───────┐  ┌────▼─────┐   ┌──────▼──────┐  ┌─────▼─────────┐
│ Solana   │  │ Ad       │   │ Payment/    │  │ Storage/CDN   │
│ programs │  │ mediation│   │ off-ramp    │  │ (bundle, ảnh) │
└──────────┘  └──────────┘   └─────────────┘  └───────────────┘
                                   │
                            ┌──────▼──────┐
                            │ KYC partner │
                            └─────────────┘
```

## 1. C4 Container

| Container | Công nghệ | Trách nhiệm | Dữ liệu |
|---|---|---|---|
| **Portal Web** | Next.js 14 (App Router), RSC + client islands | Discovery, play, rate, earn, launch pages | Không state tiền |
| **Creator Console** | Next.js (route group `/(studio)`) | Publish, analytics, escrow, payout | — |
| **Trust Console** | Next.js (route group `/(trust)`) | Moderation queue, evidence, audit | — |
| **API** | NestJS + Prisma | Auth SIWS, CRUD, BFF cho launchpad, quote | PostgreSQL |
| **Play Runtime** | iframe + `@metapump/sdk` | Sandbox game, SDK bridge, telemetry | — |
| **Ingest/Telemetry** | Edge worker (Node) → Redis Streams | Nhận batch đã ký, dedupe, chuẩn hoá | Redis + ClickHouse |
| **Risk Engine** | Python (FastAPI worker) | PoPW, anomaly, sybil graph | ClickHouse + PG |
| **Launchpad BFF** | NestJS module | Build unsigned tx, quote, submit | PG + RPC |
| **Indexer** | Rust (Yellowstone gRPC) | Đọc on-chain → read models | PG |
| **Payout Service** | NestJS worker | Sổ cái kép, batch USDC, đối soát | PG + RPC |
| **Scheduler** | Temporal | Season rollover, milestone check, merkle publish | PG |
| **Ad Mediation Proxy** | Edge function | Chọn ad network theo region/floor | — |

## 2. Cây thông tin (IA)

```
/                                    SCR-01  Home (New versions · Trending · Top verified)
/search?q=                           SCR-01  (state: search results)
/collections/{slug}                  SCR-08  Collection (SEO surface)
/g/{gameSlug}                        SCR-03  Game page (version timeline)
/g/{gameSlug}/v/{version}            SCR-07  Version landing (shareable)
/g/{gameSlug}/v/{version}/compare    SCR-05  Version diff
/play/{gameSlug}/{version}           SCR-02  Play runtime (full-bleed)
/g/{gameSlug}/v/{version}/rate       SCR-04  Rating sheet (modal over SCR-03/02)
/launch/{launchId}                   SCR-10  Launch page (curve, holder, risk)
/launch/{launchId}/escrow            SCR-12  Escrow & transparency
/season/{seasonId}                   SCR-13  Season quests
/rewards                             SCR-14  My rewards & claim
/wallet                              SCR-15  Wallet & claim history
/login                               SCR-11  Auth (SIWS / guest upgrade)

/studio                              SCR-25  Creator dashboard
/studio/games/new                    SCR-21  Create game
/studio/games/{id}/versions/new      SCR-22  Create version
/studio/games/{id}/versions/{v}/check SCR-23 SDK compliance + submit
/studio/games/{id}/release           SCR-24  Release control (canary, A/B, rollback)
/studio/payouts                      SCR-26  Payout statements
/studio/games/{id}/analytics         SCR-27  Version analytics (quality alerts)
/studio/launches/{id}/escrow         SCR-28  Escrow milestones
/studio/disputes/{id}                SCR-29  Payout dispute

/trust                               SCR-30  Moderation queue
/trust/cases/{id}                    SCR-31  Case detail + evidence + audit
/trust/audit                         SCR-31  Audit log (hash-chain verified)
/trust/reports                       SCR-32  Transparency report + DORA dashboard

/public/...                          (public data API, no UI)
```

## 3. Navigation model

**Top bar (player):** logo · Search · "Bản mới" · "Mùa này" · [Điểm mùa của tôi] · [Ví / Đăng nhập]
**Side nav (studio):** Dashboard · Games · Releases · Analytics · Payouts · Escrow
**Side nav (trust):** Queue · Cases · Audit · Reports

Không có sidebar ở player-facing. Portal phải giống sản phẩm tiêu dùng, không giống dashboard.

## 4. Nguyên tắc UX đặc thù MetaPump

| # | Nguyên tắc | Vì sao | Cách thực hiện |
|---|---|---|---|
| UX-1 | **Tiền luôn kèm hệ quả** | Người dùng bị lừa cảm giác khi phí xuất hiện sau | Mọi số tiền hiển thị dạng "nhận được / phải trả / nếu bán ngay" trong 1 khối, không tách tab |
| UX-2 | **Trọng số phải giải thích được** | Rating có trọng số mà không giải thích = mất niềm tin | Tooltip + inline câu "nặng 0.85 vì bạn chơi 42 phút" |
| UX-3 | **Không ép ví** | Persona Trang sẽ bỏ đi | Guest-first; ví chỉ xuất hiện khi có lợi ích cụ thể ("nhận thưởng", "mua sớm") |
| UX-4 | **Rủi ro nói bằng tiếng người** | "Bonding curve" không có nghĩa với 80% người chơi | Từ điển UI: "giá theo đợt", "quỹ khoá theo mốc", "phí bán sớm trả cho người chơi" |
| UX-5 | **Không dark pattern** | Sản phẩm tài chính; một lần mất niềm tin là hết | Không countdown giả, không "chỉ còn 3 slot", không auto-select số tiền lớn |
| UX-6 | **Version là nhân vật chính** | Khác biệt cốt lõi với portal khác | Mọi card/feed đều hiển thị version; delta so với version trước |
| UX-7 | **Trạng thái luôn có** | Người dùng cần biết hệ thống đang làm gì | Mọi list có empty/loading/error/skeleton; mọi tx có 5 trạng thái |
| UX-8 | **Mobile-first, 1 tay** | 78% traffic dự kiến mobile | CTA chính trong 1/3 dưới màn hình; không hover-only |

## 5. Design tokens (rút gọn)

| Token | Giá trị | Dùng cho |
|---|---|---|
| `--bg-0` | `#0B0E14` | Nền toàn cục |
| `--bg-1` | `#111725` | Card/surface |
| `--bg-2` | `#1A2233` | Elevated / hover |
| `--line` | `#263149` | Border |
| `--text-0` | `#F2F5FA` | Text chính |
| `--text-1` | `#A7B2C8` | Text phụ |
| `--brand` | `#7C5CFF` | MetaPump primary |
| `--brand-2` | `#22D3A6` | Success / "verified" |
| `--warn` | `#F5A524` | Cảnh báo rủi ro |
| `--danger` | `#F04438` | Lỗi / takedown |
| `--radius` | 14px | Card |
| `--radius-sm` | 10px | Button, input |
| Font | Inter (system fallback) | Toàn bộ |
| Mono | JetBrains Mono | Số liệu, địa chỉ ví |

Contrast: `--text-0` trên `--bg-0` = 15.8:1; `--text-1` trên `--bg-0` = 7.1:1 (AA+).
Focus ring: 2px `--brand` + offset 2px, luôn hiển thị khi keyboard.

## 6. Responsive breakpoints

| Breakpoint | Layout |
|---|---|
| `< 640px` | 1 cột; game card 2/row; bottom action bar; rating sheet full-screen |
| `640–1024px` | 2 cột; card 3/row; launch page 1 cột với sticky CTA |
| `> 1024px` | 12-col grid; launch page 2 cột (chart + panel); studio 2 cột nav + content |
| `> 1440px` | max-width 1280px, center |

Player runtime (`SCR-02`) luôn full-bleed 16:9 (letterbox nếu màn hình khác tỉ lệ), không có scroll.

## 7. Accessibility

- Mọi control có label; icon-only có `aria-label`.
- Rating dùng radiogroup, không chỉ star icons.
- Chart có bảng dữ liệu thay thế (`<details>` "Xem dạng bảng").
- Animation tôn trọng `prefers-reduced-motion`.
- Không truyền tải thông tin chỉ bằng màu (dùng icon + text cho rủi ro).
