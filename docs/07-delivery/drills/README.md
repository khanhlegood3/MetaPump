# Drills — bằng chứng luyện tập sự cố

> Mỗi lần diễn tập tạo **một file** `YYYY-MM-DD-<loại>.md`. Không có file ⇒ gate P06 **không thể** pass.
> Diễn tập trên giấy không tính. Phải có log thật, thời gian thật, người thật.

## Drills bắt buộc trước GA

| # | Drill | Tần suất | Tiêu chí pass | Runbook |
|---|---|---|---|---|
| D1 | Rollback deploy (blue-green) | 1 lần trước GA, sau đó mỗi quý | ≤ 15 phút từ quyết định → traffic 100% version cũ | [§11](../runbook.md#11-rollback-drill-định-kỳ-trước-ga) |
| D2 | Program upgrade qua Squads (devnet) | 1 lần trước GA | 4/7 ký, 48h timelock quan sát được, client cũ không vỡ | [§4](../runbook.md#4-upgrade-program) |
| D3 | Chain ↔ DB mismatch (A07) | 1 lần trước GA | Phát hiện ≤ 2 phút, freeze launch ≤ 5 phút | [§2](../runbook.md#2-chain--db-mismatch-a07--p0) |
| D4 | Escrow outflow spike (A12) | 1 lần trước GA | P0 page tới on-call ≤ 60s, xác minh chữ ký ≤ 10 phút | [§8](../runbook.md#8-escrow-outflow-spike-a12--p0) |
| D5 | RPC provider down (A16) | 1 lần trước GA | Failover ≤ 3 phút, trade không mất tiền | [§6](../runbook.md#6-rpc-provider-chết) |
| D6 | Restore Postgres từ PITR | 1 lần trước GA | RPO ≤ 5 phút, RTO ≤ 30 phút ([ADR-0013](../../08-adr/ADR-0013-single-region.md)) | [§3](../runbook.md#3-db-connections-a03) |
| D7 | Emergency pause curve program | 1 lần trước GA | Pause ≤ 10 phút, không kẹt tiền người dùng | [§9](../runbook.md#9-authority-change-a14--p0) |
| D8 | Authority change detection (A14) | liên tục (alert) | Alert bắn trong 30s khi có thay đổi authority | [§9](../runbook.md#9-authority-change-a14--p0) |
| D9 | Chaos: Redis Streams mất 1 node | 1 lần trước GA | Không mất telemetry đã ACK, backlog xử lý ≤ 15 phút | [ADR-0014](../../08-adr/ADR-0014-chaos-testing.md) |
| D10 | ClickHouse down | 1 lần trước GA | Degrade đúng: rating vẫn tính, dashboard cũ, không 500 | [G-11](../../06-nfr/waf-review.md) |

## Mẫu file drill

```markdown
# Drill D3 — Chain ↔ DB mismatch · 2026-12-02

- **Người chủ trì:** @...
- **Người quan sát (không tham gia):** @...
- **Môi trường:** staging / devnet
- **Giả thuyết:** indexer lag 4 phút, DB hiển thị giá cũ

## Timeline (UTC, lấy từ log — không viết lại từ trí nhớ)

| Giờ | Sự kiện | Ai |
|---|---|---|
| 09:00:00 | Inject lag | ... |
| 09:01:41 | Alert A07 bắn | PagerDuty |
| 09:03:10 | On-call xác nhận | ... |
| 09:05:00 | Freeze launch (feature_flag) | ... |

## Kết quả

- Phát hiện: **1m41s** (mục tiêu ≤ 2m) ✅
- Freeze: **5m00s** (mục tiêu ≤ 5m) ✅
- Tiền người dùng bị ảnh hưởng: **0**

## Phát hiện / hành động

| # | Vấn đề | Mức | Owner | Ngày đóng |
|---|---|---|---|---|
| 1 | Alert A07 không kèm launch_id | P2 | @... | 2026-12-05 |

## Kết luận: PASS / CONDITIONAL PASS / FAIL
```

## Quy tắc

1. Người quan sát phải **độc lập** — người sửa lỗi không tự chấm mình.
2. Timeline lấy từ log, không viết lại.
3. Fail ⇒ tạo issue, gán owner, hẹn ngày diễn lại. Không "ghi nhận và bỏ qua".
4. Drill không phá dữ liệu thật, không chạy trên mainnet.
