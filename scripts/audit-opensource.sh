#!/usr/bin/env bash
# Kiểm lại stars / license / hoạt động của mọi repo trong docs/10-opensource/README.md
#
# Mục đích: phát hiện repo đổi license (như Redis 7 -> 8), bị archive, hoặc ngừng commit.
# License của dependency thay đổi là SỰ KIỆN PHÁP LÝ, không phải chuyện kỹ thuật.
#
# Chạy:  bash scripts/audit-opensource.sh
# CI:    chạy tay mỗi quý (không chạy mỗi PR vì GitHub rate limit)

set -uo pipefail

REPOS=(
  payloadcms/payload
  anza-xyz/wallet-adapter
  phantom/sign-in-with-solana
  altcha-org/altcha
  otter-sec/anchor
  Ackee-Blockchain/trident
  ClickHouse/ClickHouse
  valkey-io/valkey
  redis/redis
  nestjs/nest
  seaweedfs/seaweedfs
  minio/minio
  grafana/grafana
  Squads-Protocol/v4
  Squads-Protocol/public-v4-client
  rpcpool/yellowstone-grpc
  Playgama/bridge
  devoidinity/GamePulse
  afonsoft/gamehub
  codeplay-code/CloudArcade
  supabase/supabase
  pocketbase/pocketbase
  dragonflydb/dragonfly
)

# License mong đợi — nếu API trả khác, in CẢNH BÁO
declare -A EXPECT=(
  [payloadcms/payload]=MIT
  [anza-xyz/wallet-adapter]=Apache-2.0
  [phantom/sign-in-with-solana]=MIT
  [altcha-org/altcha]=MIT
  [otter-sec/anchor]=Apache-2.0
  [Ackee-Blockchain/trident]=MIT
  [ClickHouse/ClickHouse]=Apache-2.0
  [valkey-io/valkey]=BSD-3-Clause
  [redis/redis]=NOASSERTION
  [nestjs/nest]=MIT
  [seaweedfs/seaweedfs]=Apache-2.0
  [minio/minio]=AGPL-3.0
  [grafana/grafana]=AGPL-3.0
  [Squads-Protocol/v4]=AGPL-3.0
  [Squads-Protocol/public-v4-client]=MIT
  [rpcpool/yellowstone-grpc]=AGPL-3.0
  [Playgama/bridge]=LGPL-3.0
  [devoidinity/GamePulse]=MIT
  [afonsoft/gamehub]=MIT
  [codeplay-code/CloudArcade]=GPL-3.0
  [supabase/supabase]=Apache-2.0
  [pocketbase/pocketbase]=MIT
  [dragonflydb/dragonfly]=NOASSERTION
)

printf '%-42s %8s %-14s %-12s %s\n' REPO STARS LICENSE PUSHED FLAGS
printf '%s\n' "----------------------------------------------------------------------------------------------------"

DRIFT=0
for r in "${REPOS[@]}"; do
  json=$(curl -s "https://api.github.com/repos/$r")
  line=$(printf '%s' "$json" | python3 -c '
import json,sys
try:
    d=json.load(sys.stdin)
except Exception:
    print("ERR|0|ERR|ERR|API"); raise SystemExit
if "message" in d and "full_name" not in d:
    print("ERR|0|ERR|ERR|"+d["message"][:20]); raise SystemExit
lic=(d.get("license") or {}).get("spdx_id") or "NONE"
print("%s|%d|%s|%s|%s" % (d["full_name"], d["stargazers_count"], lic, d["pushed_at"][:10], "ARCHIVED" if d["archived"] else ""))
')
  IFS='|' read -r name stars lic pushed flag <<< "$line"
  exp="${EXPECT[$r]:-?}"
  if [ "$lic" != "$exp" ]; then
    flag="LICENSE DRIFT (exp $exp) $flag"
    DRIFT=$((DRIFT+1))
  fi
  printf '%-42s %8s %-14s %-12s %s\n' "$name" "$stars" "$lic" "$pushed" "$flag"
done

printf '%s\n' "----------------------------------------------------------------------------------------------------"
if [ "$DRIFT" -gt 0 ]; then
  echo "❌ $DRIFT repo có license khác với ghi trong docs/10-opensource/README.md"
  echo "   → cập nhật tài liệu + mở ADR nếu license thay đổi theo hướng hạn chế hơn"
  exit 1
fi
echo "✅ license khớp toàn bộ. Kiểm tra thêm: repo nào 'pushed' > 365 ngày ⇒ cân nhắc thay thế."
