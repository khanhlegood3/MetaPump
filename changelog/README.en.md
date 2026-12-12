# Protocol Changelog

> **This log records changes to the Game9K PROTOCOL** — parameters, acceptance gates,
> contracts, rules, and operating metrics. It does **not** record changes to individual
> games. Game changes are written by the studio in `versions.changelog` (required,
> ≥ 40 characters, shown to players).
>
> Vietnamese version: [`changelog/README.md`](README.md). The two must match — CI checks.

**Audience:** investors, studios, operations, engineering.
**Status:** this is the **official disclosure channel** for investors (PO decision, 2026-11-21).

---

## 1. What this log does NOT contain (read first)

| Not recorded | Why | Where instead |
|---|---|---|
| Game changes (`Neon Drift 1.5.0`) | That is the studio's log, not the protocol's | `versions.changelog` |
| Forecasts, plans, roadmaps | A log records **what happened**, not **what will** | `docs/07-delivery/roadmap.md` |
| **Per-launch** figures (a specific game's escrow, revenue) | That is the studio's business data. Per-launch disclosure discloses someone else's numbers | On-chain, queryable by anyone |
| `D_7`, VPH, `Δ_k` **per game** | Requires ≥ 50 submissions, grouped by genre (ADR-0022 §4.4c) | Not yet — stated as "no data yet" |

---

## 2. Metrics disclosed — **platform-wide aggregates only**

PO decision: **yes**, escrow/revenue figures are disclosed. But the form matters as
much as the content, so hard constraints apply:

| Disclosed | Not disclosed |
|---|---|
| Total escrow locked (platform-wide) | Escrow of **one** specific launch |
| Total disbursed against milestones | Amount paid to **one** specific studio |
| Number of open / graduated launches | Revenue of **one** game |
| Total protocol fees collected | Individual studio transactions |

**Principle: disclose our own numbers, never someone else's.** Same principle used in
ADR-0022 §4.4c for `D_7` — table B3 (per-studio retention) is **never** disclosed.

**Four mandatory constraints:**

| Constraint | Value | Prevents |
|---|---|---|
| Anonymity | cells with **< 3 launches** merge into "other" | A 1-launch cell discloses that launch |
| Lag | disclosed **monthly**, not daily | Daily figures + known release dates ⇒ inference |
| Every number **reconcilable on-chain** | with a `signature` or a query | "Paid 50 SOL" without a signature is a claim, not evidence |
| Never mix measured and estimated | label `measured` / `derived` | Mixing is how error slips in |

**Every disclosed figure must come with a runnable query.** Without a query it is not a
figure — it is marketing copy.

---

## 3. Amendment process — stricter than a normal PR

Because this is the official investor disclosure channel, a wrong entry is not a typo —
it is a misstatement. Process:

| Step | Who | Why it cannot be skipped |
|---|---|---|
| 1. PR amending the log | anyone | — |
| 2. Review by a **second person** | `maintainer` | No one approves their own entry |
| 3. If the entry has a **monetary figure**: additional review by someone who is **not** the author of the number | third person | Self-approving your own number is self-attestation |
| 4. CI green: `check_changelog.py` | machine | 4 fields, descending dates, monetary figures have a query |
| 5. Merge | `maintainer` | — |
| 6. **Correcting a published entry: never delete the old one** | — | Deletion is concealment. Add a `correction` entry |

**A `correction` entry** is mandatory when amending an already-published entry: it states
*"the entry dated X was wrong in this way, the correct value is Y"*, and the old entry
**stays**. An investor reading the history must be able to see the error itself — if they
only see the corrected version, that is deliberate misstatement.

---

## 4. Every entry has four mandatory fields

| Field | Meaning | Example |
|---|---|---|
| **Date** | Effective date, ISO-8601 | `2026-11-21` |
| **Type** | `params` · `gate` · `program` · `spec` · `breaking` · `metrics` · `correction` | `params` |
| **Evidence** | PR, commit, transaction signature, or query | `#116`, `sig:5Kx…` |
| **Impact** | Who is affected; are running launches affected | "no bonds exist yet" |

---

## 5. Log

### 2026-12-12 · `spec` · `tasks` — `/tasks` work board: read from the repo, not a second project app

| | |
|---|---|
| **Type** | `spec` |
| **Evidence** | `portal/public/tasks.{html,js,css}` · `scripts/extract_work_items.mjs` · `scripts/check_tasks_page.mjs` · `scripts/check_work_items_sync.py` · [ADR-0044](../docs/08-adr/ADR-0044-bang-viec-doc-tu-repo.md) |
| **Impact** | **No** economic change, no new dependency, nothing on-chain. Follow-on: a read-only `/tasks` page and CI gates that verify it reflects the docs |

`/tasks` is generated from `docs/08-adr`, not hand-entered. The current board reads **45 ADRs**, **26** still open; it displays **53** unanswered ADR questions, **24** out-of-scope items, and **14** unmeasured items. Those numbers are generated from the documents and stay in sync through the extractor and CI check.

This is a read-only view, not a writable Kanban: it does not create, edit, or close work; keep separate state; call an API/GitHub; or assign owners. There is no `Done` column; accepted ADRs leave the board. `ADR-0042` rejected a second project-management app because two sources of truth for the same work would drift.

Checks: jsdom counts the rendered DOM; the sync gate regenerates data from ADRs; the asset gate fetches CSS/JS through the real server and validates MIME types.

---

### 2026-11-24 · `gate` · `adr-0043` — Four mandatory ADR sections, and a "who can BLOCK" column

| | |
|---|---|
| **Type** | `gate` |
| **Evidence** | `docs/08-adr/_TEMPLATE.md` · `scripts/check_adr_structure.py` · `.github/workflows/docs.yml` · [ADR-0043](../docs/08-adr/ADR-0043-hoc-tu-fde-roadmap.md) §6 |
| **Impact** | **No** economic change, no new dependency, nothing on-chain. Follow-on: a new ADR **missing its out-of-scope section now fails CI** |

The acceptance-gate table (`docs/gates/README.md`) gains a fourth column, **"Who can BLOCK"**.
Until now the table answered only *who signs it through*; it never answered *who can stop it*.
Those are different questions: P02 (usability testing) has a signer but **no one has run it with a
real person** — the blocker is the PO; P05 (security) is blocked by **the lawyer**, not by
engineering (`ADR-0011`, still `Proposed`, which says in so many words *"blocking for GA"*).

Four sections are now **mandatory** in every ADR from number 0027 onward, enforced by
`scripts/check_adr_structure.py` in the `docs` workflow: `## 0. Short answer`, an
**What this ADR does NOT cover** section, an **Honest boundaries** section, and a
**Decider:** line. The 26 ADRs written before 2026-11-18 are exempt (they predate the template).
ADR-0027, 0031, 0032 and 0034 were **given real content** to pass — the gate was not widened and
no ADR numbers were added to the exemption list.

Why make it a gate: `ADR-0023` §3, `ADR-0040` §5 and `ADR-0042` §6 all carry an out-of-scope
section **voluntarily**. Precisely because it is voluntary, it can be missing — and it was
missing in four other ADRs.

---


### 2026-11-23 · `spec` · `adr-0034` — Sandbox profiles for third-party games

| | |
|---|---|
| **Type** | `spec` |
| **Evidence** | `portal/lib/sandbox-profile.mjs` · `portal/test/sandbox-profile.test.mjs` |
| **Impact** | **No** economic change, no new dependency, nothing on-chain. Effect: iframes get **fewer** permissions |

Every game now has a **declared sandbox profile** in `GAME_CATALOG`. Before this, the iframe
used one **hard-coded** attribute for every game, and the server sent **no**
`Permissions-Policy` — so third-party games silently got camera/microphone/location/fullscreen
under **browser defaults**, with nothing in the source saying so.

The list is now **closed** (`scripts`, `autoplay`, `fullscreen`, `pointer_lock`, `storage`);
undeclared means `scripts` only; a typo returns 500 with a reason. The header explicitly locks
14 features including `camera`, `microphone`, `geolocation`, `payment`. `allow-same-origin` is
**never** granted.

Takes the **principle** from e2b (a sandbox is a declared profile; undeclared means absent),
not its code and no new dependency. e2b runs code in server-side microVMs; here code runs in
the player's browser — replacing the iframe with a VM would change the whole architecture.

Decision: [`ADR-0034`](../docs/08-adr/ADR-0034-ho-so-sandbox-cho-game-ben-thu-ba.md).

### 2026-11-21 · `spec` · `yp-1.8` — Q4–Q6 resolved

| | |
|---|---|
| **Type** | `spec` |
| **Evidence** | [#117](https://github.com/lexuankhanh1612/MetaPump/pull/117) |
| **Impact** | Adds 6-genre category; `M3`/`M4` become runnable. No launches exist yet |

Adds §4.4a `genre_id` category (6 closed groups), §4.4b `θ_D7,C` anchored to the genre's
top 25%, §4.4c disclosure policy. Fixes `GATE_TABLE` still carrying `δ_k ≥ 800 bps` after `yp-1.7`.

### 2026-11-21 · `params` · `yp-1.7` — `BuildDiff` moved to an absolute measure

| | |
|---|---|
| **Type** | `params` |
| **Evidence** | [#116](https://github.com/lexuankhanh1612/MetaPump/pull/116) · `scripts/build_diff_granularity.mjs` |
| **Impact** | Milestone-unlock threshold changes. Large games no longer penalised |

`δ_k` (ratio) → `Δ_k = |S_k Δ S_{k−1}|` (chunk count), `θ_diff = 800 bps` → `θ_abs = 8` chunks.
Measured on 4 real games, 70 KB – 4.8 MB: adding 50 KB yields exactly 8 chunks in all four.

### 2026-11-21 · `breaking` — Rename `MetaPump` → `Game9K`

| | |
|---|---|
| **Type** | `breaking` |
| **Evidence** | [#119](https://github.com/lexuankhanh1612/MetaPump/pull/119) |
| **Impact** | **4 domain separators change bytes** ⇒ every signature under the old layout breaks. No bonds exist yet |

`METAPUMP_*` → `GAME9K_*`, `V1`/`V10` → `V2`/`V20`. Lengths preserved so offsets are
unchanged, but `terms_hash` changes. If launches had existed, a migration plan would be required.

### 2026-11-21 · `spec` — This log becomes the official disclosure channel

| | |
|---|---|
| **Type** | `spec` |
| **Evidence** | [#122](https://github.com/lexuankhanh1612/MetaPump/pull/122) · PO decision 2026-11-21 |
| **Impact** | Adds the §3 review process, `metrics` + `correction` types, §2 metric constraints |

---


### 2026-11-18 · `spec` · `adr-0035` — OpenRouter is a second reader, not an arbiter

| | |
|---|---|
| **Type** | `spec` |
| **Evidence** | `scripts/lib/decisions-openrouter.mjs` · `scripts/lib/decisions-openrouter.test.mjs` · `scripts/gate_decide.mjs` · `scripts/lib/gate-decide-cli.test.mjs` |
| **Impact** | **No** economic change, no new dependency, nothing on-chain, never runs in CI. **No real network call has been made** |

The `P0x-signoff.md` reader now has a **second provider**. OpenRouter serves the same
`noul`/`choice`/`score` primitive set that `decisions.mjs` already used, so answer parsing is
reusable. Three invariants: both keys present without `--provider` ⇒ **error**, never a silent
pick; missing key ⇒ **error**, never a silent fallback; **no** branch self-ticks
(`mayQuyet: false` even at `0.999`).

Two real bugs found while building this, both fixed and locked by tests: (1) one of my
conclusions was measured on a **mutated file** — the correct figure is **41.4%** of cases
diverging, not the 0 the wrong build reported; (2) `0.7 + 0.1` is `0.7999999999999999` in
IEEE-754, so **80% of the mass in the lower half** read as below the 0.8 threshold and landed
in `hoi` by mistake.

**Not run for real:** the sandbox has no `OPENROUTER_API_KEY`. The response shape comes from
documentation, and one test is **self-invalidating** — it goes red the moment anyone has a key,
forcing the ADR to be updated before it is trusted.

Decision: [`ADR-0035`](../docs/08-adr/ADR-0035-openrouter-cho-decisions-api.md).

### 2026-11-18 · `spec` · `adr-0036` — Two e2b sources: one piece of metadata wrong, one contract missing

| | |
|---|---|
| **Type** | `spec` |
| **Evidence** | `docs/08-adr/ADR-0036-hai-nguon-e2b-agent-va-contract.md` · `docs/10-opensource/README.md` |
| **Impact** | **No** economic change, no new dependency, nothing on-chain. **No** agent added |

The two sources do not teach us how to build agents — they expose two places where this repo is
wrong or incomplete.

**One wrong:** the license table lists `awesome-ai-agents` (CC BY-NC-SA 4.0) as unusable, but
`license.yml` only checks seven hard-coded repo names and does **not** check the NC/SA license
family. Removing the entire CC BY-NC-SA warning row from the table leaves **`license-audit`
green**.

**One missing:** three routes serving production — `/play/:game`, `/api/play/sdk`,
`/assets/:file` — are **absent** from `docs/03-api/openapi.yaml`. The contract is missing the
product's public surface.

Also noted: gates P01–P06 have **no ordering constraint**. Harmless today (all six unsigned), but
it becomes a real bug once signing starts.

Not taken: the CC BY-NC-SA content (NC + SA), e2b's interview figures as Game9K figures, and **no**
autonomous agent — ADR-0026 already answered that, and the e2b piece says agents need ~99.9%
reliability for enterprise, i.e. the opposite of putting one on the critical path.

Decision: [`ADR-0036`](../docs/08-adr/ADR-0036-hai-nguon-e2b-agent-va-contract.md).

### 2026-11-18 · `correction` · `kvu-2` — Game quality is tested by HUMANS; a fix to KVU-2 itself

| | |
|---|---|
| **Type** | `correction` |
| **Evidence** | `docs/00-framework/nguyen-ly-don-vi-khanh-tang-hai.md` §0, §1.4, §6.2 · `portal/test/play-sdk.test.mjs` |
| **Impact** | **No** economic change, nothing on-chain. Fixes a **misreading this document itself created** |

The first draft of KVU-2 placed `(model, version)` next to "unlock condition" as if it could
replace **real player hours**. **Wrong.** They are two different units: one is an **asset**
(unlocked by real players), the other a **measurement** (recorded by a machine). The repo already
had the right model for the first, long before this document — `play_sessions`,
`users.verified_minutes`, and the rule in `store.mjs`: if *"nothing binds that UUID to a human"*,
those minutes **do not count as verified**.

**A real hole found while fixing it:** `PLAY_SDK_VERSION` is declared and returned, but **no test
mentions it**. Deleting `version:` from `describeSdk()` leaves nothing red, and `sdkVersion` on
the route becomes `undefined`. Test added; mutation run ⇒ correctly red.

**"AI SDK" split into two:** a **third-party** SDK can only be *observed* (record which version
served a call); only **this repo's** SDK (`play-sdk.mjs`) can be *managed*. The first draft
collapsed the two.

### 2026-11-18 · `spec` · `adr-0037` + `kvu-2` — A list with no LICENSE, and the attestation unit

| | |
|---|---|
| **Type** | `spec` |
| **Evidence** | `docs/08-adr/ADR-0037-awesome-ai-sdks-khong-co-license.md` · `docs/00-framework/nguyen-ly-don-vi-khanh-tang-hai.md` · `docs/10-opensource/README.md` |
| **Impact** | **No** economic change, no new dependency, nothing on-chain. **No** agent added, **no** trend claim made |

**`awesome-ai-sdks` HAS NO LICENSE** — GitHub API returns `license: null`, the file tree has no
`LICENSE`. This is a harder case than CC BY-NC-SA: there is no file to grep, so `license.yml`
cannot detect it. The legal default is all-rights-reserved. Added to the license table as
`❌ Not usable (content)`, with an explicit note that it **differs** from `awesome-ai-agents`
(which does have a CC BY-NC-SA `LICENSE`), so the two are not merged again.

**Second tier of Khanh's Version Unit (KVU-2):** the audit unit of an AI measurement is
`(model, version)`, not "model". This is a **consequence** of the same premise as the original
KVU — you cannot price something that drifts — applied to a different kind of drifting thing.

**The "hot trend" half is NOT done, for a specific reason:** all three sources read (two e2b
catalogues, one survey) carry no install counts, no revenue, no growth figures. The survey has
only founder statements from interviews. A list made by the vendor, without numbers, is not
evidence of a trend — and "trend" is not what a protocol should optimise for. Instead: an
**observation** mechanism (a keyed attestation), not a **trend** claim.

Decision: [`ADR-0037`](../docs/08-adr/ADR-0037-awesome-ai-sdks-khong-co-license.md) ·
[`KVU-2`](../docs/00-framework/nguyen-ly-don-vi-khanh-tang-hai.md).

### 2026-11-18 · `spec` · `adr-0043` — Learning from `Awesome-FDE-Roadmap`: four adoptable, three not

| | |
|---|---|
| **Type** | `spec` |
| **Evidence** | `docs/08-adr/ADR-0043-hoc-tu-fde-roadmap.md` |
| **Impact** | **No** code change, no new dependency. One ADR plus one entry in `docs/gates/README.md` |

**The first MIT repo in this series.** After four consecutive `license: null` or GPL-3.0 hits
(`non4me/marble-race`, `non4me/marbles2d`, `livecade/marble-race-*`, `v0-task-manager`), this one is
readable and learnable. But it is a **curriculum**: 22 files, mostly a 55 KB `README.md`. Learn, do
not copy.

**A real gap, independent of that repo:** `test-strategy.md` §5 *Measuring quality* lists **9
metrics** (line coverage, mutation, flaky, fuzz…) and **0** about AI. `ADR-0038` §6 states it itself:
*"genre classification — ❌ **NOT MEASURED.** No human labels to compare against."* ⇒ The repo runs
an AI classifier in the request path and has **no measurement** for it.

**Adoptable:** a golden set of **≥ 200 human-labelled games** for `genre_id` plus a **per-class
confusion matrix** (not a single score), with a precision gate of 0.8 ⇒ below it, **disable** the
feature and fall back to `source: assumed`. This measures **the classifier against human labels**,
**not** game quality by AI.

**Forbidden — and this is the easiest place to get it wrong:** the FDE repo recommends
**Pairwise / Model-as-a-Judge**, which sounds like a natural fit for the existing **Blind Version
Duel**. But `ADR-0038` §5.2 forbids it: *"version quality is measured by real human play-hours… **Do
not** put an AI measurement into that chain."* The root reason is `KVU-2` §1.4: the audit unit of an
AI measurement is `(model, version)` — it measures the **model**, not the **game**.

**Not adopted:** the GCP stack (BigQuery/GKE/VPC SC/ADK/Vertex/LlamaParse — Game9K is Postgres +
ClickHouse + Solana + Valkey), and `web/` (Vite + React) — the portal is plain `node:http`.

**Checking backwards, and it is uncomfortable:** the FDE repo's **🚩 Red Flags** #1 is *"Data will be
ready in 2 weeks (It never is)"*. Game9K **shows that signal**: `θ_D7,C` for `idle-incremental` and
`multiplayer-arena` is `source: assumed`, and `percentile_C` needs **≥ 200 games/genre** while today
it is **0** — and those three parameters sit on the path of gate `M2`.

Decision: [`ADR-0043`](../docs/08-adr/ADR-0043-hoc-tu-fde-roadmap.md).

### 2026-11-18 · `spec` · `adr-0042` — Do not adopt `v0-task-manager`, do not use Supabase

| | |
|---|---|
| **Type** | `spec` |
| **Evidence** | `docs/08-adr/ADR-0042-v0-task-manager-va-supabase.md` |
| **Impact** | **No** code change, no new dependency, **no lines added**. One ADR plus one entry in `docs/gates/README.md` |

**Three independent reasons, each sufficient on its own:**

**① License `null` in both the fork and the upstream.** `gh api ... --jq .license` ⇒ `null`; the
upstream `dilums/v0-task-manager` is also `null`; **0 LICENSE files**. No license means
all-rights-reserved. The same boundary `ADR-0016` applied to five other repos.

**② No data layer.** Grepping the full tarball (89 blobs): `supabase` ⇒ **0 files**; `fetch(` /
`localStorage` / `axios` / `useSWR` ⇒ **0 hits**; `app/api/**` ⇒ **0 files**; task data is a
**constant in `useState`**. ⇒ There is no database to "move to Supabase" — the two halves of the
request do not connect.

**③ `portal/` already has the equivalent, and more.** A four-column Kanban board, a drawer with
`acceptance`, an append-only `issue_events` log, **branch + PR creation from a card**
(`/api/issues/:key/branch`), quality-gate linking (`gate` + `/handoff`), `policy.mjs` authorisation,
Postgres persistence, and **514 passing tests**. The other repo has **0 tests**.

**Supabase has been rejected in five places** (ADR-0015 line 142, `docs/10-opensource` lines 39 and
273, two decision notes). The technical reason: two auth systems ⇒ two `user_id` sources that cannot
be constrained; Supabase **is** Postgres, so it does not replace Postgres — it inserts a vendor
**between** the app and the source of truth about money; swapping `policy.mjs` for RLS costs 514 tests.

**Correction inside this ADR:** the first draft claimed *"`issues` has no `estimate`"*. Reading the
full `CREATE TABLE issues` shows **both `assignee_id` and `points` exist**. That was nearly reporting
a missing thing that was already there — §5 was fixed rather than left standing.

Decision: [`ADR-0042`](../docs/08-adr/ADR-0042-v0-task-manager-va-supabase.md).

### 2026-11-18 · `program` · `adr-0041` — Marble race for N viewers, and three things that cannot be done

| | |
|---|---|
| **Type** | `program` |
| **Evidence** | `starter-kit/src/engine/marble.mjs` · `starter-kit/marble.html` · `starter-kit/test/marble.test.mjs` (25 tests) · `starter-kit/test/dom/marble-boot.test.mjs` (5 tests) |
| **Impact** | **Code added**, **no** economic change, nothing on-chain. `game.html` **behaviour unchanged** |

**Done:** a new core `marble.mjs` for **2..256 racers**, one marble per viewer, deterministic in
`(seed, roster)`. Radius scales by `1/√N`, so 256 marbles **do not overlap** (r ≈ 4 px; r ≈ 15 px at
4 racers). `marble.html` is **35,293 B raw · 13,439 B gzip**, **0 external requests**.

**Obstacles: implemented, but SLOW-ONLY.** `factor` is hard-clamped to `[0.2, 1]` to preserve
**INV-04** (positions never decrease) — that invariant is what lets a viewer rewind and verify the
result. A "knock-back" would break it, so there is none. Trade-off: no last-second comeback from
last place.

**Realtime PK is REFUSED — for a legal reason, not a technical one.** A gift arriving after the race
starts is a **new input** ⇒ determinism lost ⇒ two rooms must be synchronised ⇒ **G2 → G1** (Decree
147/2024). `dua-vit-tiktok` §3 examined exactly this mechanism: *"affecting someone else's result…
easily read as betting"*. Replacement: gifts **settled before** the race, each room with its own
`obstacleCount` — determinism preserved.

**Two claims in the request do not match the repo, recorded rather than followed:**
① *"2 dinosaur games"* — `grep Jurassic` ⇒ **0 hits**; the repo has **one** (`game.html`), and
`Jurassic Sanctuary Sprint` was a file the PO attached — `ADR-0027` §5 measured it as having **no**
`Game9KBridge` and **0** mentions of YouTube. ② *"already has Gateway Multi-Tenant +
TikTok-Live-Connector v2 + youtube-chat"* — `grep` ⇒ **0 hits**; the TikTok connector is **AGPL-3.0**
and is therefore **deliberately** not bundled (`ADR-0027` §2).

**Four Marble Race reference repos, measured via the GitHub API:** `non4me/marble-race` **license
null** · `non4me/marbles2d` **null** · `livecade/marble-race-tiktok-live-game` **null** ·
`mwood77/YouTubePlays-vs-TwitchPlays` **GPL-3.0** and **not updated in 2.5 years**. All four ≤ 2 stars.

**A real bug a test caught:** MB-02 went red on the first run — the RNG is consumed in roster order,
so the same `seed` over the same **set** of racers but a different **array order** produced different
results, while `raceId` stayed identical. Fix: sort the roster by `id` **before** consuming the RNG.

Decision: [`ADR-0041`](../docs/08-adr/ADR-0041-marble-race-va-ba-gioi-han-cua-no.md).

### 2026-11-18 · `spec` · `q70`–`q74` — The growth unit is play, not measurement

| | |
|---|---|
| **Type** | `spec` |
| **Evidence** | `docs/12-decisions/2026-11-18-don-vi-tang-truong-va-mo-hinh-hoc.md` · `ADR-0040` §2.5 |
| **Impact** | **No** economic change, nothing on-chain, **no code added**. One decision note plus one correction in ADR-0040 §2.5 |

**Correction to ADR-0040:** §2 said selling play-packs early "collides with two rules" — it is
**three**. `tokenomics.md` §8 already forbids **presale before a curve exists** because it *"is
exactly where bots and VCs dump on retail"*. The distinction that decides it: pre-selling
**consumable items** (no secondary market ⇒ nothing to dump) differs from **preselling an economic
claim** (forbidden, and the reason still holds).

**"Stronger at testing than at play" — half right.** Right at the data layer: four of the seven
`M2` conditions are **quality measurements**, not growth. Wrong at the product layer: if testing is
**what gets sold**, then `N_sess`/`d̄_act`/`D_7` become **purchasable** — exactly what the mechanism
exists to prevent. The correct phrasing is *"turns play into verifiable data"*, which **requires**
real players.

**The blind duel is not the centre.** YP §4 already records its limit: it compares **two specific
builds**, and *"if both builds are bad, the duel still picks a winner"*. It cannot say whether a game
belongs in the catalogue — that is `Web Fit` (`M3`) and `percentile_C`.

**Learn from three models, not one:** Steam (behavioural data is the product) · Kickstarter (payer ≠
user, legitimate when selling **rewards** not **profit**) · Apple review (measure what people **do**,
not what they **say**). All three have solved *"non-players still pay without being deceived"*;
Game9K has not.

**Main finding — the revenue flow runs against the gate:** revenue comes from **token buyers**
(`tokenomics` §5: ~$285 per launch), yet the quality gate is designed to **reduce** the number of
buyers. That is a deliberate trade-off, but **nobody has computed**: *if the play gate filters out X%
of buyers, how many launches are needed to survive?* (`Q71`).

**"Which G group?" — unanswerable, and it should stay unanswerable.** `G1`–`G4` are **licensing**
classes (Decree 147/2024, Article 37), not **customer** classes. The right table for target customers
already exists under another name: `genre_id` (6 groups, §4.4a). The correct answer is a
**two-dimensional table**: `genre_id` decides whether `M2` is passable; `G` decides whether the game
may legally open in Vietnam. And the repo **does not define `G3`** — it is not written out here
because the source text has not been read (`Q73`).

Decision: [`2026-11-18-don-vi-tang-truong-va-mo-hinh-hoc.md`](../docs/12-decisions/2026-11-18-don-vi-tang-truong-va-mo-hinh-hoc.md).

### 2026-11-18 · `spec` · `adr-0040` — Descending price tiers: mechanism right, refund path open

| | |
|---|---|
| **Type** | `spec` |
| **Evidence** | `docs/08-adr/ADR-0040-ban-truoc-theo-bac-va-tang-seniority.md` |
| **Impact** | **No** economic change, nothing on-chain, **no code added**. One ADR plus one entry in `docs/gates/README.md` |

Four proposals, assessed separately because they do not carry the same weight. **Selling in
descending price tiers** is correct as a mechanism and has a measurable advantage over the bonding
curve: each later buyer **lowers the price for everyone already in**, instead of raising it for
them. But it does not *complement* the curve — it **conflicts** with it: buy at a low tier and sell
on the curve is free arbitrage, so one of the two must be chosen.

**An early revenue channel for studios** meets a real need (`M2` requires `N_sess ≥ 500` and
`N_duel ≥ 50`, which can take months) but collides with the **play gate** (`FUND-04`) and has **no
refund path for pre-orders**.

**Main finding:** `VGBC-4T` means *4 Tranches*, and the escrow is already split into four
milestones — so "splitting into a chain of assets" **already exists in the repo**. But grepping
`senior`/`subordinat` across `docs/11-whitepaper/` returns **nothing**: those are **escrow**
tranches (studio side), not **economic-claim** tranches (investor side). No rule says who is paid
first when the money runs short. That tier does not exist, and adding it makes the GA-blocking
question in `ADR-0011` heavier, not lighter.

**"Safer than a national bond" must be downgraded.** `kvu-chung-minh-bon-tang.md` §7 states that
H1–H3 are `PROVEN` only **at the model layer**, *"not yet runnable at the system layer — `programs/`
is still empty"*. The mechanism includes `HITL_curator`/`HITL_release` — there **are** humans on
the path. Grepping `zero-knowledge` in `docs/01-requirements/` and `docs/02-nfr/` returns
**nothing**. A national bond is backed by the power to tax; this is a conditional economic claim —
a **different kind of thing**, not a lesser one.

Decision: [`ADR-0040`](../docs/08-adr/ADR-0040-ban-truoc-theo-bac-va-tang-seniority.md).

### 2026-11-18 · `spec` · `adr-0039` — Hermes Agent + e2b: a sandbox for agents, NOT an automated process

| | |
|---|---|
| **Type** | `spec` |
| **Evidence** | `docs/08-adr/ADR-0039-hermes-agent-e2b-cho-quy-trinh-dev.md` · `AGENTS.md` §Tác nhân AI chạy lệnh |
| **Impact** | **No** economic change, nothing on-chain, **no line of code added**. One ADR and one convention section |

The question splits in two, because the halves differ in kind:

| Half | |
|---|---|
| A sandbox for agents (every shell command runs in a disposable VM) | ✅ **worth doing** |
| "Automating the dev process" (agent edits, signs gates) | ❌ **already forbidden in code** |

`hermes-plugin-e2b` is a **terminal backend**, not an agent: it dispatches shell commands into an E2B
sandbox. It does **not** decide what the agent may do, does not open PRs, does not sign gates. **MIT**,
unlike `awesome-ai-sdks` (`license: null`) and `awesome-ai-agents` (CC BY-NC-SA) in ADR-0037.

**The real match:** `portal/lib/sandbox-profile.mjs` already states this law for studio games —
*"not blocking the bad, but not granting the unrequested"*. The e2b plugin does that at the
infrastructure layer: `allow_internet_access: false` is **deny-all**, and **security posture is part of
sandbox identity** (tightening it ⇒ a new sandbox, never silently re-attaching to one running under the
old policy). Same lesson as KVU-2 §1.4: a configurable setting must be pinned into identity.

**Where it differs from ADR-0026:** the plugin needs Python **3.11+**, the repo runs 3.11 ⇒ **no** 3.12
blocker as with `agent-sdk`. It still needs `e2b`, `hermes-agent`, `E2B_API_KEY` — all **dev machine**
concerns, none of them CI.

**The hardest blocker: Q62a.** *Is network access from the dev machine allowed?* — unanswered since
ADR-0029. Hermes calls a model over the network. If Q62a is no, §4.1 steps 2 and 3 are void.

**Should not be done:** Hermes in CI (merge gates must be offline and deterministic); granting an agent
write access to `docs/` with auto-commit (ADR-0026 §4); `container_persistent: true` on two machines
sharing one E2B account (the plugin states this is unsupported).

**Not installed, not run, no network call.** Everything rests on the README and GitHub API metadata.

Decision: [ADR-0039](../docs/08-adr/ADR-0039-hermes-agent-e2b-cho-quy-trinh-dev.md).

### 2026-11-18 · `spec` · `q-adr38-a` + `q-adr38-b` — PO approves: OpenRouter reads submissions, route is READ-ONLY

| | |
|---|---|
| **Type** | `spec` |
| **Evidence** | `portal/lib/review-packet.mjs` · `portal/test/review-packet.test.mjs` (34) · `portal/test/review-route.test.mjs` (8) · openapi `reviewSubmission` · ADR-0038 §9 |
| **Impact** | **No** economic change, nothing on-chain. One **read-only** route added; **no** new approval path |

**Q-ADR38-b, PO answered YES (2026-11-23):** sending `manifest` + changelog + a path list to a third
party is acceptable. Those three are the **entire** scope; no file contents, no source code.

**§3 of ADR-0038 is implemented.** Route `GET /api/submissions/:id/review`, requires
`release.publish`. Three layers make "read-only" real:

1. **Schema.** `game_handoffs` has no column holding file contents ⇒ the route *cannot* send source
   code even if it wanted to. The boundary is enforced by the DB, not by a promise.
2. **Builder.** A `content` field slipped into the input array is dropped. A test deliberately passes
   a fake API key and asserts it never reaches the packet.
3. **Output.** No `ok`/`status`/`decision` field. `mayQuyet` is a constant, not a parameter.

Three `noul` questions: does the changelog match the changed files · is the version jump abnormal ·
any sign of dodging `base_sha256`. "Yes" means **"look at that part again"**, not "reject". A test
asserts none of them asks about game quality or "should we approve".

**A real bug caught by an existing gate:** the first draft imported
`../scripts/lib/decisions-openrouter.mjs`. `bundle.test.mjs` B-01 went red immediately — `vercel.json`
ships only `portal/**`, so that import works locally but returns **500 in production**. The transport
moved into `portal/`, plus a test pinning the shared constants (endpoint, default model).

**Second time my own test caught my own bug:** `fetchReviewAnswers` first returned a field named
`status` (the HTTP code). In a result about a submission, `status` **reads as approval state**. Renamed
to `httpStatus`.

**Not done:** no real OpenRouter call yet (sandbox has no key); the 0.5 threshold is **uncalibrated**;
not wired into the UI.

Decision: [ADR-0038 §9](../docs/08-adr/ADR-0038-openrouter-cho-game9k.md).

### 2026-11-18 · `correction` · `q-adr37-b` — The license column had never been checked against the API: 1/25 wrong

| | |
|---|---|
| **Type** | `correction` |
| **Evidence** | `docs/10-opensource/README.md` §2.1 · `scripts/check_license_table.py` rule 5 · ADR-0037 §5.2 |
| **Impact** | **No** economic change, nothing on-chain, nothing in `portal/`. One table row fixed and one CI rule added |

The `License (API)` column was typed by hand. Nobody had ever compared it to the API systematically.
Compared **25 repos** via `GET /repos/{owner}/{repo}` → `license.spdx_id`:

| Result | Count |
|---|---|
| Match | 21 |
| No LICENSE / `NOASSERTION` — API also `null` | 3 |
| **Mismatch** | **1** |
| Already checked by hand (`gamehub`) | 1 |

**The mismatch: `theshaneobrien/tickle`.** The table said `CC BY-NC-SA 4.0`; the API returns `null`,
`/license` is 404, and there is **no `LICENSE` file** — but `README.md` lines 185–187 say
`[CC BY-NC-SA](https://creativecommons.org/licenses/by-nc-sa/4.0/)`.

⇒ **"no LICENSE file" ≠ "no license"**. README, badges, and `package.json` can all be where the
author declares it. This weakens but does not break ADR-0037 §1: `e2b-dev/awesome-ai-sdks` has neither
a LICENSE nor any README mention — verified.

**More worrying than the 1/25:** the single mismatch happens to be a row whose **label was still
accidentally right** (❌, because NC). Had the label been wrong instead, no check in the repo would
have caught it — `check_license_table.py` checks *whether the label matches the recorded license*, not
*whether the recorded license is true*.

Added rule 5: the `⚠️ *API: null*` marker is mandatory on rows measured to have their license outside a
`LICENSE` file. The list is explicit because the first version of rule 5 only inspected rows that
existed — remove the marker and it goes quiet. That is the **third** time in the same file that mistake
was made.

**Still open:** rule 5 only covers repos already measured. A new row typed by hand still slips through.
That needs a **periodic review with a human signature**, not a CI gate — calling the API from CI needs a
token, hits rate limits, and licenses change.

Decision: [ADR-0037 §5.2](../docs/08-adr/ADR-0037-awesome-ai-sdks-khong-co-license.md).

### 2026-11-18 · `correction` · `q-adr36-a` + `q-adr37-a` + `q-adr38-c` — Three holes closed: CI checks licenses, and a test locks the approval path

| | |
|---|---|
| **Type** | `correction` |
| **Evidence** | `scripts/check_license_table.py` · `portal/test/game-handoff-invariant.test.mjs` · ADR-0036 §7.1 · ADR-0037 §5.1 · ADR-0038 §5.1 |
| **Impact** | **No** economic change, nothing on-chain, **no behaviour changed in `portal/`**. One new test file and one new CI script |

Three open questions answered in code, not in prose.

**Q-ADR36-a / Q-ADR37-a — license CI.** `license.yml` checked a list of **seven hard-coded repo
names**: it checked *"is name X in both the README and the ADR"*, not *"is X's license decided
correctly"*. Measured consequence: removing **all three** `CC BY-NC-SA 4.0 — ❌ Không` rows still
printed "✅ license risk register in sync". A **non-commercial-only** license vanished from the
document and nothing said so.

Replaced by `scripts/check_license_table.py`, which checks the **pair (license, usage, label)**:
a non-commercial / copyleft / unknown license may not carry a ✅ label; every row must have a
decision label; and a list of **license families that have been read and decided** must still be
present — a missing family is red.

Worth recording: **the first version of the new check still passed when all three CC BY-NC-SA rows
were removed** — exactly the hole it existed to catch. The first three rules only inspect rows that
**exist**, so deleting a row silences them. Rule four came out of that mutation test.

One rule was deliberately loosened: `Squads-Protocol/v4` is AGPL but is used as an **already-deployed
on-chain program** — ADR-0016 §"Problem 4" concluded no derivative work is created. A wrong rule gets
**switched off**, not fixed, so the exemption is written as: ✅ only when the label **states** the
usage that removes the obligation ("already deployed" / "no fork" / "no copy").

**Q-ADR38-c — a test that locks the approval path.** `canApproveSubmission` already had tests, but
testing a function cannot catch a **bypass**: a new route calling `decideHandoff` directly, an
`approveNow()` writing `'approved'` straight to the table, or giving `createSubmission` a `status`
parameter — the third is precisely what the comment in `store.mjs` warns about.

`portal/test/game-handoff-invariant.test.mjs` checks **at source level**: `UPDATE game_handoffs`
appears exactly once and inside `decideHandoff`; `createSubmission` has no `status` parameter; the
decide route checks permission **before** writing; `game-handoff.mjs` contains no SQL; the
`kind === 'ai'` branch precedes `can(...)`. All five were mutation-tested — all five fail, each for
its own reason.

**Not finished.** Q-ADR37-b remains open (the table still allows a row whose license nobody verified).
The new test does not catch SQL built by string concatenation, and does not prove the system is safe —
it is a fence around five known bypasses.

**Q-ADR38-b is still a legal question, not a technical one.** Whether `manifest` + changelog + a path
list may go to a third party under the studio contract is the PO's call.

Decision: [ADR-0036 §7.1](../docs/08-adr/ADR-0036-hai-nguon-e2b-agent-va-contract.md) · [ADR-0037 §5.1](../docs/08-adr/ADR-0037-awesome-ai-sdks-khong-co-license.md) · [ADR-0038 §5.1](../docs/08-adr/ADR-0038-openrouter-cho-game9k.md).

### 2026-11-18 · `spec` · `adr-0038` — OpenRouter for Game9K: read a submission, never approve it

| | |
|---|---|
| **Type** | `spec` |
| **Evidence** | `docs/08-adr/ADR-0038-openrouter-cho-game9k.md` · `portal/lib/game-handoff.mjs` |
| **Impact** | **No** economic change, nothing on-chain, **no line changed in `portal/`** |

Question: does OpenRouter apply to **Game9K** (the product, not the gate workflow)? Answer: **yes,
but narrower** — where it **reads and describes**, not where it **decides and measures**.

The real gap it fills: `validateSubmission` only checks **matching and invariants** (valid JSON,
`base_sha256` match, higher version, bundle not identical). It does **not** check whether the
**content contradicts itself** — a changelog saying "fixed audio bug" while the diff touches no
audio file. The PO reads that by hand, and that is where it drifts.

Three things it must **not** do: never approve (`ai_cannot_approve` already blocks it, and this
ADR **does not touch** that), never measure game quality (measured by **real player hours**,
`play_sessions`), never send studio source code to a third party (changelog + manifest + path list
suffice; sending code is a **legal decision** needing its own ADR).

Why Clef is ruled out **again**: it reads ~2,000 tokens of `state` and silently drops the rest — a
game bundle crosses that threshold quickly.

**Not run for real.** The sandbox has no `OPENROUTER_API_KEY`; category classification accuracy is
unmeasured, and there are no human labels to compare against.

Decision: [`ADR-0038`](../docs/08-adr/ADR-0038-openrouter-cho-game9k.md).

### 2026-11-18 · `spec` · `adr-0033` — Play SDK + Xsolla sandbox

| | |
|---|---|
| **Type** | `spec` |
| **Evidence** | [#155](https://github.com/lexuankhanh1612/MetaPump/pull/155) · `portal/lib/play-sdk.mjs` · `portal/lib/xsolla.mjs` · `scripts/check_play_ui.mjs` |
| **Impact** | Adds the `/play/:game` page and the Play SDK. **No economic change**: no token is issued, no real transaction occurs. No launches exist yet |

Adds an SDK for games running inside the portal: five functions that **share names** with a
Poki subset (`gameLoadingFinished`, `gameplayStart`, `gameplayStop`, `commercialBreak`,
`rewardedBreak`) — but it is **not the Poki SDK**, has not passed the Inspector, and shows no
ads. The reward is **verified play time**, counted by the SERVER (the client sends 5-second
deltas; cap of 240 minutes/day).

Adds an **Xsolla Pay Station** path, **sandbox only**. `XSOLLA_ENV=live` is rejected at three
layers, because `REQ-M5-009` (Must) forbids card/fiat purchases in phase 1. The webhook grants
an item exactly **once** per order. No new dependencies.

Decision: [`ADR-0033`](../docs/08-adr/ADR-0033-play-sdk-va-xsolla-sandbox.md).

## 6. Still open — requires counsel

PO has decided **yes** on disclosing figures. That does **not** replace legal review.
Three points still need US counsel **before the first disclosure**:

1. **Does monthly escrow/revenue disclosure count as a "projection" or "guidance"?**
   If read as a financial forecast, separate obligations attach.
2. **What disclaimer must accompany each metric entry?** (not investment advice; past
   figures do not guarantee future results)
3. **Filing/display obligations under Reg CF or state securities law**, if Game9K is
   deemed to be offering securities.

Until counsel opines, the log **may** carry aggregate figures, but each metric entry must
carry the line `Not yet legally reviewed` until that changes.

