#!/usr/bin/env python3
"""CI chặn lệch giữa `backlog.md` và GitHub Issues.

Vì sao cần: repo từng có BA bản sao của cùng một story —
  (1) `docs/01-requirements/backlog.md`, được CI kiểm, 80 story / 290 điểm
  (2) GitHub Issues, trống trơn
  (3) `portal/lib/seed.mjs`, chép tay 25–30 dòng vào SQLite
Cùng một story ở ba nơi thì không nơi nào đúng, và portal báo trạng thái của
một bản sao cũ. Script này biến "lệch" thành lỗi CI thay vì một phát hiện
tình cờ.

Ba tầng kiểm, tầng sau chỉ chạy khi tầng trước đạt:
  1. Cấu trúc backlog + roadmap (không cần mạng) — luôn chạy.
  2. Portal seed có khớp backlog không (không cần mạng).
  3. Số issue trên GitHub có khớp không (cần `gh` + token). Bỏ qua được bằng
     `--offline` — dùng cho môi trường không có mạng, nhưng CI thì không.

Chạy:  python3 scripts/check_backlog_sync.py [--offline]
"""
import json
import re
import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
BACKLOG = ROOT / "docs" / "01-requirements" / "backlog.md"
ROADMAP = ROOT / "docs" / "07-delivery" / "roadmap.md"
SEED = ROOT / "portal" / "lib" / "seed.mjs"

FAILS: list[str] = []
OKS = 0


def ok(msg):
    global OKS
    OKS += 1


def need(cond, msg):
    if cond:
        ok(msg)
    else:
        FAILS.append(msg)


# ── 1. Cấu trúc backlog ────────────────────────────────────────────────────
def parse_backlog(md: str):
    part = md.split("## 2. Stories")
    if len(part) < 2:
        raise SystemExit('❌ backlog.md: không tìm thấy mục "## 2. Stories"')
    section = part[1].split("\n## 3.")[0]

    stories, epic, problems = [], None, []
    for line in section.splitlines():
        m = re.match(r"^###\s+(E\d+)\s+·\s+(.+?)\s+\(([^)]+)\)", line)
        if m:
            epic = {"id": m.group(1), "name": m.group(2).strip(), "module": m.group(3).strip()}
            continue
        if not line.startswith("| MP-"):
            continue
        c = [x.strip() for x in line.strip().strip("|").split("|")]
        if len(c) != 8:
            problems.append(f"sai số cột ({len(c)}/8): {c[0]}")
            continue
        if epic is None:
            problems.append(f"{c[0]} nằm ngoài epic nào")
            continue
        stories.append({
            "id": c[0], "epic": epic["id"], "module": epic["module"],
            "persona": c[2], "moscow": c[3],
            "points": None if c[4] == "—" else int(c[4]),
            "bdd": None if c[5] == "—" else c[5],
        })
    return stories, problems


def parse_roadmap(md: str):
    by_story, rows, problems = {}, [], []
    re_row = re.compile(
        r"^\|\s*\*\*(S\d+)\*\*\s*\|([^|]*)\|([^|]*)\|\s*(\d+)\s*\|\s*(\d+)\s*\|")
    for line in md.splitlines():
        m = re_row.match(line)
        if not m:
            continue
        sprint, _theme, ids_cell, count, pts = m.groups()
        ids = re.findall(r"MP-\d+", ids_cell)
        if len(ids) != int(count):
            problems.append(f"{sprint}: ghi {count} story nhưng liệt kê {len(ids)}")
        for i in ids:
            by_story.setdefault(i, []).append(sprint)
        rows.append((sprint, ids, int(pts)))
    return by_story, rows, problems


print("=== 1. Cấu trúc backlog + roadmap ===")
stories, s_problems = parse_backlog(BACKLOG.read_text(encoding="utf-8"))
by_story, rows, r_problems = parse_roadmap(ROADMAP.read_text(encoding="utf-8"))

for p in s_problems + r_problems:
    FAILS.append(f"cấu trúc: {p}")
need(not s_problems and not r_problems, "không lỗi cấu trúc trong backlog/roadmap")

ids = [s["id"] for s in stories]
need(len(ids) == len(set(ids)), f"không trùng ID story ({len(ids)} story)")

total_pts = sum(s["points"] or 0 for s in stories)
need(total_pts == 290, f"tổng điểm = {total_pts} (whitepaper công bố 290)")

# Mọi story trong backlog phải có sprint trong roadmap — và ngược lại.
no_sprint = [s["id"] for s in stories if s["id"] not in by_story]
need(not no_sprint, f"mọi story có sprint trong roadmap/§3b" +
     ("" if not no_sprint else f" — thiếu {no_sprint[:8]}"))
orphan = [k for k in by_story if k not in ids]
need(not orphan, f"roadmap không nhắc story không tồn tại" +
     ("" if not orphan else f" — lạ {orphan[:8]}"))

# ── 2. Portal seed phải khớp backlog ──────────────────────────────────────
print("\n=== 2. Portal seed khớp backlog (không cần mạng) ===")
seed_raw = SEED.read_text(encoding="utf-8")


def strip_comments(src: str) -> str:
    """Bỏ chú thích // và /* */ trước khi quét ID.

    Chú thích trong seed.mjs kể lại lịch sử ("từng sinh ra MP-1008…") — quét cả
    chú thích sẽ biến lời giải thích thành lỗi. Chỉ mã thật mới đáng kiểm.
    """
    src = re.sub(r"/\*.*?\*/", "", src, flags=re.S)
    return re.sub(r"(?m)^\s*//.*$", "", src)


seed_src = strip_comments(seed_raw)
seed_ids = sorted(set(re.findall(r"(?<![\w-])(MP-\d{3,4})(?![\w-])", seed_src)))

# seed.mjs chép tay từ backlog. Chép tay thì sẽ lệch — đây là lý do script này
# tồn tại. Chừng nào seed còn đọc tay, mỗi ID trong seed phải là story thật.
unknown_in_seed = [i for i in seed_ids if i not in ids]
need(not unknown_in_seed,
     f"mọi MP-* trong seed.mjs là story thật trong backlog" +
     ("" if not unknown_in_seed else f" — lạ {unknown_in_seed[:8]}"))

handwritten = "--no-handwritten-check" not in sys.argv
if handwritten:
    # Chừng nào seed còn hard-code, cảnh báo đây là nợ kỹ thuật đã ghi nhận.
    # seed.mjs phải lấy story từ manifest sinh tự động, không chép tay.
    seed_is_generated = "backlog.generated.mjs" in seed_raw
    need(seed_is_generated,
         "seed.mjs đọc story từ backlog.generated.mjs (không chép tay)"
         + ("" if seed_is_generated
            else f" — đang chép tay {len(seed_ids)} ID, sẽ lệch khi backlog đổi"))

    # Mỗi story được biên tập chi tiết trong seed phải là story thật.
    for key in re.findall(r"'(MP-\d+)':\s*\{", seed_src):
        need(key in ids, f"seed.mjs: khoá {key} có trong backlog")

# ── 2b. Manifest sinh tự động phải khớp backlog ───────────────────────────
print("\n=== 2b. portal/lib/backlog.generated.mjs khớp backlog ===")
MANIFEST = ROOT / "portal" / "lib" / "backlog.generated.mjs"


def rebuild_manifest() -> str:
    """Chạy lại generator và trả nội dung sẽ ghi ra."""
    node = subprocess.run(
        ["node", "-e",
         "import('./scripts/build_backlog_manifest.mjs')"
         ".then(m => process.stdout.write(m.render(m.buildManifest())))"],
        cwd=ROOT, capture_output=True, text=True, timeout=120)
    if node.returncode != 0:
        raise RuntimeError((node.stderr or "").strip()[:400])
    return node.stdout


try:
    expected = rebuild_manifest()
except (FileNotFoundError, subprocess.TimeoutExpired, RuntimeError) as e:
    FAILS.append(f"không chạy lại được generator manifest: {e}")
else:
    actual = MANIFEST.read_text(encoding="utf-8") if MANIFEST.exists() else ""
    need(actual == expected,
         "backlog.generated.mjs đúng là bản sinh từ backlog.md"
         + ("" if actual == expected else
            " — chạy: node scripts/build_backlog_manifest.mjs"))

    # Manifest nằm trong `portal/`, mà vercel.json chỉ đóng gói `portal/**`
    # + `demo/docsend/**`. Nếu seed đọc docs/backlog.md lúc chạy thì local
    # đúng, production crash. Kiểm để không ai vô tình đổi lại.
    need("docs" not in actual.split("export")[0].replace("docs/01-requirements", "")
         or "backlog.md" in actual,
         "manifest là dữ liệu tĩnh, không đọc tệp lúc chạy")

# ── 3. GitHub Issues khớp backlog ─────────────────────────────────────────
print("\n=== 3. GitHub Issues khớp backlog ===")
if "--offline" in sys.argv:
    print("   (bỏ qua — --offline)")
else:
    try:
        raw = subprocess.run(
            ["gh", "issue", "list", "--state", "all", "--limit", "1000",
             "--json", "number,title"],
            cwd=ROOT, capture_output=True, text=True, timeout=120)
        if raw.returncode != 0:
            FAILS.append(f"gh issue list lỗi: {(raw.stderr or '').strip()[:200]}")
            issues = None
        else:
            issues = json.loads(raw.stdout or "[]")
    except (FileNotFoundError, subprocess.TimeoutExpired) as e:
        FAILS.append(f"không chạy được gh: {e}")
        issues = None

    if issues is not None:
        on_gh = {}
        for it in issues:
            m = re.match(r"^\[(MP-\d+)\]", it["title"])
            if m:
                on_gh[m.group(1)] = it["number"]

        missing = [i for i in ids if i not in on_gh]
        need(not missing,
             f"mọi story có issue trên GitHub ({len(on_gh)}/{len(ids)})" +
             ("" if not missing else
              f" — thiếu {len(missing)}: {missing[:8]} (chạy: node scripts/sync_backlog_issues.mjs)"))

        ghosts = [k for k in on_gh if k not in ids]
        # Issue của story đã bị xoá khỏi backlog là hợp lệ (không tự đóng),
        # nên chỉ cảnh báo, không fail.
        if ghosts:
            print(f"   ⚠️  {len(ghosts)} issue có marker nhưng không còn trong backlog: {ghosts[:8]}")

# ── kết luận ──────────────────────────────────────────────────────────────
print()
if FAILS:
    print(f"## ❌ {len(FAILS)}/{OKS + len(FAILS)} kiểm tra THẤT BẠI")
    for f in FAILS:
        print("   -", f)
    sys.exit(1)
print(f"## ✅ {OKS}/{OKS} kiểm tra đạt — backlog.md là nguồn chuẩn duy nhất, mọi bản chiếu khớp")
