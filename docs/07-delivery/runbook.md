# Runbook vận hành — MetaPump

> Mỗi mục tương ứng 1 alert trong [observability §5](observability.md#5-alert-catalog-mỗi-alert-có-runbook-link).
> Định dạng: **Triệu chứng → Kiểm tra nhanh → Hành động → Nếu không được → Người gọi**.
> Quy tắc: trong 5 phút đầu, **không** cố sửa gốc; chỉ giảm thiệt hại.

---

## 0. Liên hệ & escalation

| Cấp | Ai | Khi nào |
|---|---|---|
| L1 | On-call engineer (PagerDuty) | Mọi alert P0/P1 |
| L2 | Tech lead / Architect | P0 không resolve trong 15' |
| L3 | PO + Security lead | P0 liên quan tiền hoặc dữ liệu |
| Pháp lý | Compliance | Sự cố liên quan dữ liệu cá nhân / giao dịch |

---

## 1. API 5xx (A01)

**Triệu chứng:** `http_5xx_ratio > 2%` trong 5 phút.

**Kiểm tra nhanh (2')**
```bash
kubectl -n prod logs -l app=api --since=5m | grep -c '"status":5'
kubectl -n prod top pod -l app=api
curl -s https://api.metapump.gg/v1/health | jq
```

**Hành động**
1. Nếu DB down ⇒ theo §3 (DB connections).
2. Nếu 1 endpoint cụ thể ⇒ dùng feature flag tắt module đó (nếu không phải đường tiền).
3. Nếu deploy gần đây (< 30') ⇒ **rollback ngay**: `argocd app rollback metapump-api <prev-revision>`.
4. Nếu do traffic ⇒ scale: `kubectl scale deploy/api --replicas=20`.

**Không được:** tắt endpoint mua/claim mà không thông báo — đó là đường tiền; phải banner "tạm bảo trì" và ghi incident.

**Nếu không được:** escalate L2 ngay.

---

## 2. Chain ↔ DB mismatch (A07) — **P0**

**Triệu chứng:** `curve_vault` balance ≠ `launch.real_sol` (lệch > 0.1 SOL), hoặc read model lệch on-chain.

**Đây là alert nghiêm trọng nhất của hệ thống.** Có thể là: bug kế toán, indexer bỏ event, hoặc tấn công.

**Kiểm tra (3')**
```bash
# 1) So sánh trực tiếp cho launch bị alert
solana balance <curve_vault_pda> --url mainnet-beta
psql -c "SELECT real_sol_lamports/1e9 FROM app.launches WHERE launch_id='$LID'"

# 2) Indexer có bỏ event?
psql -c "SELECT last_slot, updated_at FROM app.indexer_checkpoints WHERE stream='curve'"
# 3) Replay từ slot trước sự kiện
./scripts/indexer-replay.sh --launch $LID --from-slot $((SLOT-500))
```

**Hành động**
1. **Pause launch mới** (flag `launchpad=off`) — không pause launch đang chạy nếu mismatch nhỏ (< 0.1 SOL, có thể do rent).
2. Replay indexer từ slot an toàn.
3. Nếu mismatch vẫn còn sau replay ⇒ **dừng mọi payout/claim**, gọi L2 + L3.
4. Ghi incident, thông báo cộng đồng nếu ảnh hưởng người dùng (tối đa 1 giờ sau khi xác nhận).

**Không bao giờ:** sửa số liệu trong DB để "khớp" on-chain. On-chain là sự thật.

---

## 3. DB connections (A03)

```bash
psql -c "SELECT count(*), state FROM pg_stat_activity GROUP BY state"
psql -c "SELECT pid, now()-query_start AS dur, left(query,80) FROM pg_stat_activity WHERE state='active' ORDER BY dur DESC LIMIT 10"
```

**Hành động:** kill query treo > 5' (`pg_terminate_backend`), tăng pool nếu cần, hoặc scale read replica và chuyển read traffic.

---

## 4. Upgrade program

**Điều kiện tiên quyết (kiểm tra tự động trong CI):**
```sql
SELECT count(*) FROM app.launches
WHERE status IN ('open','graduated')
  AND refund_window_ends_at > now() - interval '90 days';
-- Phải = 0. Không bằng 0 ⇒ KHÔNG upgrade.
```

**Quy trình**
1. Build verifiable: `anchor build --verifiable` → ghi lại hash.
2. PR có: hash, mô tả thay đổi, ADR, kết quả test.
3. Dry-run trên devnet; chạy lại toàn bộ integration test với program mới.
4. Squads proposal: mô tả + hash + changelog.
5. 4/7 ký trong 48h timelock. Không ký nếu chưa đọc diff.
6. Execute → verify hash on-chain: `solana program show <id> --url mainnet-beta`.
7. Post-deploy smoke: 3 instruction (register_launch dry, buy dry, claim dry) trên devnet fork.
8. Monitor 2h với alert A07 bật.

**Rollback:** deploy lại program cũ qua cùng quy trình (không có "khôi phục nhanh" cho on-chain).

---

## 5. Claim thất bại (A08)

```bash
psql -c "SELECT status, count(*) FROM app.claims WHERE prepared_at > now()-interval '1 hour' GROUP BY 1"
psql -c "SELECT error_code, count(*) FROM app.tx_intents WHERE intent='claim' AND updated_at > now()-interval '1 hour' GROUP BY 1 ORDER BY 2 DESC"
```

| error_code | Hành động |
|---|---|
| `BlockhashNotFound` | Client retry — không phải sự cố |
| `InsufficientFundsForRent` | Tăng fee payer balance |
| `InvalidProof` | **Bug nghiêm trọng** — dừng claim builder, escalate |
| `SeasonExhausted` | Kiểm tra budget; nếu sai ⇒ dừng |
| RPC timeout | Chuyển provider, retry |

**Nguyên tắc:** claim fail do hệ thống ⇒ protocol trả phí retry, không để người dùng trả.

---

## 6. RPC provider chết

```bash
curl -s https://api.mainnet-beta.solana.com -X POST -H 'content-type: application/json' \
  -d '{"jsonrpc":"2.0","id":1,"method":"getHealth"}'
```

**Hành động:** chuyển provider qua config (`RPC_PRIMARY` → secondary), reload config map (không cần deploy). Indexer có multi-provider với failover tự động.

**Chế độ suy giảm (NFR-A-07):** đọc vẫn chạy (từ read model), mua/claim bị chặn với banner rõ: "Tạm thời không thể giao dịch, vui lòng thử lại sau ít phút".

---

## 7. Oracle divergence (A09)

**Triệu chứng:** oracle A vs B lệch > 20% trong 1h, hoặc > 5% ví tăng tier đột biến.

**Hành động**
1. Xác định oracle nào sai (so với raw telemetry trong ClickHouse).
2. `freeze_play_proof` cho các ví bị ảnh hưởng (verifier multisig).
3. Rotate key của oracle bị lộ.
4. Replay PoPW từ raw data.
5. Nếu ảnh hưởng launch đang mở ⇒ thông báo launch page: "Điều kiện tham gia đang được rà soát".

---

## 8. Escrow outflow spike (A12) — **P0**

**Triệu chứng:** > 30% escrow của 1 launch rời đi trong 1h, hoặc nhiều launch cùng lúc.

**Kiểm tra:** so từng `release_milestone` với `MilestoneAccount.status == Verified` và evidence hash.

**Nếu có giải ngân không có bằng chứng** ⇒ đây là sự cố bảo mật nghiêm trọng:
1. Gọi Security lead ngay.
2. Freeze verifier key (qua Squads, cần 4/7).
3. Thông báo holder của launch đó (email + banner).
4. Preserve log, không sửa gì.

---

## 9. Authority change (A14) — **P0**

Bất kỳ thay đổi upgrade authority / mint authority ⇒ P0.

**Hành động:** xác nhận với người ký (qua kênh ngoài hệ thống, không qua chat có thể bị chiếm). Nếu không xác nhận được trong 10' ⇒ coi là compromise, thực hiện playbook bảo mật (đóng băng tính năng tiền, thông báo công khai).

---

## 10. Takedown khẩn cấp (CSAM / nội dung phạm pháp)

```bash
# 1) Takedown ngay (hiệu lực < 60s)
curl -X POST /v1/moderation/takedowns -d '{"target_type":"version","target_id":"...","reason_code":"csam","legal_basis":"..."}'
# 2) Xác minh đã ẩn
curl -s /v1/public/games/<slug> | jq .status   # phải là null hoặc "takedown"
# 3) Thông báo compliance trong 1h
# 4) Preserve toàn bộ dữ liệu liên quan (không xoá) cho cơ quan chức năng
```

---

## 11. Rollback drill (định kỳ, trước GA)

Mục tiêu **≤ 15 phút**:
```bash
# ghi lại thời điểm bắt đầu
date -u
argocd app history metapump-api | head -3
argocd app rollback metapump-api <prev>
kubectl -n prod rollout status deploy/api --timeout=300s
curl -s https://api.metapump.gg/v1/health | jq -r .status   # ok
date -u
```
Kết quả phải được ghi vào `docs/07-delivery/drills/YYYY-MM-DD.md` (kèm log).

---

## 12. Việc KHÔNG được làm khi đang có sự cố

| Không | Vì sao |
|---|---|
| Sửa trực tiếp DB prod | Mất dấu vết; không rollback được |
| Tắt alert để "cho yên" | Giấu sự cố, không giải quyết |
| Deploy fix mà không qua canary | Có thể làm nặng hơn |
| Upgrade program on-chain | Bất biến, không rollback nhanh |
| Thông báo nguyên nhân khi chưa xác định | Tạo niềm tin sai; chỉ thông báo *tác động* và *ETA* |
| Xoá log/dữ liệu liên quan | Vi phạm compliance; phải preserve |
