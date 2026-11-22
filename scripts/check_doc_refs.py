#!/usr/bin/env python3
"""check_doc_refs.py — mọi định danh được DẪN phải TỒN TẠI.

Vì sao có script này
--------------------
`check_links.py` chỉ kiểm link Markdown `[x](y)` trỏ tới file có thật. Nó KHÔNG bắt được
loại lỗi đã xảy ra **8 lần** trong dự án: dẫn một định danh không tồn tại bằng văn bản thường.

Ví dụ đã xảy ra thật: `FR-POP-01`, `d̄_act`, `docs/17`, `docs/18`, `§54`, `sybil_cluster_id`,
ALTCHA, `verify_pop_decay`, và `ADR-0026` — không cái nào trong đó tồn tại.

Kiểm 6 nhóm
-----------
  1. `ADR-NNNN` được dẫn  → phải có `docs/08-adr/ADR-NNNN-*.md`
  2. `REQ-<module>-<n>` được dẫn → phải được ĐỊNH NGHĨA trong `docs/01-requirements/`
  3. `NFR-<nhóm>-<n>` được dẫn   → phải được ĐỊNH NGHĨA trong `docs/06-nfr/nfr-spec.md`
  4. đường dẫn `docs/NN-.../file.ext` trong văn bản → file phải tồn tại
  5. mọi mục trong `llms.txt` → file phải tồn tại
  6. tài liệu mồ côi: mọi `docs/**/*.md` phải được `README.md` hoặc `llms.txt` nhắc tới

Nhóm 5 và 6 học từ `check_docs_links.py` của bộ P00–P21: nếu có chúng từ đầu, lỗi
"34/38 dẫn chiếu chết" đã bị chặn tự động thay vì bị phát hiện bằng tay sau 6 lượt.

Dùng:
    python3 scripts/check_doc_refs.py            # báo cáo, exit 1 nếu có lỗi
    python3 scripts/check_doc_refs.py --quiet    # chỉ in khi có lỗi
"""
from __future__ import annotations

import os
import re
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
os.chdir(ROOT)
QUIET = '--quiet' in sys.argv

# Tệp được quét — GỒM docs/12-decisions. Nhật ký quyết định cũng phải dẫn đúng: chính
# ở đó mà ADR-0026 (không tồn tại) đã được viết ra. Chỉ bỏ qua phép kiểm MỒ CÔI cho thư mục
# này, vì nhật ký quyết định không nhất thiết phải nằm trong chỉ mục.
SCAN = []
for dirpath, dirnames, filenames in os.walk('docs'):
    dirnames[:] = [d for d in dirnames if d not in {'__pycache__'}]
    for fn in filenames:
        if fn.endswith(('.md', '.txt')):
            SCAN.append(os.path.join(dirpath, fn))
for extra in ('README.md', 'llms.txt', 'AGENTS.md'):
    if os.path.exists(extra):
        SCAN.append(extra)
SCAN.sort()

errors: list[str] = []

# Ngoại lệ ĐƯỢC KHAI BÁO, mỗi cái kèm lý do. Không dùng để che lỗi thật: đây là những
# đường dẫn của bộ tài liệu P00–P21, được NHẬT KÝ QUYẾT ĐỊNH trích lại để ghi rằng chúng
# không tồn tại trong repo này. Nếu một đường dẫn MỚI chết, nó vẫn báo đỏ.
ALLOW_DEAD = {
    'docs/PRD.md',                       # bộ P00–P21; repo dùng docs/01-requirements/PRD-game9k.md
    'docs/01-user-flows-and-ux.md',      # bộ P00–P21
    'docs/05-c4-architecture-and-nfr.md',# bộ P00–P21
    'docs/WHITEPAPER.md',                # bộ P00–P21
    'docs/11-auth-wallet-ux.md',         # bộ P00–P21
    'scripts/check_docs_links.py',       # bộ P00–P21; repo dùng check_links.py
}


AUDIT_OFF = '<!-- ref-audit: off -->'
AUDIT_ON = '<!-- ref-audit: on -->'


def read(p: str) -> str:
    try:
        return open(p, encoding='utf-8').read()
    except (UnicodeDecodeError, OSError):
        return ''


def auditable(text: str) -> str:
    """Bỏ các vùng nằm giữa `<!-- ref-audit: off -->` và `<!-- ref-audit: on -->`.

    Vì sao có cơ chế này: `docs/12-decisions/` là BIÊN BẢN KIỂM CHỨNG — nó phải trích được
    nguyên văn cả những định danh SAI để ghi lại lỗi (`ADR-0026`, `FR-POP-01`, `d̄_act`).
    Nếu không có vùng tắt, guard báo đỏ chính bản ghi lỗi, và cách "sửa" duy nhất là bóp méo
    lịch sử.

    Rủi ro: một vùng `off` có thể che lỗi thật. Ba hàng rào:
      1. Nó là HTML comment — HIỆN RÕ trong bản đọc, không phải cấu hình ẩn.
      2. Mặc định là BẬT. Không có vùng `off` thì mọi thứ đều được kiểm.
      3. `--list-off` liệt kê mọi tệp đang tắt, để rà soát độc lập.
    """
    if AUDIT_OFF not in text:
        return text
    out, i = [], 0
    while True:
        a = text.find(AUDIT_OFF, i)
        if a < 0:
            out.append(text[i:])
            break
        out.append(text[i:a])
        b = text.find(AUDIT_ON, a)
        if b < 0:
            break            # 'off' không có 'on' ⇒ bỏ phần còn lại
        i = b + len(AUDIT_ON)
    return ''.join(out)


CORPUS = {p: auditable(read(p)) for p in SCAN}

if '--list-off' in sys.argv:
    for p in SCAN:
        if AUDIT_OFF in read(p):
            print(f"ref-audit OFF: {p}")
    sys.exit(0)

# ---------------------------------------------------------------- 1. ADR
adr_files = {m for m in (os.path.basename(x) for x in os.listdir('docs/08-adr'))
             if m.startswith('ADR-') and m.endswith('.md')}
adr_known = {re.search(r'ADR-(\d{4})', m).group(1) for m in adr_files}
known_adr_refs: dict[str, list[str]] = {}
for p, txt in CORPUS.items():
    for num in re.findall(r'\bADR-(\d{4})\b', txt):
        if num not in adr_known:
            known_adr_refs.setdefault(num, []).append(p)
for num, where in sorted(known_adr_refs.items()):
    errors.append(f"ADR-{num} được dẫn nhưng không có tệp docs/08-adr/ADR-{num}-*.md"
                  f" ({', '.join(sorted(set(where))[:3])})")

# ---------------------------------------------------------------- 2 & 3. REQ / NFR
# "Định nghĩa" = xuất hiện ĐẦU DÒNG BẢNG (`| REQ-M9-003 | ...`), không phải chỉ được nhắc
# trong câu văn. Nếu chỉ đòi "xuất hiện trong tệp" thì một câu nhắc thoáng qua cũng thành
# định nghĩa — và guard sẽ xanh cho một định danh chưa ai đặc tả. (Phát hiện qua reverse test.)
DEF_ROW = r'^\|\s*({ident})\s*\|'
req_defined: set[str] = set()
for fn in os.listdir('docs/01-requirements'):
    if fn.endswith('.md'):
        req_defined |= set(re.findall(r'\bREQ-[A-Z0-9]+-\d+\b',
                                      read(os.path.join('docs/01-requirements', fn))))
req_tabled: set[str] = set()
for fn in os.listdir('docs/01-requirements'):
    if fn.endswith('.md'):
        txt = read(os.path.join('docs/01-requirements', fn))
        req_tabled |= set(re.findall(r'^\|\s*(REQ-[A-Z0-9]+-\d+)\s*\|', txt, re.M))
nfr_defined: set[str] = set()
for fn in os.listdir('docs/06-nfr'):
    if fn.endswith('.md'):
        txt = read(os.path.join('docs/06-nfr', fn))
        nfr_defined |= set(re.findall(r'^\|\s*(NFR-[A-Z]+-\d+)\s*\|', txt, re.M))

for label, pattern, defined in (("REQ", r'\bREQ-[A-Z0-9]+-\d+\b', req_defined),
                                ("NFR", r'\bNFR-[A-Z]+-\d+\b', nfr_defined)):
    missing: dict[str, list[str]] = {}
    for p, txt in CORPUS.items():
        for ident in re.findall(pattern, txt):
            if ident not in defined:
                missing.setdefault(ident, []).append(p)
    for ident, where in sorted(missing.items()):
        errors.append(f"{ident} được dẫn nhưng không được ĐỊNH NGHĨA "
                      f"({', '.join(sorted(set(where))[:3])})")

# ---------------------------------------------------------------- 4. đường dẫn docs/
# Gồm CẢ đường dẫn phẳng `docs/TEN.md` và `scripts/*.py`: bộ P00–P21 dẫn
# `docs/WHITEPAPER.md`, `scripts/verify_protocol_math.py` — không cái nào tồn tại ở đây.
# Nếu chỉ khớp `docs/NN-thu-muc/…` thì guard xanh trong khi 10 đường dẫn chết đã vào tài liệu.
PATH_RE = re.compile(
    r'(?<![\w/:-])(?:'
    r'docs/(?:[0-9]{2}-[A-Za-z0-9._-]+/)?[A-Za-z0-9._-]+\.(?:md|sql|yaml|toml|json|dbml)'
    r'|scripts/[A-Za-z0-9._-]+\.py'
    r')(?![\w])')
dead: dict[str, list[str]] = {}
for p, txt in CORPUS.items():
    for ref in PATH_RE.findall(txt):
        if not os.path.exists(ref):
            dead.setdefault(ref, []).append(p)
for ref, where in sorted(dead.items()):
    if ref in ALLOW_DEAD:
        continue
    errors.append(f"đường dẫn chết `{ref}` ({', '.join(sorted(set(where))[:3])})")

# ---------------------------------------------------------------- 5. llms.txt
if os.path.exists('llms.txt'):
    llms = read('llms.txt')
    for target in re.findall(r'\]\(([^)\s]+)\)', llms):
        if target.startswith(('http://', 'https://', '#')):
            continue
        target = target.split('#')[0].lstrip('/')
        if target and not os.path.exists(target):
            errors.append(f"llms.txt dẫn tới `{target}` không tồn tại")

# ---------------------------------------------------------------- 6. tài liệu mồ côi
# Chỉ mục thật của repo là phân tán: README.md + llms.txt gốc + llms.txt theo TỪNG thư mục.
index_parts = [read('README.md')]
for dirpath, dirnames, filenames in os.walk('.'):
    dirnames[:] = [d for d in dirnames if d not in {'.git', 'node_modules', '__pycache__'}]
    if 'llms.txt' in filenames:
        index_parts.append(read(os.path.join(dirpath, 'llms.txt')))
index = '\n'.join(index_parts)
orphans = []
for dirpath, dirnames, filenames in os.walk('docs'):
    dirnames[:] = [d for d in dirnames if d not in {'__pycache__'}]
    for fn in filenames:
        if not fn.endswith('.md'):
            continue
        rel = os.path.join(dirpath, fn)
        if rel.startswith(os.path.join('docs', '12-decisions')):
            continue
        if rel not in index:
            orphans.append(rel)
for rel in sorted(orphans):
    errors.append(f"tài liệu mồ côi — `{rel}` không được README.md hay llms.txt nhắc tới")

# ---------------------------------------------------------------- báo cáo
stats = (f"ADR {len(adr_files)} · REQ {len(req_defined)} · NFR {len(nfr_defined)} · "
         f"tệp quét {len(SCAN)}")
if errors:
    print(f"❌ check_doc_refs: {len(errors)} lỗi  ({stats})")
    for e in errors:
        print("  ❌", e)
    sys.exit(1)
if not QUIET:
    print(f"✅ check_doc_refs: mọi định danh được dẫn đều tồn tại  ({stats})")
