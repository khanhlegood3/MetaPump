# CI/CD & GitOps (P06)

> Nguyên tắc: **mọi gate HITL là một PR check**, không phải một buổi họp. Một thay đổi chỉ vào `main` khi mọi fitness function xanh.

---

## 1. Pipeline tổng quan

```
PR opened
  │
  ├─ [1] docs-checks        (docs-lint, docs-drift, markdown links, bdd syntax)
  ├─ [2] api-checks         (openapi lint, schema validate, breaking-change detect)
  ├─ [3] data-checks        (pglast parse, dbml sync, migration dry-run)
  ├─ [4] web-checks         (typecheck, lint, unit, Lighthouse budget, bundle size)
  ├─ [5] api-unit           (jest, coverage gate)
  ├─ [6] contract-checks    (anchor build, anchor test, trident fuzz (PR: 1k runs))
  ├─ [7] security           (gitleaks, npm audit, cargo audit, semgrep)
  ├─ [8] sim-checks         (python3 sim/tokenomics_sim.py --check)
  └─ [9] AI review summary  (comment tóm tắt rủi ro diff)
        │
        ▼
  HITL gate: reviewer ký theo checklist phase (xem 00-framework §4)
        │
        ▼ merge
main ─▶ deploy staging (auto) ─▶ smoke + soak ─▶ [HITL: go-live] ─▶ prod (blue-green)
```

---

## 1b. `dossier-demo` — fitness function cho demo M11

Demo hồ sơ dự án (`demo/docsend/`) là **code chạy thật**, không phải tài liệu. Vì vậy nó có test riêng, không dựa vào review bằng mắt:

| Kiểm | Lý do |
|---|---|
| `node --check` mọi file | Bắt lỗi cú pháp trước khi chạy test |
| 51 test (`node --test`) | Logic quyền (10 nhánh), watermark, audit chain, rate limit, path traversal, cổng email |
| Không commit `data/` hay `*.db` | DB runtime không được vào git |
| Không dùng email thật trong test | Test fixture mà chứa email thật là rò PII vào lịch sử git vĩnh viễn |

Điểm quan trọng: **một test đã bắt được lỗi thật.** Bản đầu cho phép người lạ tự tạo dòng viewer trên link `private` rồi coi dòng đó là "đã mời" ⇒ ai gõ email cũng vào được. Xem `demo/docsend/README.md` §7.

---

## 2. Job definitions

### [1] `docs-checks`

```yaml
name: docs
on: [pull_request]
jobs:
  docs:
    runs-on: ubuntu-24.04
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with: { node-version: 22 }
      - name: Markdown link check
        run: npx --yes markdown-link-check -q $(git ls-files '*.md') || exit 1
      - name: BDD syntax
        run: npx --yes @cucumber/gherkin --version && python3 - <<'PY'
        # kiểm mỗi .feature có >= 1 kịch bản và mọi kịch bản có ID
        import glob, re, sys
        bad = []
        for f in glob.glob('docs/01-requirements/bdd/*.feature'):
            txt = open(f).read()
            scenarios = re.findall(r'^\s*(Tình huống|Scenario):\s*(.+)$', txt, re.M)
            if not scenarios:
                bad.append(f + ': không có kịch bản')
            for _, name in scenarios:
                if not re.search(r'\b[A-Z]+-\d+', name):
                    bad.append(f'{f}: kịch bản thiếu ID: {name[:50]}')
        print('\n'.join(bad))
        sys.exit(1 if bad else 0)
        PY
      - name: Docs drift (openapi endpoints vs code)
        run: ./scripts/docs-drift.sh
```

### [2] `api-checks`

```yaml
      - name: OpenAPI lint
        run: npx --yes @redocly/cli lint docs/03-api/openapi.yaml
      - name: Breaking change detect
        run: npx --yes @redocly/cli lint --format=json docs/03-api/openapi.yaml
        # + oasdiff so với main
      - name: Contract traceability
        run: python3 scripts/check_screen_api_matrix.py
```

`check_screen_api_matrix.py` fail nếu:
- Một screen trong `screen-specs.md` không có endpoint tương ứng trong bảng traceability.
- Một `operationId` trong OpenAPI không được nhắc ở bất kỳ doc nào.

### [3] `data-checks`

```yaml
      - name: SQL parse
        run: python3 -c "import pglast,sys; pglast.parse_sql(open('docs/04-data/schema.sql').read())"
      - name: DBML sync
        run: |
          python3 - <<'PY'
          import re
          sql = open('docs/04-data/schema.sql').read()
          dbml = open('docs/04-data/metapump.dbml').read()
          s = set(re.findall(r'^CREATE TABLE (\w+)', sql, re.M))
          d = set(re.findall(r'^Table (\w+)', dbml, re.M))
          if s != d:
              print('Lệch bảng:', s ^ d); raise SystemExit(1)
          print(f'{len(s)} bảng khớp')
          PY
      - name: Migration dry-run
        run: ./scripts/migrate-dry-run.sh   # postgres docker, apply all migrations in order
```

### [4] `web-checks` — performance budget là gate, không phải báo cáo

```yaml
      - name: Lighthouse CI
        run: |
          npx --yes @lhci/cli autorun \
            --collect.url=https://preview-${PR}.metapump.dev \
            --assert.assertions.largest-contentful-paint=error:2500 \
            --assert.assertions.total-blocking-time=error:200 \
            --assert.assertions.cumulative-layout-shift=error:0.1
      - name: Bundle budget
        run: ./scripts/check-bundle-size.sh   # SDK <= 12KB gz, portal first load <= 180KB gz
```

### [5] `api-unit`

Coverage gate: 80% toàn repo, **90% cho các module** `ledger`, `claims`, `payouts`, `launchpad`, `moderation`.

### [6] `contract-checks`

```yaml
      - name: Anchor build
        run: cd programs && anchor build
      - name: Anchor test (bankrun, fast)
        run: cd programs && anchor test --skip-local-validator
      - name: Trident fuzz (PR: 1k runs)
        run: cd programs && trident fuzz run invariant --iterations 1000
      - name: Differential test (Rust curve vs Python model)
        run: python3 sim/differential_curve_test.py
      - name: Forbid unwrap in on-chain code
        run: |
          if grep -rn "\.unwrap()" programs/*/src/*.rs | grep -v "#\[cfg(test)\]"; then
            echo "❌ unwrap() trong on-chain code"; exit 1
          fi
```

### [7] `security`

`gitleaks detect`, `npm audit --audit-level=high`, `cargo audit`, `semgrep --config p/owasp-top-ten`. Fail on any high.

### [8] `sim-checks`

```yaml
      - name: Tokenomics assertions
        run: python3 sim/tokenomics_sim.py --check
      - name: RESULTS.md không lệch
        run: git diff --exit-code sim/RESULTS.md
```

### [9] `ai-review-summary`

Claude review PR: tóm tắt diff theo 5 mục — (1) thay đổi hành vi, (2) thay đổi hợp đồng API/DB/program, (3) test mới, (4) rủi ro bảo mật, (5) đề xuất reviewer. **Không approve tự động** — chỉ tạo bối cảnh cho người review.

---

## 3. Deploy

### 3.1 Staging (auto khi merge)

```
merge to main
  → build image (cosign sign, SBOM)
  → push ECR (immutable tag = git sha)
  → ArgoCD sync staging (blue-green)
  → smoke test (10 endpoint chính)
  → soak 30' với synthetic traffic
  → nếu fail: auto rollback + notify
```

### 3.2 Production (HITL bắt buộc)

```
staging xanh ≥ 24h
  → "Deploy to prod" workflow (manual approval, 1 người, không phải tác giả)
  → deploy 10% (canary)
  → monitor 15': error rate, p95 latency, trade success
  → nếu xanh: 50% → 100%
  → nếu đỏ: auto rollback, mở incident
```

### 3.3 Program deploy (khác hoàn toàn — cần multisig)

```
1. Build reproducible: `anchor build --verifiable` → hash
2. PR chứa program hash + upgrade note + ADR
3. Dry-run trên devnet với 1 bản clone dữ liệu
4. Squads proposal (mô tả, hash, changelog)
5. 4/7 ký, timelock 48h
6. Execute upgrade → verify hash on-chain
7. Post-deploy: chạy smoke (3 instruction) + monitor 2h
```

**Không bao giờ** upgrade program `curve` khi đang có launch active. Kiểm tra trước bằng query:
```sql
SELECT count(*) FROM app.launches WHERE status IN ('open','graduated') AND refund_window_ends_at > now() - interval '90 days';
-- > 0 ⇒ chặn upgrade
```

---

## 4. Feature flags

| Flag | Mặc định | Rollout |
|---|---|---|
| `launchpad` | off | 5% → 25% → 100% theo studio tier |
| `launchpad_v2_force_graduate` | off | sau GA |
| `rewards_v2` | off | theo season |
| `kyc_gate` | on | — |
| `ad_mediation_v2` | off | A/B |
| `ratings_weighted` | on | không tắt được (core) |

Kill switch: `flag=off` propagate ≤ 30s; không cần deploy.

---

## 5. Branching & commit

- Trunk-based: `main` luôn deployable; feature branch ngắn (< 3 ngày).
- Conventional Commits; PR template có 3 checkbox gate (docs updated, tests added, runbook if needed).
- Squash merge. Không merge commit.
- Tag `release/YYYY.MM.DD` mỗi lần lên prod.

## 6. DORA metrics — thu thập tự động

| Metric | Nguồn | Target |
|---|---|---|
| Deployment frequency | GitHub Deployments | ≥ 1 / sprint / service |
| Lead time | PR opened → prod deploy | < 2 ngày |
| MTTR | Incident opened → resolved | < 1 giờ |
| Change failure rate | rollback count / deploy count | < 5% |
| **HITL gate SLA** | PR "gate-ready" → approved | < 24 giờ |
| **Docs drift** | job [1] failures | 0 |

Dashboard ở `SCR-32`, cập nhật từ GitHub API mỗi giờ.
