# scripts/ — Fitness functions

Đây là *cơ chế tự kiểm tra của tài liệu*, không phải công cụ phụ.
Mỗi script mã hoá một luật trong [ai-agile-adoption](../docs/00-framework/ai-agile-adoption.md);
nếu luật bị vi phạm, **CI đỏ và PR không merge được**.

| Script | Luật được mã hoá | Fail khi |
|---|---|---|
| `check_links.py` | NFR-T-04 · docs-drift | Có link markdown nội bộ trỏ file không tồn tại |
| `check_anchors.py` | NFR-T-04 · docs-drift | Link đúng file nhưng `#mục` không tồn tại (slug kiểu GitHub) |
| `check_prototype.mjs` | P02 · prototype phải chạy | Màn hình không render, `data-go` sai, anchor chết, request ra ngoài, button ném lỗi |
| `check_bdd.py` | P01 · BDD traceability | Kịch bản không có ID, ID trùng, hoặc ID không được nhắc ở tài liệu khác |
| `check_adr_refs.py` | NFR-T-04 · quyết định phải được dẫn | Một ADR tồn tại mà không tài liệu nào tham chiếu ⇒ quyết định chết |
| `check_gates.py` | AI-Agile HITL | Gate file thiếu cấu trúc, hoặc **AI đã tự ký** (`☑` / `✅ APPROVED`) |
| `check_dbml_parity.py` | P03 · schema single source | `schema.sql` và `metapump.dbml` lệch danh sách bảng |
| `check_traceability.py` | P03 · screen → API | Screen không có trong bảng traceability, hoặc operationId mồ côi |
| `check_req_mapping.py` | P01 · không yêu cầu mồ côi | Một REQ trong PRD không có dòng mapping ở backlog §4 |
| `check_sprint_allocation.py` | P01/P06 · cam kết có ngày | Story không nằm trong sprint nào, hoặc điểm sprint lệch backlog |

## Chạy tất cả

```bash
for s in scripts/check_*.py; do echo "── $s"; python3 "$s" || exit 1; done
```

## Thêm một luật mới

1. Viết script trả `exit 1` khi luật bị vi phạm, in rõ **file:dòng** và **cách sửa**.
2. Thêm vào `.github/workflows/docs.yml` (hoặc workflow phù hợp).
3. Thêm một dòng vào bảng trên + một NFR/REQ tương ứng.
4. Không thêm check mà đội không hiểu — check không ai hiểu sẽ bị tắt sau 2 sprint.
