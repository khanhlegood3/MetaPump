#!/usr/bin/env python3
"""Kiểm file signoff có đủ cấu trúc: checklist, ô ký, lịch sử; và không có gate nào tự 'APPROVED' bởi AI.

Kiểm thêm (ADR-0028 §2.1): khi một mục bị từ chối, phải ghi **mã lý do**, không chỉ ghi
"fail". Một bảng chỉ có ✅/❌ không cho biết vì sao gate bị chặn, nên không sửa được chỗ
đáng sửa. Bốn mã hợp lệ: thieu_nguon · so_lieu_khong_kiem_duoc · mau_thuan · vuot_pham_vi.

Cách phát hiện: dòng kết thúc bằng "REJECTED" (không phải ô ký `☐ REJECTED`) phải có một mã
trong cùng dòng, dạng `[ma_ly_do]`.
"""
import glob, os, re, sys
os.chdir(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

required = ['## Checklist', '## Ký', 'Người ký', 'Quyết định', '## Lịch sử']

# Mã lý do hợp lệ — xem docs/gates/README.md §"Khi từ chối một mục"
REASON_CODES = {'thieu_nguon', 'so_lieu_khong_kiem_duoc', 'mau_thuan', 'vuot_pham_vi'}
problems = []
files = sorted(glob.glob('docs/gates/P*-signoff.md'))
for f in files:
    t = open(f, encoding='utf-8').read()
    for r in required:
        if r not in t: problems.append(f"{f}: thiếu '{r}'")
    if '☑' in t or '✅ APPROVED' in t:
        problems.append(f"{f}: có dấu hiệu được ký tự động — AI không được tự approve")
    if re.search(r'\|\s*Quyết định\s*\|.*APPROVED.*☑', t):
        problems.append(f"{f}: APPROVED đã được tick — phải do người ký")

    # Mỗi mục REJECTED phải có mã lý do. Bắt đầu dòng bằng "-" để chỉ xét checklist,
    # không xét ô ký `| Quyết định | ☐ APPROVED  ☐ REJECTED |`.
    for ln, line in enumerate(t.splitlines(), 1):
        st = line.strip()
        if not st.startswith('- ') or 'REJECTED' not in st:
            continue
        codes = re.findall(r'\[([a-z_]+)\]', st)
        if not codes:
            problems.append(f"{f}:{ln}: mục REJECTED thiếu mã lý do (cần một trong {sorted(REASON_CODES)})")
        elif not any(c in REASON_CODES for c in codes):
            problems.append(f"{f}:{ln}: mã lý do không hợp lệ {codes} (cần một trong {sorted(REASON_CODES)})")

print(f"gate signoff: {len(files)}")
if problems:
    for p in problems: print("❌", p)
    sys.exit(1)
print("✅ gate files hợp lệ, tất cả đang chờ người ký")
