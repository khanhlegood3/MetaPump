/**
 * Phân quyền + cổng chặn của Project Owner (PO).
 *
 * Toàn bộ tệp này là HÀM THUẦN — không I/O, không thời gian, không random.
 * Lý do: đây là chỗ sai thì hậu quả nặng nhất (ai đó merge code vào main mà
 * không ai duyệt). Hàm thuần thì test được từng nhánh và không thể bị "lách"
 * bởi logic routing ở server.
 *
 * Mô hình quyền: 5 vai trò, quyền là tập hành động. Không có "superuser" ẩn —
 * chính PO cũng bị ràng buộc bởi luật chống tự duyệt.
 */

/** Vai trò theo thứ tự quyền tăng dần. */
export const ROLES = ['business', 'dev', 'ai_agent', 'maintainer', 'po'];

/** Loại chủ thể — quan trọng vì AI bị cấm ở một số hành động bất kể vai trò. */
export const ACTOR_KINDS = ['human', 'ai'];

/**
 * Bảng quyền. Mỗi hành động là một chuỗi `domain.verb`.
 * Cho phép thêm điều kiện riêng ở `guards` bên dưới.
 */
export const PERMISSIONS = {
  // đọc
  'project.read': ['business', 'dev', 'ai_agent', 'maintainer', 'po'],
  'issue.read': ['business', 'dev', 'ai_agent', 'maintainer', 'po'],
  'gate.read': ['business', 'dev', 'ai_agent', 'maintainer', 'po'],
  'business.view': ['business', 'dev', 'ai_agent', 'maintainer', 'po'],
  'audit.read': ['maintainer', 'po'],

  // tạo / sửa
  'issue.create': ['dev', 'ai_agent', 'maintainer', 'po'],
  'issue.comment': ['business', 'dev', 'ai_agent', 'maintainer', 'po'],
  'issue.edit': ['dev', 'ai_agent', 'maintainer', 'po'],
  'issue.assign': ['maintainer', 'po'],
  'issue.triage': ['maintainer', 'po'],

  // nhánh + PR
  'branch.create': ['dev', 'ai_agent', 'maintainer', 'po'],
  'pr.open': ['dev', 'ai_agent', 'maintainer', 'po'],
  'pr.review': ['maintainer', 'po'],       // người duyệt ≠ tác giả (xem guards)
  'pr.merge': ['po'],                       // CHỈ PO

  // gate + đóng việc
  'gate.sign': ['po'],                      // CHỈ PO
  'issue.close': ['po'],                    // đóng "đã xong" là quyền của PO
  'release.publish': ['po'],
  'member.grant_role': ['po'],
};

/**
 * Kiểm một hành động có được phép không.
 *
 * @param {object} p
 * @param {{id:string, role:string, kind:'human'|'ai'}} p.actor
 * @param {string} p.action       khoá trong PERMISSIONS
 * @param {object} [p.subject]    đối tượng bị tác động (issue/pr/gate)
 * @param {object} [p.context]    dữ liệu phụ (PR đã pass check? tác giả?)
 * @returns {{ok:boolean, reason:string, message:string}}
 */
export function can({ actor, action, subject = {}, context = {} }) {
  if (!actor || !actor.id) return deny('no_actor', 'Chưa đăng nhập.');
  if (!PERMISSIONS[action]) return deny('unknown_action', `Hành động "${action}" không tồn tại.`);

  // ---- Luật "AI không bao giờ" — kiểm TRƯỚC vai trò.
  //
  // Thứ tự này có chủ ý: một AI mang vai trò maintainer bị chặn vì BẢN CHẤT là
  // AI, không phải vì thiếu vai trò. Nếu báo "role_denied", người sửa sẽ đi cấp
  // thêm quyền — và vẫn hỏng. Lý do từ chối phải chỉ đúng chỗ chặn.
  const AI_NEVER = {
    'pr.review': ['ai_cannot_review', 'AI không được duyệt PR — kể cả khi vai trò là maintainer.'],
    'pr.merge': ['ai_cannot_merge', 'AI không được merge.'],
    'gate.sign': ['ai_cannot_sign_gate', 'AI không bao giờ được ký gate. Đây là nguyên tắc HITL.'],
    'issue.close': ['ai_cannot_close', 'AI không được đóng issue — chỉ đề xuất.'],
  };
  if (actor.kind === 'ai' && AI_NEVER[action]) {
    return deny(...AI_NEVER[action]);
  }

  const allowed = PERMISSIONS[action];
  if (!allowed.includes(actor.role)) {
    return deny('role_denied', `Vai trò "${actor.role}" không có quyền "${action}".`);
  }

  // ---- Luật chung: PO là chốt chặn cuối, nhưng không được tự duyệt việc của mình.
  if (action === 'pr.review') {
    if (subject.author_id && subject.author_id === actor.id) {
      return deny('self_review', 'Không được tự duyệt PR của chính mình. Cần người khác.');
    }
  }

  if (action === 'pr.merge') {
    if (!context.checks_passed) return deny('checks_not_green', 'CI chưa xanh — PO không được merge đè lên CI.');
    if (subject.author_id === actor.id) {
      // PO viết PR thì cần một maintainer review trước. Không có ngoại lệ.
      if (!context.reviewed_by_other) {
        return deny('po_self_merge_needs_review', 'PO là tác giả ⇒ cần ít nhất 1 maintainer đã duyệt trước khi merge.');
      }
    } else if (!context.approved_review) {
      return deny('no_approval', 'Chưa có review "approve" nào.');
    }
  }

  if (action === 'gate.sign') {
    if (context.gate_owner && context.gate_owner !== actor.id) {
      return deny('not_gate_owner', `Gate này do "${context.gate_owner}" sở hữu.`);
    }
    if (context.checklist_incomplete) {
      const n = context.checklist_incomplete;
      return deny('checklist_incomplete', `Còn ${n} mục checklist chưa đạt — gate không thể ký.`);
    }
  }

  if (action === 'issue.close') {
    if (context.has_open_linked_pr) {
      return deny('linked_pr_open', 'Còn PR đang mở liên kết với issue này.');
    }
  }

  if (action === 'pr.open') {
    // PR do AI tạo phải khai báo nguồn sinh, nếu không thì không truy vết được.
    if (actor.kind === 'ai' && !context.prompt_ref) {
      return deny('ai_pr_needs_prompt_ref', 'PR do AI tạo phải ghi `prompt_ref` (đường dẫn prompt đã dùng).');
    }
    if (!context.linked_issue) {
      return deny('pr_needs_issue', 'PR phải liên kết ít nhất một issue.');
    }
    if (context.branch_name && !branchMatchesIssue(context.branch_name, context.linked_issue)) {
      return deny('branch_mismatch', `Tên nhánh "${context.branch_name}" không chứa mã issue "${context.linked_issue}".`);
    }
  }

  if (action === 'issue.create') {
    // Bug do AI phát hiện phải ghi rõ mức tin cậy để người triage biết đọc thế nào.
    if (actor.kind === 'ai' && subject.type === 'bug' && !subject.ai_confidence) {
      return deny('ai_bug_needs_confidence', 'Bug do AI tạo phải có `ai_confidence` (low/medium/high) + bằng chứng.');
    }
  }

  return { ok: true, reason: 'allowed', message: '' };
}

const deny = (reason, message) => ({ ok: false, reason, message });

/**
 * Nhánh phải chứa mã issue. Chấp nhận `feat/m1-101-...`, `fix/MP-1003-...`, `ai/...`.
 * Không phân biệt hoa thường vì git cũng không.
 */
export function branchMatchesIssue(branch, issueKey) {
  if (!branch || !issueKey) return false;
  return branch.toLowerCase().includes(issueKey.toLowerCase());
}

/** Các hành động một vai trò có thể làm — dùng để UI ẩn/hiện nút. */
export function actionsFor(role) {
  return Object.entries(PERMISSIONS)
    .filter(([, roles]) => roles.includes(role))
    .map(([action]) => action);
}

/**
 * Vì sao một người không thấy nút? Trả lời bằng tiếng Việt để UI hiện tooltip.
 * Không dùng để quyết định quyền (quyết định là `can`), chỉ để giải thích.
 */
export const EXPLAIN = {
  role_denied: 'Vai trò của bạn không có quyền này.',
  ai_cannot_review: 'AI không được duyệt — cần người thật.',
  ai_cannot_merge: 'AI không được merge.',
  ai_cannot_sign_gate: 'Chỉ Project Owner ký gate.',
  ai_cannot_close: 'AI chỉ đề xuất, không đóng issue.',
  self_review: 'Không tự duyệt việc của mình.',
  po_self_merge_needs_review: 'Bạn là tác giả ⇒ cần 1 maintainer duyệt trước.',
  checks_not_green: 'CI chưa xanh.',
  no_approval: 'Chưa có ai duyệt.',
  checklist_incomplete: 'Checklist gate chưa đủ.',
  pr_needs_issue: 'PR phải gắn với một issue.',
  branch_mismatch: 'Tên nhánh không khớp mã issue.',
  ai_pr_needs_prompt_ref: 'PR do AI tạo phải ghi nguồn prompt.',
  ai_bug_needs_confidence: 'Bug do AI tạo phải ghi mức tin cậy.',
  linked_pr_open: 'Còn PR đang mở cho issue này.',
  not_gate_owner: 'Bạn không phải chủ gate này.',
};
