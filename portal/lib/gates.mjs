/**
 * Gate checklist — bản sao CƠ HỌC của §4 trong docs/00-framework/ai-agile-adoption.md.
 *
 * Chữ ở đây phải trùng khít tài liệu. `scripts/check_portal_gates.mjs` đọc cả
 * hai bên và fail nếu lệch một chữ — để "hiến pháp" không bị sản phẩm bỏ lại.
 *
 * `owner` là chữ trong tài liệu (có thể nhiều người, vd "PO + Lead Designer").
 * Quyền ký vẫn là của Project Owner — tài liệu §4 ghi owner từng gate, còn
 * portal quy về một chỗ ký duy nhất có tên, có thời điểm.
 */
export const GATE_SOURCE = 'docs/00-framework/ai-agile-adoption.md#4-hitl-gate-checklist-co-the-fail';

export const GATES = [
  {
    id: 'P01', name: 'Requirement sign-off', owner: 'Product Owner',
    items: [
      { id: 'P01.1', text: 'Mỗi tính năng trong backlog truy vết được về ≥ 1 JTBD hoặc ≥ 1 mục tiêu OKR.', auto: 'scripts/check_req_mapping.py' },
      { id: 'P01.2', text: '100% user story có acceptance criteria dạng BDD (`Given/When/Then`), ≥ 1 happy path + ≥ 1 negative path.', auto: 'scripts/check_bdd.py' },
      { id: 'P01.3', text: 'Mọi ambiguity được liệt kê ở PRD §11 (Assumptions & Open Questions) **kèm người quyết**.' },
      { id: 'P01.4', text: 'MoSCoW đã chốt; không có mục "Must" nào thiếu estimate.', auto: 'scripts/check_sprint_allocation.py' },
      { id: 'P01.5', text: 'Rủi ro pháp lý (token, revenue share, KYC) có owner và có phương án fallback.' },
    ],
  },
  {
    id: 'P02', name: 'UX sign-off', owner: 'PO + Lead Designer',
    items: [
      { id: 'P02.1', text: 'Mọi screen trong IA có spec: layout, state (empty/loading/error/disabled), responsive, a11y.' },
      { id: 'P02.2', text: 'Click-through được toàn bộ 6 luồng chính trong `prototype/` (không dead link).', auto: 'scripts/check_prototype.mjs' },
      { id: 'P02.3', text: 'Mọi CTA dẫn tới một API call hoặc một state transition có tên.', auto: 'scripts/check_traceability.py' },
      { id: 'P02.4', text: 'Contrast ≥ WCAG AA, keyboard-only đi hết luồng play → rate → claim.' },
      { id: 'P02.5', text: 'Copy tiếng Việt + tiếng Anh đã có (i18n keys), không hardcode chuỗi.' },
    ],
  },
  {
    id: 'P03', name: 'API + Data model sign-off', owner: 'Tech Lead + Architect',
    items: [
      { id: 'P03.1', text: '`redocly lint` pass, 0 error; mọi endpoint có `operationId`, schema lỗi, ví dụ.', auto: 'redocly lint' },
      { id: 'P03.2', text: 'Mọi màn hình P02 ánh xạ 1-1 tới endpoint (bảng traceability trong api-conventions §7).', auto: 'scripts/check_traceability.py' },
      { id: 'P03.3', text: 'DDL parse được trên PostgreSQL 16, mọi FK có index, mọi bảng có `created_at`.', auto: 'pglast' },
      { id: 'P03.4', text: 'Mọi mutation có idempotency key **hoặc** chứng minh được là idempotent tự nhiên.', auto: 'scripts/check_dbml_parity.py' },
      { id: 'P03.5', text: 'Event contract (telemetry, indexer) có schema version + backwards-compat policy.' },
    ],
  },
  {
    id: 'P04', name: 'Backend PR approval', owner: 'Dev Lead',
    items: [
      { id: 'P04.1', text: 'Coverage ≥ 80% dòng, ≥ 90% trên module tiền tệ (launchpad, rewards, payout).' },
      { id: 'P04.2', text: 'Không có secret trong diff (gitleaks pass).', auto: 'gitleaks' },
      { id: 'P04.3', text: 'Anchor: `anchor test` + fuzz ≥ 10k runs trên instruction chuyển tiền; không panic path.', auto: 'anchor test' },
      { id: 'P04.4', text: 'AI review summary đính kèm PR (SonarQube + tự động diff-risk).' },
    ],
  },
  {
    id: 'P05', name: 'Architecture review board', owner: 'Principal Architect + Security Lead',
    items: [
      { id: 'P05.1', text: 'STRIDE đầy đủ, mỗi threat có mitigation + test/alert tương ứng.' },
      { id: 'P05.2', text: 'WAF 5 pillar: mọi gap có quyết định "fix / accept (có ADR) / defer (có ngày)".' },
      { id: 'P05.3', text: 'Unit economics đã tính: cost/1k play hour, cost/1k claim, rent budget cho PDA.' },
    ],
  },
  {
    id: 'P06', name: 'Go-live approval', owner: 'Release Manager + PO',
    items: [
      { id: 'P06.1', text: 'Staging chạy ≥ 24h với synthetic traffic; SLO dashboard xanh.' },
      { id: 'P06.2', text: 'Rollback đã diễn tập ≤ 15 phút (có video/log).' },
      { id: 'P06.3', text: 'Program authority đã chuyển multisig; runbook in-chain emergency có trong repo.' },
    ],
  },
];

/** SLA cam kết ở §4: quá hạn thì escalate, KHÔNG tự động duyệt. */
export const GATE_SLA_HOURS = 24;

export const GATE_IDS = GATES.map((g) => g.id);

export function gateById(id) {
  return GATES.find((g) => g.id === id) || null;
}

/**
 * Tính trạng thái một gate từ dữ liệu thực.
 * @param {string} gateId
 * @param {{id:string, pass:boolean, evidence?:string, at?:string}[]} results  kết quả từng mục
 * @param {{signedBy?:string, signedAt?:string}} [signoff]
 */
export function gateStatus(gateId, results = [], signoff = null) {
  const sign = signoff || {};
  const gate = gateById(gateId);
  if (!gate) return { ok: false, error: 'unknown_gate' };

  const byId = new Map(results.map((r) => [r.id, r]));
  const items = gate.items.map((it) => {
    const r = byId.get(it.id);
    return {
      ...it,
      pass: r ? !!r.pass : null,      // null = chưa chạy
      evidence: r?.evidence || null,
      at: r?.at || null,
    };
  });
  const total = items.length;
  const passed = items.filter((i) => i.pass === true).length;
  const failed = items.filter((i) => i.pass === false).length;
  const notRun = items.filter((i) => i.pass === null).length;

  return {
    ok: true,
    gate: gate.id,
    name: gate.name,
    owner: gate.owner,
    items,
    total, passed, failed, notRun,
    ready: notRun === 0 && failed === 0,
    signed: !!sign.signedBy,
    signedBy: sign.signedBy || null,
    signedAt: sign.signedAt || null,
    // thanh tiến độ cho business user: 0..100
    percent: Math.round((passed / total) * 100),
  };
}

/** Trạng thái tổng của 6 gate — dùng cho dashboard lãnh đạo. */
export function programmeStatus(all = {}) {
  const gates = GATE_IDS.map((id) => gateStatus(id, all[id]?.results, all[id]?.signoff))
    .filter((g) => g.ok);
  const signed = gates.filter((g) => g.signed).length;
  const sum = gates.reduce((a, g) => a + (Number.isFinite(g.percent) ? g.percent : 0), 0);
  return {
    gates,
    signed,
    total: gates.length,
    percent: gates.length ? Math.round(sum / gates.length) : 0,
    blockedBy: gates.filter((g) => !g.ready && g.failed > 0).map((g) => g.gate),
  };
}
