#!/usr/bin/env python3
"""Khoá `params.toml` ↔ `yellowpaper-vi.md` §12 (nguồn chuẩn tắc).

Vì sao cần: `params.toml` là bản máy đọc được của §12. Nếu chỉ có file mà không
có phép kiểm, nó sẽ lệch khỏi YP trong vòng vài PR — đúng thứ đã xảy ra với
`GATE_TABLE` ở `yp-1.7` (đặc tả đổi sang Δ_k, bảng cổng vẫn ghi δ_k).

Phép kiểm này KHÔNG kiểm "số có đúng không" (điều đó do người quyết). Nó kiểm
ba thứ máy kiểm được:
  1. Mọi tham số trong file đều có trong §12, và ngược lại (không tham số mồ côi).
  2. Giá trị số khớp giữa hai nơi.
  3. Các bất biến phải giữ: θ_D7,C ≥ sàn thể loại, `publish_studio_d7 = false`,
     `theta_abs_chunks` không phụ thuộc thể loại, danh mục thể loại khớp.

Chạy: python3 scripts/check_params_toml.py
"""
from __future__ import annotations

import re
import sys
import tomllib
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
PARAMS = ROOT / "params.toml"
YP = ROOT / "docs" / "11-whitepaper" / "yellowpaper-vi.md"

OKS = 0
FAILS = 0


def ok(msg: str) -> None:
    global OKS
    OKS += 1
    print(f"  ✅ {msg}")


def fail(msg: str) -> None:
    global FAILS
    FAILS += 1
    print(f"  ❌ {msg}")


def need(cond: bool, msg: str) -> None:
    ok(msg) if cond else fail(msg)


def flat(text: str) -> str:
    return " ".join(text.split())


def main() -> int:
    print("=== params.toml ↔ YP §12 ===")

    if not PARAMS.exists():
        fail("params.toml tồn tại")
        print(f"\n## ❌ {FAILS}/{OKS + FAILS} kiểm tra THẤT BẠI")
        return 1
    ok("params.toml tồn tại")

    with PARAMS.open("rb") as f:
        cfg = tomllib.load(f)
    yp = YP.read_text(encoding="utf-8")
    fl = flat(yp)

    # §12 là nguồn chuẩn tắc — phải có mục đó.
    sec12 = re.search(r"## 12\. Tham số chuẩn tắc(.*?)(?=\n## |\Z)", yp, re.S)
    need(bool(sec12), "YP có §12 Tham số chuẩn tắc")
    if not sec12:
        print(f"\n## ❌ {FAILS}/{OKS + FAILS} kiểm tra THẤT BẠI")
        return 1
    s12 = sec12.group(1)

    # --- 1. Không tham số mồ côi -------------------------------------------
    # Mỗi khoá cấp 1 phải có tên tương ứng xuất hiện trong §12.
    NAMES = {
        "build_diff": ["theta_abs_chunks", "content_files_min", "cdc_chunk_bytes"],
        "genres": ["genre_id"],
        "theta_D7": ["theta_D7_by_genre"],
        "percentile": ["percentile_C_min", "percentile_min_samples"],
        "publish": ["publish_min_submissions", "publish_min_per_cell"],
    }
    for section, names in NAMES.items():
        need(section in cfg, f"params.toml có mục [{section}]")
        for n in names:
            need(f"`{n}`" in s12, f"§12 có tham số `{n}`")

    # Chiều ngược: tham số nào §12 khai là do `params.toml` kiểm thì phải có.
    for n in re.findall(r"\| `([a-z_0-9]+)`[^|]*\|[^|]*\|[^|]*\| `params\.toml` \|", s12):
        if n == "theta_D7_by_genre":
            need("theta_D7" in cfg, f"§12 khai `{n}` do params.toml kiểm")
        elif n == "percentile_min_samples":
            need(cfg.get("percentile", {}).get("min_samples_per_genre") is not None,
                 f"§12 khai `{n}` do params.toml kiểm")

    # --- 2. Giá trị số khớp giữa hai nơi -----------------------------------
    def val(path: str):
        """Lấy `value` của một tham số dạng bảng con `[a.b]`."""
        cur = cfg
        for part in path.split("."):
            cur = cur.get(part, {})
            if not isinstance(cur, dict):
                return None
        return cur.get("value")

    bd = cfg.get("build_diff", {})
    need(val("build_diff.theta_abs_chunks") == 8, "theta_abs_chunks = 8 trong params.toml")
    need(re.search(r"`theta_abs_chunks`[^|]*\|[^|]*8", s12) is not None,
         "§12 ghi θ_abs = 8 khối")
    need(val("build_diff.content_files_min") == 1, "content_files_min = 1")
    need(val("build_diff.cdc_chunk_bytes") == 4096, "cdc_chunk_bytes = 4096")

    need(val("percentile.C_min") == 0.60, "percentile_C_min = 0.60")
    need("`percentile_C_min` | `0.60`" in s12, "§12 ghi percentile_C_min = 0.60")
    need(val("percentile.min_samples_per_genre") == 200, "percentile_min_samples = 200")
    need("`percentile_min_samples` | `200`" in s12, "§12 ghi percentile_min_samples = 200")

    need(val("publish.min_submissions") == 50, "publish_min_submissions = 50")
    need("`publish_min_submissions` | `50`" in s12, "§12 ghi publish_min_submissions = 50")
    need(val("publish.min_per_cell") == 5, "publish_min_per_cell = 5")
    need("`publish_min_per_cell` | `5`" in s12, "§12 ghi publish_min_per_cell = 5")

    # [1.8] B4 — số liệu vận hành. PO chốt CÓ, nhưng chỉ tổng hợp + theo tháng.
    need(val("publish.publish_operating_metrics") is True,
         "publish_operating_metrics = true (PO chốt)")
    need("`publish_operating_metrics`" in s12, "§12 có `publish_operating_metrics`")
    need(val("publish.operating_metrics_min_launches") == 3,
         "operating_metrics_min_launches = 3 (chống lộ số một launch)")
    need(val("publish.operating_metrics_cadence") == "monthly",
         "operating_metrics_cadence = monthly")
    need(val("publish.legal_review_status") == "pending",
         "legal_review_status = pending (chặn công bố lần đầu)")

    # --- 3. Danh mục thể loại khớp §4.4a -----------------------------------
    genres = cfg.get("genres", {})
    order = genres.get("order", [])
    need(len(order) == 6, f"params.toml có đúng 6 thể loại (đếm được {len(order)})")

    sec44a = re.search(r"#### 4\.4a(.*?)(?=\n#### |\n\*\*)", yp, re.S)
    need(bool(sec44a), "YP có §4.4a danh mục thể loại")
    if sec44a:
        yp_genres = [m.group(1) for m in re.finditer(
            r"^\|\s*`([a-z0-9][a-z0-9-]+)`\s*\|", sec44a.group(1), re.M)]
        need(sorted(yp_genres) == sorted(order),
             f"danh mục §4.4a khớp params.toml (YP={yp_genres})")
    rules = genres.get("rules", {})
    need(rules.get("required_on_upload") is True, "genre bắt buộc khi upload")
    need(rules.get("locked_after_gate") == "M2", "genre khoá sau M2")
    need(rules.get("change_requires") == "HITL_curator",
         "đổi genre sau M2 cần HITL_curator")

    # --- 4. θ_D7,C: bất biến ≥ sàn thể loại --------------------------------
    td7 = cfg.get("theta_D7", {})
    cells = {k: v for k, v in td7.items() if isinstance(v, dict)}
    need(len(cells) == 6, f"θ_D7 có đúng 6 ô (đếm được {len(cells)})")
    need(set(cells) == set(order),
         "θ_D7 có ô cho đúng 6 thể loại trong danh mục")

    for g, cell in cells.items():
        v, floor = cell.get("value"), cell.get("floor")
        if v is None:
            fail(f"θ_D7[{g}] có `value`")
        elif floor is None:
            fail(f"θ_D7[{g}] có `floor`")
        else:
            # Bất biến: ngưỡng không được thấp hơn sàn của thể loại đó, nếu
            # không M4 mở cửa cho game dưới trung vị thể loại.
            need(v >= floor,
                 f"θ_D7[{g}] = {v:.3f} ≥ sàn {floor:.3f}")

    # Mỗi ô phải khai `source` — không được để trống xuất xứ.
    for g, cell in cells.items():
        need(cell.get("source") in {"measured", "derived", "assumed", "canon"},
             f"θ_D7[{g}] có `source` hợp lệ")
        if cell.get("source") == "assumed":
            # Ô suy luận phải nói rõ nó là giả thuyết, và không được có sàn
            # giả (sàn > 0 cho một số không có nguồn là tự bịa mốc so sánh).
            need("KHÔNG CÓ NGUỒN" in cell.get("basis", ""),
                 f"θ_D7[{g}] đánh dấu rõ 'KHÔNG CÓ NGUỒN'")
            need(cell.get("floor") == 0.0,
                 f"θ_D7[{g}] không có sàn giả (floor = 0)")

    assumed = sorted(g for g, c in cells.items() if c.get("source") == "assumed")
    need(len(assumed) == 2,
         f"đúng 2 ô `assumed` như YP ghi (thấy: {assumed})")

    # --- 5. Chính sách công bố: B3 không bao giờ bật ----------------------
    d7pub = cfg.get("publish", {}).get("publish_studio_d7", {})
    need(d7pub.get("value") is False, "publish_studio_d7 = false (B3 không bao giờ công bố)")
    # Không được có đường bật nóng: phải `immutable`, không phải `multisig`.
    need(d7pub.get("mutability") == "immutable",
         "publish_studio_d7 là immutable — không có đường bật kể cả multisig")
    need(val("publish.cadence") == "quarterly", "công bố theo quý, không theo tuần")

    # --- 6. θ_abs KHÔNG phụ thuộc thể loại (ADR-0021 §8) -------------------
    need(not any("genre" in k for k in bd),
         "[build_diff] không có khoá phụ thuộc thể loại")
    # `flat()` đã gộp khoảng trắng, nhưng câu trong YP có thể xuống dòng giữa
    # "không" và "phụ thuộc" — dùng regex cho bền thay vì so chuỗi.
    need(re.search(r"θ_abs[^.]{0,40}không[\s*]*phụ thuộc thể loại", fl) is not None,
         "YP nói rõ θ_abs không phụ thuộc thể loại")

    # --- 7. Chỉnh nóng: tham số phải nằm trong config, không hard-code -----
    # Mỗi bảng con có `mutability` riêng; đếm số tham số multisig để chắc file
    # thực sự là nơi chỉnh, không phải bản sao chết.
    multi = []

    def walk(node, prefix=""):
        for k, v in node.items():
            if isinstance(v, dict):
                if v.get("mutability") == "multisig":
                    multi.append(prefix + k)
                walk(v, prefix + k + ".")

    walk(cfg)
    need(len(multi) >= 10, f"có ≥ 10 tham số multisig trong config (thấy {len(multi)})")

    # Mọi tham số có số phải khai `source` — không được để con số vô chủ.
    for name in ("theta_abs_chunks", "content_files_min", "cdc_chunk_bytes"):
        need(bd.get(name, {}).get("source") is not None,
             f"build_diff.{name} có `source`")

    total = OKS + FAILS
    if FAILS:
        print(f"\n## ❌ {FAILS}/{total} kiểm tra THẤT BẠI")
        return 1
    print(f"\n## ✅ {OKS}/{total} kiểm tra đạt — params.toml khớp YP §12")
    return 0


if __name__ == "__main__":
    sys.exit(main())
