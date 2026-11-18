# HITL Gate Sign-offs

> Mỗi file `Pxx-signoff.md` là **cổng kiểm soát con người** cho phase tương ứng trong AI-Agile Framework.
> AI **không bao giờ** được tự đổi trạng thái sang 🟢. Chỉ người có tên trong `Owner` mới được ký.
> Ký = điền tên + ngày + commit hash + tick toàn bộ checklist. Bất kỳ mục nào không tick ⇒ **REJECTED**.

| Gate | Owner | Artifact | Trạng thái |
|---|---|---|---|
| [P01 Requirement](P01-signoff.md) | Product Owner | PRD, personas, backlog, BDD | 🟡 chờ ký |
| [P02 UX](P02-signoff.md) | PO + Lead Designer | IA, flows, screen specs, prototype | 🟡 chờ ký |
| [P03 API + Data](P03-signoff.md) | Tech Lead + Architect | OpenAPI, conventions, ERD, DDL | 🟡 chờ ký |
| [P04 Backend](P04-signoff.md) | Dev Lead | Code, tests, coverage | ⚪ chưa bắt đầu |
| [P05 NFR + WAF + Security](P05-signoff.md) | Principal Architect + Security | NFR, WAF gap, STRIDE, audit | 🟡 chờ ký (phần off-chain) |
| [P06 Deploy](P06-signoff.md) | Release Manager + PO | CI/CD, observability, runbook, drills | 🟡 chờ ký |

## Quy tắc

- Gate SLA: **24 giờ**. Quá SLA ⇒ escalate, **không** auto-approve.
- Reviewer không được là tác giả của artifact (AI sinh, người khác ký).
- Mọi reject phải có lý do cụ thể + mục nào fail. "Không thích" không phải lý do.
- Sau khi ký, commit hash được ghi lại ⇒ artifact sau đó thay đổi phải ký lại.

## Bằng chứng tự động (CI xanh ≠ gate pass)

| Gate | Bằng chứng máy kiểm được | Bằng chứng máy KHÔNG kiểm được (phải do người) |
|---|---|---|
| P01 | 77/77 REQ có mapping · 67 BDD có ID + truy vết · 73 story phân bổ đủ sprint | MoSCoW có đúng không · Q-01/Q-06 đã đóng chưa |
| P02 | 15/15 màn hình render · 70 button click không lỗi · 0 request ra ngoài · 0 anchor chết | Usability test 5 người · chất lượng copy |
| P03 | `redocly lint` 0 error · 78 operationId duy nhất · DDL parse 122 stmt · DBML ↔ SQL 39 bảng · 28/28 screen có endpoint | Idempotency có đúng chỗ không · event contract có đủ |
| P04 | (chưa có code) | Coverage · fuzz · differential test |
| P05 | 55 anchor link hợp lệ · mọi ADR được dẫn · sim S1–S9 PASS · 1.000 kịch bản curve không arbitrage | Threat model có bỏ sót · unit economics có thật |
| P06 | 6 gate file đủ cấu trúc · alert A01–A20 có runbook | Drill thật · staging soak · pen-test |

> Cột phải là lý do gate tồn tại. Nếu chỉ cần cột trái, sẽ không cần con người ký.

## Trạng thái hiện tại (cập nhật tay khi có thay đổi lớn)

```
P01  🟡  artifacts complete, 2 blocking open questions (Q-01, Q-06)
P02  🟡  prototype đã verify tự động (15/15 màn hình render, 0 button lỗi, 0 request ngoài);
     còn thiếu usability test với 5 người thật
P03  🟡  openapi lint pass (0 error), DDL parse pass, 39 bảng khớp DBML
P04  ⚪  chưa bắt đầu (code bắt đầu S1 off-chain, S6 on-chain)
P05  🟡  off-chain complete + C4 L1–L4; chờ ký ADR-0016 (license) & ADR-0017 (Anchor); on-chain chờ audit
P06  🟡  docs complete; chờ staging soak + rollback drill
```
