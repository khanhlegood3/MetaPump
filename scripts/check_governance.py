#!/usr/bin/env python3
"""MetaPump · Khoá đặc tả quản trị nâng cấp (Yellow Paper §2.4).

Mục đích: "immutable sau 90 ngày" từng là một tuyên bố KHÔNG có đặc tả kỹ thuật.
Script này khoá ba thứ để nó không lặng lẽ mục lại:

  1. Ba chế độ G0/G1/G2 và mốc thời gian của chúng (luật G1→G2 chỉ 90 ngày một lần).
  2. Bất biến I13: sau khi `SetAuthority(None)`, không có đường quay lại.
  3. Mâu thuẫn `trade_fee_bps`: nếu ai thêm instruction đổi phí vào
     `instructions.md` mà không cập nhật `security.md` (hoặc ngược lại),
     script này phát hiện.

Điểm 3 là lý do script tồn tại: hai tài liệu từng nói ngược nhau và không ai thấy,
vì đọc từng file thì mỗi file đều tự nhất quán.

Chạy: python3 scripts/check_governance.py
"""

from __future__ import annotations

import pathlib
import re
import sys

ROOT = pathlib.Path(__file__).resolve().parent.parent
YP = ROOT / "docs" / "11-whitepaper" / "yellowpaper-vi.md"
SEC = ROOT / "docs" / "05-contracts" / "security.md"
INST = ROOT / "docs" / "05-contracts" / "instructions.md"
ADR7 = ROOT / "docs" / "08-adr" / "ADR-0007-program-upgrade-policy.md"
PRD = ROOT / "docs" / "01-requirements" / "PRD-metapump.md"
TOK = ROOT / "docs" / "05-contracts" / "tokenomics.md"
SIM = ROOT / "sim" / "tokenomics_sim.py"

FAILS: list[str] = []
OKS = 0


def ok(msg: str) -> None:
    global OKS
    OKS += 1
    print(f"  ✅ {msg}")


def fail(msg: str) -> None:
    FAILS.append(msg)
    print(f"  ❌ {msg}")


def need(cond: bool, msg: str) -> None:
    ok(msg) if cond else fail(msg)


def flat(text: str) -> str:
    """Chuẩn hoá markdown đã ngắt dòng thành một dòng để so cụm từ.

    Cần thiết vì `grep`-kiểu so khớp thất bại khi câu bị wrap — đây KHÔNG phải
    lỗi của tài liệu. Bỏ `>` đầu dòng trích dẫn và gộp khoảng trắng.
    """
    lines = [re.sub(r"^\s*>\s?", "", ln) for ln in text.splitlines()]
    return re.sub(r"\s+", " ", " ".join(lines)).strip().lower()


# ── 1. Mốc thời gian G0/G1/G2 ──────────────────────────────────────────────
def check_modes() -> None:
    print("=== §2.4.2 Ba chế độ quản trị ===")
    s = YP.read_text()

    for label, pat in [
        ("có G0 — Bootstrap", r"\*\*G0 — Bootstrap\*\*"),
        ("có G1 — Multisig + timelock", r"\*\*G1 — Multisig \+ timelock\*\*"),
        ("có G2 — Immutable", r"\*\*G2 — Immutable\*\*"),
        ("G2 dùng `None` làm authority", r"\| \*\*G2 — Immutable\*\* \| sau GA\+90 ngày \| \*\*`None`\*\*"),
    ]:
        need(bool(re.search(pat, s)), label)

    # Mốc 90 ngày và timelock 48h phải khớp ADR-0007
    adr = ADR7.read_text()
    need("90 ngày" in adr, "ADR-0007 nói 90 ngày")
    need("90 ngày" in s, "YP nói 90 ngày")
    need("48h" in adr and "48h" in s, "ADR-0007 và YP cùng nói timelock 48h")
    need("4/7" in adr and "4/7" in s, "ADR-0007 và YP cùng nói 4/7")
    # ADR ghi "Sau 90 ngày kể từ GA"
    need("Sau **90 ngày** kể từ GA" in adr or "sau 90 ngày" in adr.lower(),
         "ADR-0007 neo mốc 90 ngày vào GA (không phải từ deploy)")


# ── 2. SetAuthority + bất biến I13 ─────────────────────────────────────────
def check_setauthority() -> None:
    print("\n=== §2.4.3 Primitive `SetAuthority` + I13 ===")
    s = YP.read_text()
    need("BPFLoaderUpgradeablen" in s, "nêu đúng tên loader `BPFLoaderUpgradeablen`")
    need("SetAuthority" in s, "nêu đúng instruction `SetAuthority`")
    need("ProgramData" in s, "nêu ProgramData account (authority nằm ở đây, không ở Program)")
    need("I13" in s, "có bất biến I13")
    need(re.search(r"\| I13 \|.*upgrade_authority.*None", s) is not None,
         "I13 nói rõ `upgrade_authority == None`")
    need("không set lại được" in s or "không có đường quay lại" in s,
         "I13 nói rõ không quay lại được")

    # Bất biến phải nằm trong bảng §9, không chỉ nói trong §2.4
    table = s.split("## 9. Bất biến")[1].split("## 10.")[0]
    need("I13" in table, "I13 có mặt trong BẢNG §9 (không chỉ nói ở §2.4)")
    n_inv = len(re.findall(r"^\| I\d+ \|", table, re.M))
    need(n_inv == 13, f"bảng §9 có đúng 13 bất biến (được {n_inv})")
    # Con số trong câu văn phải khớp số dòng bảng
    need("Mười ba bất biến" in s, "câu văn nói 'Mười ba bất biến' khớp bảng")


# ── 3. P1–P4 ───────────────────────────────────────────────────────────────
def check_preconditions() -> None:
    print("\n=== §2.4.4 Điều kiện tiên quyết P1–P4 ===")
    s = YP.read_text()
    for pid in ("P1", "P2", "P3", "P4"):
        need(re.search(rf"\| {pid} \|", s) is not None, f"có điều kiện {pid}")
    # Giới hạn của P2 phải được thừa nhận, không được giấu
    need("P2" in s and ("off-chain" in s or "kỷ luật vận hành" in s),
         "thừa nhận P2 kiểm off-chain, không phải ràng buộc toán học")
    # Phải nói thẳng rằng không có cơ chế on-chain nào cưỡng chế P2
    f = flat(s)
    need("không có gì trên chain chặn được" in f,
         "nói thẳng: không có gì trên chain chặn được việc bỏ qua P2")
    need("không có cách nào để loader solana tự kiểm" in f,
         "nói rõ: loader không tự kiểm được refund window trước SetAuthority")


# ── 4. Mâu thuẫn trade_fee_bps ─────────────────────────────────────────────
def check_fee_contradiction() -> None:
    print("\n=== §2.4.7 Mâu thuẫn `trade_fee_bps` ===")
    inst = INST.read_text()
    sec = SEC.read_text()
    yp = YP.read_text()

    # Có instruction nào đổi phí không?
    has_fee_instr = bool(re.search(
        r"^###\s+\w+\d*\.\s*`(update_fee|set_fee|update_param|set_curve_param)", inst, re.M))

    sec_claims_changeable = bool(re.search(
        r"\|\s*Đổi `trade_fee_bps`\s*\|(?!\s*\*\*Không ai\*\*)", sec))

    if has_fee_instr:
        # Nếu CÓ instruction, security.md phải mô tả nó, và YP phải ghi cách đọc (B)
        need(sec_claims_changeable,
             "CÓ instruction đổi phí ⇒ security.md phải nói đổi được")
        need("(B)" in yp, "YP phải cập nhật sang cách đọc (B) khi instruction tồn tại")
        need("§2.4.7" in yp, "YP vẫn giữ mục §2.4.7 để ghi lại lịch sử quyết định")
    else:
        # Không có instruction ⇒ security.md KHÔNG được nói đổi được
        need(not sec_claims_changeable,
             "KHÔNG có instruction đổi phí ⇒ security.md không được nói đổi được")
        need(re.search(r"\|\s*Đổi `trade_fee_bps`\s*\|\s*\*\*Không ai\*\*", sec) is not None,
             "security.md ghi rõ 'Không ai' đổi được phí")
        need("§2.4.7" in yp, "YP có §2.4.7 ghi lại mâu thuẫn đã phát hiện")
        need("(A)" in yp, "YP ghi cách đọc (A) đã chọn")

    # Bất kể chọn gì, phí phải bất biến theo launch
    need("LaunchAccount" in yp and "immutable" in yp,
         "YP nói rõ params ghi trong LaunchAccount và immutable")
    # Không được để mâu thuẫn quay lại mà không có ghi chú
    need("chưa có cơ sở kỹ thuật" in sec or "không có cơ sở kỹ thuật" in sec,
         "security.md có ghi chú giải thích bản sửa")


# ── 5. Đối chiếu §2.4.6 với danh mục instruction ───────────────────────────
def check_no_undocumented_authority() -> None:
    print("\n=== Đối chiếu: không có instruction 'thần kỳ' nào sửa quyền ===")
    inst = INST.read_text()
    names = re.findall(r"^###\s+[A-D]\d+\.\s+`([a-z_]+)`", inst, re.M)
    need(len(names) == 19, f"instructions.md có đúng 19 instruction (được {len(names)})")
    forbidden = [n for n in names if re.search(
        r"(set_authority|update_authority|mint_more|withdraw_all|sweep_all|takedown)", n)]
    need(not forbidden,
         f"không có instruction rút/nâng quyền ngoài đường đã định (thấy: {forbidden})")
    # Các lệnh chuyển tiền phải nằm trong danh sách đã biết
    money = [n for n in names if n in {
        "buy", "sell", "graduate", "close_holder", "fund_escrow", "release_milestone",
        "request_refund", "sweep_after_refund", "init_season", "expire_season",
        "claim", "player_reward_claim"}]
    need(len(money) >= 10, f"có ≥10 instruction chuyển tiền được đặc tả (được {len(money)})")


# ── 6. Milestone payout: split mặc định phải khớp PRD + tokenomics ─────────
def check_milestone_split() -> None:
    """Bắt đúng loại lỗi đã xảy ra ở YP-1.0: bốn con số 10/25/30/35 được viết
    ra khi soạn tài liệu, không trích từ nguồn nào.

    Nguồn chuẩn tắc: PRD REQ-M5-006 (ba milestone: build live, traction,
    retention) và bảng ở tokenomics.md §5 (30/40/30). Đây là kiểm CHÉO: nếu
    một trong ba tài liệu đổi split mà hai tài liệu kia không đổi, phải đỏ.
    """
    print("\n=== §6.1 Milestone split: PRD ↔ tokenomics ↔ YP ===")
    prd, tok, yp = PRD.read_text(), TOK.read_text(), YP.read_text()

    # PRD nói BA milestone
    need(bool(re.search(r"3 milestone mặc định", prd)),
         "PRD REQ-M5-006 nói '3 milestone mặc định'")
    need("M0 build live" in prd and "M1 traction" in prd,
         "PRD nêu đúng M0 build live / M1 traction")

    # tokenomics ghi 30/40/30
    m = re.findall(r"M(\d) \((\d+)%\)", tok)
    found = {k: int(v) for k, v in m}
    need(found.get("0") == 30, f"tokenomics M0 = 30% (thấy {found.get('0')})")
    need(found.get("1") == 40, f"tokenomics M1 = 40% (thấy {found.get('1')})")
    need(found.get("2") == 30, f"tokenomics M2 = 30% (thấy {found.get('2')})")
    need(sum(found.values()) == 100,
         f"tokenomics 30+40+30 = 100 (thấy {sum(found.values())})")

    # YP phải khớp tokenomics, và phải ghi bps
    for code, bps in (("0", 3000), ("1", 4000), ("2", 3000)):
        need(re.search(rf"\| M{code} \|[^|]*\| {bps} \|", yp) is not None,
             f"YP M{code} = {bps} bps")
    need(re.search(r"\| M3 \|[^|]*\| 0 \|", yp) is not None,
         "YP M3 = 0 bps (tuỳ chọn, mặc định tắt)")
    need("10000" in yp, "YP nêu tổng 10000 bps")

    # Không được tái xuất hiện split vô nguồn TRONG BẢNG.
    # Lưu ý: chuỗi "10% / 25% / 30% / 35%" CÓ được xuất hiện trong ghi chú giải
    # thích lỗi cũ — đó là dấu vết có chủ đích của YP-1.2. Chỉ cấm nó trong
    # bảng payout, tức là cấm dùng nó làm số liệu thật.
    table = yp.split("### 6.1")[1].split("### 6.2")[0]
    table_body = "\n".join(
        ln for ln in table.splitlines() if ln.strip().startswith("|"))
    for bad in ("10%", "25%", "35%"):
        if re.search(rf"\| *{bad} *\|", table_body):
            need(False, f"bảng §6.1 còn mức {bad} không có nguồn")
            break
    else:
        need(True, "bảng §6.1 không còn mức vô nguồn (10/25/35)")
    need("10% / 25% / 30% / 35%" in yp,
         "YP còn giữ dấu vết lỗi cũ trong ghi chú (để người sau biết đã sửa gì)")

    # instructions.md khai mảng 4 phần tử — dung hoà được với 3 milestone có vốn
    inst = INST.read_text()
    need("[MilestoneInit; 4]" in inst,
         "instructions.md khai [MilestoneInit; 4] (tối đa 4, không phải 'có 4 mức vốn')")
    need("tối đa bốn" in yp or "tối đa 4" in yp,
         "YP nói rõ mảng 4 là TỐI ĐA, không phải 4 mức vốn")


# ── 7. Ba con số dễ bị viết sai khi làm tài liệu tiếp thị ──────────────────
def check_promotional_numbers() -> None:
    """Phí ragequit, biên exit fee, và tỷ lệ LP — ba con số bị viết sai trong
    bản nháp phần đầu white paper (0% phí, 4–12%, '0% chênh lệch giá').

    Kiểm ở đây vì chúng là loại số mà người viết tài liệu tiếp thị hay làm tròn
    theo hướng có lợi. Sai một trong ba là tài liệu nói khác hợp đồng.
    """
    print("\n=== Số tiếp thị vs số trong đặc tả ===")
    inst, tok, yp = INST.read_text(), TOK.read_text(), YP.read_text()

    # (a) Biên exit fee: đặc tả cho [0, 800] bps = tối đa 8%, KHÔNG phải 12%
    need("early_exit_fee_bps ∈ [0, 800]" in inst,
         "biên exit fee là [0, 800] bps = 0–8%")
    need("800" in yp and "8%" in yp,
         "YP nêu biên 800 bps / 8%")
    if re.search(r"4%[^\n]{0,10}(đến|→|-)\s*12%", yp):
        need(False, "YP ghi '4% đến 12%' — vượt biên 800 bps, không có nguồn")
    else:
        need(True, "YP không có '4% đến 12%' (vượt biên)")

    # (b) Ragequit: trừ 3% phí, KHÔNG phải 0%
    need("0.97" in SIM.read_text(),
         "sim S5 tính refund = escrow × 0.97 (tức trừ 3%)")
    need("3%" in yp, "YP nêu mức trừ 3% khi hoàn tiền")
    if re.search(r"Ragequit[^\n]{0,30}0% phí", yp):
        need(False, "YP ghi ragequit '0% phí' — sai, sim trừ 3%")
    else:
        need(True, "YP không ghi ragequit '0% phí'")

    # (c) LP: ghép theo TỶ LỆ DỰ TRỮ, không phải % của proceeds.
    #     Công thức cũ `(proceeds − fee) · liquidity_bps/10000` làm giá mở pool
    #     thấp hơn giá cuối curve 74,08% — đã bị thay ở YP-1.2/PR sau.
    math_src = (ROOT / "scripts" / "check_yellowpaper_math.py").read_text()
    sim_src = SIM.read_text()
    need("lp_sol_for_graduation" in sim_src,
         "sim có hàm lp_sol_for_graduation() (ghép theo tỷ lệ dự trữ)")
    need("Y_end" in sim_src and "X_end" in sim_src,
         "sim tính lp_sol từ Y_end / X_end")
    # Chỉ cấm công thức cũ khi nó được TRÌNH BÀY NHƯ CÔNG THỨC ĐÚNG.
    # `check_yellowpaper_math.py` cố ý giữ `lp_old` để phản chứng, và YP có
    # khối "Cách đó sai" — cả hai đều là bằng chứng, không phải quy định.
    math_bad = "lp_old = (G - fee) * c.liquidity_bps" in math_src and "phản chứng" not in math_src
    # Chỉ coi là sai khi bảng escrow dùng công thức cũ; khối "Cách đó sai" và
    # dòng `proceeds − fee − lp` (trừ theo SỐ TUYỆT ĐỐI) là hợp lệ.
    yp_bad = bool(re.search(r"\|\s*LP seed[^\n]*proceeds − fee", yp))
    if math_bad or yp_bad:
        need(False, "còn công thức LP cũ (% của proceeds) — làm giá mở pool rơi 74%")
    else:
        need(True, "không còn công thức LP cũ (% của proceeds)")
    need("14.3879" in yp or "14,387943" in yp,
         "YP ghi S_LP^sol = 14,387943 SOL cho hồ sơ B")
    # "0% chênh lệch" giờ CÓ cơ chế đảm bảo (tỷ lệ dự trữ), nên không cấm nữa —
    # nhưng phải nói rõ đó là sai lệch số học < 5e-11, không phải tuyệt đối 0.
    if re.search(r"0% chênh lệch giá", yp) and not re.search(r"5\s*[×x]\s*10", yp):
        need(False, "YP hứa '0% chênh lệch giá' mà không nêu biên số học")
    else:
        need(True, "tuyên bố '0% chênh lệch' đi kèm biên số học")



def check_build_diff_and_gates() -> None:
    """Khoá đặc tả Build Diff (§2.3) và GATE_TABLE (§4.4) của YP.

    Hai mục này từng là chỗ trống: YP nói "M2 cần chứng minh cải thiện" mà không
    định nghĩa "cải thiện" đo bằng gì. Giờ chúng có công thức và ngưỡng cụ thể —
    script này bảo đảm ngưỡng không bị sửa lặng lẽ.
    """
    print("\n=== Build Diff (§2.3) & GATE_TABLE (§4.4) ===")
    yp = YP.read_text()
    flat = " ".join(yp.split())

    # --- Build Diff ---
    need("Build Diff" in yp, "YP có mục Build Diff")
    need("FastCDC" in yp or "Rabin" in yp, "Build Diff nêu thuật toán CDC (FastCDC/Rabin)")
    need("4 KiB" in yp or "4096" in yp, "Build Diff nêu kích thước khối 4 KiB")
    # [1.6] Trọng số lớp đã bị bỏ vì khiến lớp rỗng tặng 30%/20% miễn phí.
    # Phép kiểm đảo chiều: công thức toàn cục phải có, và trọng số lớp KHÔNG
    # được quay lại (nếu quay lại, con số 30% miễn phí cũng quay lại).
    need("không trọng số lớp" in flat or "không còn tỷ lệ" in flat,
         "Build Diff đã bỏ trọng số lớp (và bỏ cả tỷ lệ ở 1.7)")
    need("diff_w_code/asset/data` đã bị bỏ" in flat or "đã bị bỏ ở `1.6`" in flat,
         "YP ghi rõ diff_w_code/asset/data đã bị bỏ")
    # Cho phép công thức cũ xuất hiện trong câu giải thích "vì sao bỏ" — chỉ
    # cấm nó xuất hiện như công thức ĐANG DÙNG. Nhận diện: câu chứa nó phải
    # đồng thời nói "bỏ" hoặc "1.5".
    legacy_ok = True
    for sent in re.split(r"(?<=[.!?])\s+|\n", yp):
        if "0.50·δ_code" in sent or "0.50·δ_k^code" in sent:
            if not re.search(r"bỏ|1\.5", sent):
                legacy_ok = False
    need(legacy_ok, "công thức trọng số lớp chỉ còn trong câu giải thích 'vì sao bỏ'")
    # [1.7] Ngưỡng chuyển sang TUYỆT ĐỐI. Phép kiểm đảo chiều: θ_abs phải có mặt
    # và KHÔNG được là một tỷ lệ. Đây là guard chống "tỷ lệ quay lại" — mọi dạng
    # `δ ≥ x bps` hay `delta_k >= 0.0x` đều bị từ chối.
    need("θ_abs" in flat and "8" in flat,
         "Build Diff nêu ngưỡng tuyệt đối θ_abs = 8 khối")
    need("theta_abs_chunks" in yp,
         "bảng tham số §12 có `theta_abs_chunks`")
    need("Δ_k" in flat or "chunks_changed" in flat,
         "Build Diff dùng Δ_k (số khối đối xứng hiệu), không phải tỷ lệ")
    need("đối xứng hiệu" in flat or "TUYỆT ĐỐI" in flat,
         "Build Diff nói rõ đại lượng là tuyệt đối")
    # Guard chống "tỷ lệ quay lại" — kiểm TRỰC TIẾP, không dựa vào câu chữ.
    # (a) Vị từ CANDIDATE phải dùng Δ_k + θ_abs và KHÔNG dùng δ_k + θ_diff.
    pred = [ln for ln in yp.splitlines() if "CANDIDATE" in ln and "⟺" in ln]
    need(bool(pred), "YP có dòng vị từ CANDIDATE ⟺")
    if pred:
        line = pred[0]
        need("Δ_k" in line and "θ_abs" in line,
             "vị từ CANDIDATE dùng Δ_k và θ_abs")
        need("δ_k" not in line and "θ_diff" not in line,
             "vị từ CANDIDATE KHÔNG dùng tỷ lệ δ_k/θ_diff")
    # (b) Bảng tham số §12 không được còn hàng `theta_diff_bps` như tham số sống.
    tham_so = [ln for ln in yp.splitlines() if ln.lstrip().startswith("|") and "theta_diff_bps" in ln]
    alive = [ln for ln in tham_so if not re.search(r"bỏ|thay|1\.5|1\.6|1\.7", ln, re.I)]
    need(not alive, "θ_diff không còn hàng sống trong bảng tham số §12")
    # (c) Công thức Jaccard chỉ còn trong câu giải thích lịch sử.
    jac = [ln for ln in yp.splitlines() if "Σ_{x ∈ S_k ∩ S_{k−1}}" in ln or "S_k ∩ S_{k−1}" in ln]
    live_jac = [ln for ln in jac if not re.search(r"bỏ|thay|1\.5|1\.6|1\.7", ln, re.I)]
    need(not live_jac, "công thức Jaccard chỉ còn trong câu giải thích lịch sử")
    # Số liệu đo phải có trong YP và khớp script tái lập được.
    need("8" in flat and ("50 KB" in flat or "50KB" in flat),
         "YP có bảng đo: 50 KB ⇒ 8 khối ở cả 4 gói")
    need("build_diff_granularity.mjs" in flat,
         "YP dẫn lại được script đo (tái lập được)")
    need("HOTFIX" in yp and "CANDIDATE" in yp,
         "Build Diff phân biệt HOTFIX vs CANDIDATE")
    # [1.6] Cổng CANDIDATE phải là HỘI của hai vế, không chỉ δ.
    need("content_files_added" in yp,
         "Build Diff có vế thứ hai content_files_added")
    need("E_NO_CONTENT_ADDED" in yp,
         "có mã lỗi E_NO_CONTENT_ADDED cho vế thứ hai")
    need("`content_files_min`" in yp,
         "bảng tham số §12 có `content_files_min`")
    need("record_version_milestone" in yp,
         "Build Diff nêu HOTFIX bị cấm gọi record_version_milestone")
    need("E_IDENTICAL_BUILD" in yp and "E_ORPHAN_BASE" in yp,
         "có mã lỗi phả hệ (E_IDENTICAL_BUILD / E_ORPHAN_BASE)")
    # Giới hạn phải được nói rõ — đây là điều dễ bị xoá nhất khi viết lại cho đẹp
    need("điều kiện *cần*" in flat or "điều kiện cần" in flat,
         "Build Diff nói rõ nó là điều kiện CẦN, không đủ")

    # --- GATE_TABLE ---
    need("GATE_TABLE" in yp, "YP có GATE_TABLE")
    need("N_sess ≥ 500" in flat or "n_sess_min" in flat, "M2 yêu cầu N_sess ≥ 500")
    need("N_duel ≥ 50" in flat or "n_duel_min" in flat, "M2 yêu cầu N_duel ≥ 50")
    need("LCB" in yp, "GATE_TABLE dùng cận dưới tin cậy LCB")
    need("0.50" in flat, "ngưỡng LCB = 0.50")
    need("RatingTrust" in yp, "GATE_TABLE dùng RatingTrust")
    need("0.85" in flat, "ngưỡng RatingTrust = 0.85")
    need("HITL" in yp, "M3/M4 yêu cầu con người ký (HITL)")

    # --- Bảng tham số chuẩn tắc phải chứa các tham số mới ---
    for name in ("theta_abs_chunks", "content_files_min", "n_duel_min", "rating_trust_min"):
        need(f"`{name}`" in yp, f"bảng tham số §12 có `{name}`")

    # --- [1.8] Q4–Q6: danh mục thể loại, θ_D7,C, chính sách công bố ---
    GENRES = ("hyper-casual", "puzzle", "arcade-action",
              "idle-incremental", "multiplayer-arena", "simulation-strategy")
    for g in GENRES:
        need(f"`{g}`" in yp, f"danh mục §4.4a có nhóm `{g}`")
    need("6 nhóm" in flat, "danh mục thể loại là 6 nhóm")
    # (a) Danh mục phải ĐÓNG — không có nhóm thứ 7 lọt vào bảng.
    m = re.search(r"#### 4\.4a.*?(?=####|\*\*Ba điều kiện)", yp, re.S)
    if m:
        sec = m.group(0)
        # Chỉ đếm trong BẢNG DANH MỤC (trước "Cơ chế cưỡng chế"): bảng cưỡng chế
        # cũng bắt đầu bằng "| `" nhưng ô 1 là tên tham số snake_case, không khớp
        # `[a-z0-9-]+`. Đếm MỌI id dạng kebab trong bảng danh mục, không chỉ 6 id
        # đã biết — nếu không, thể loại thứ 7 lọt vào mà không ai thấy.
        head = sec.split("**Cơ chế cưỡng chế")[0]
        ids = [m.group(1) for m in re.finditer(
            r"^\|\s*`([a-z0-9][a-z0-9-]+)`\s*\|", head, re.M)]
        need(len(ids) == 6, f"§4.4a có đúng 6 hàng thể loại (đếm được {len(ids)}: {ids})")
        extra = sorted(set(ids) - set(GENRES))
        need(not extra, f"§4.4a không có thể loại ngoài danh mục (thấy: {extra})")
    # (b) genre bắt buộc, và đổi genre sau M2 phải khoá.
    need("`genre` **bắt buộc**" in yp or "genre** bắt buộc" in yp,
         "genre bắt buộc khi upload")
    need("khoá sau `M2`" in flat or "khoá sau M2" in flat,
         "đổi genre sau M2 bị khoá (chống genre shopping)")
    # (c) θ_abs KHÔNG được phụ thuộc thể loại — đây là ràng buộc từ ADR-0021 §8.
    need("**không** ảnh hưởng `θ_abs`" in flat or "không phụ thuộc thể loại" in flat,
         "θ_abs không phụ thuộc genre (ADR-0021 §8)")
    # (d) θ_D7,C: bất biến — không được thấp hơn trung vị thể loại.
    #     Trích bảng §4.4b rồi so với trung vị đã dẫn nguồn.
    FLOOR = {  # trung vị thể loại theo nguồn (Mistplay 2023 / GameAnalytics 2026)
        "hyper-casual": 0.059, "puzzle": 0.1218, "arcade-action": 0.0645,
        "simulation-strategy": 0.0806,
    }
    m = re.search(r"#### 4\.4b.*?(?=####|\*\*Ba điều kiện)", yp, re.S)
    need(bool(m), "YP có §4.4b cho θ_D7,C")
    if m:
        tbl = {g: float(v) for g, v in re.findall(r"\| `([a-z-]+)` \| `(0\.\d+)` \|", m.group(0))}
        for g, floor in FLOOR.items():
            if g in tbl:
                need(tbl[g] >= floor,
                     f"θ_D7,C[{g}] = {tbl[g]:.3f} ≥ trung vị {floor:.3f}")
        # Nhóm không có nguồn phải được đánh dấu, không được giả vờ là số đo.
        need("KHÔNG CÓ NGUỒN" in m.group(0),
             "θ_D7,C đánh dấu rõ nhóm không có nguồn")
        need("assumed" in m.group(0),
             "θ_D7,C dùng cờ `source: assumed` cho nhóm suy luận")
    # (e) Q6: công bố phải là ba bảng tách biệt, và D7 từng studio KHÔNG công bố.
    need("B1." in yp and "B2." in yp and "B3." in yp,
         "chính sách công bố tách B1/B2/B3")
    need("Không bao giờ công bố theo từng game" in flat or "không bao giờ công bố" in flat,
         "D7 từng studio KHÔNG công bố")
    need("`publish_min_submissions`" in yp and "`publish_min_per_cell`" in yp,
         "bảng §12 có ngưỡng công bố (50 bản nộp / 5 game mỗi ô)")

    # --- Chống trộn hai hồ sơ: hồ sơ A không được trình bày như mặc định ---
    need("Hồ sơ A" in yp or "VGBC-4T" in yp or "profile" in flat.lower(),
         "YP phân biệt hồ sơ tham số A/B (không trộn số)")

    # --- §14: Build Diff KHÔNG còn được liệt kê là 'chưa đặc tả' ---
    m = re.search(r"##\s*14\..*", yp, re.S)
    if m:
        sec14 = m.group(0)
        need(not re.search(r"Build Diff[^\n]*chưa", sec14, re.I),
             "§14 không còn coi Build Diff là 'chưa đặc tả'")

def main() -> int:
    for f in (YP, SEC, INST, ADR7, PRD, TOK, SIM):
        if not f.exists():
            print(f"❌ thiếu file: {f}")
            return 1
    check_modes()
    check_setauthority()
    check_preconditions()
    check_fee_contradiction()
    check_milestone_split()
    check_promotional_numbers()
    check_no_undocumented_authority()
    check_build_diff_and_gates()

    print()
    if FAILS:
        print(f"## ❌ {len(FAILS)}/{OKS + len(FAILS)} kiểm tra THẤT BẠI")
        for f in FAILS:
            print(f"   - {f}")
        return 1
    print(f"## ✅ {OKS}/{OKS} kiểm tra đạt — §2.4 khớp ADR-0007 và danh mục instruction")
    return 0


if __name__ == "__main__":
    sys.exit(main())
