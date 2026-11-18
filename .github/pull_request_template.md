## Thay đổi gì

<!-- 1-3 dòng. Nếu là thay đổi lớn, link tới ADR. -->

## Gate nào được mở/đóng

- [ ] P01 Requirement — `docs/01-requirements/`
- [ ] P02 UX — `docs/02-ux/`, `prototype/`
- [ ] P03 API + Data — `docs/03-api/`, `docs/04-data/`
- [ ] P04 Backend — `programs/`, API code
- [ ] P05 NFR/WAF/Security — `docs/06-nfr/`
- [ ] P06 Deploy — `.github/`, `docs/07-delivery/`

## Checklist bắt buộc

- [ ] Docs đã cập nhật (living docs, không để drift)
- [ ] Test thêm/cập nhật; coverage không giảm
- [ ] Nếu đổi OpenAPI: `redocly lint` pass, bảng traceability đã cập nhật
- [ ] Nếu đổi schema: `schema.sql` + `metapump.dbml` + `erd.md` cùng cập nhật
- [ ] Nếu đổi tham số kinh tế: `python3 sim/tokenomics_sim.py` đã chạy lại, ADR đã cập nhật
- [ ] Nếu đổi program: program hash ghi lại, dry-run devnet đã chạy
- [ ] Runbook/alert đã cập nhật nếu có đường mới
- [ ] Không secret, không dữ liệu thật, không `unwrap()` trong on-chain code

## Bằng chứng

<!-- paste log test / screenshot / số liệu -->

## Rủi ro & rollback

<!-- Nếu fail, rollback thế nào? -->
