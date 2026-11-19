/**
 * Dữ liệu mẫu — phản ánh TRẠNG THÁI THẬT của repo ở commit hiện tại, không phải demo đẹp.
 *
 * Đọc từ repo: 80 story / 290 điểm, 99 operation, 45 bảng, 18 ADR, 79 BDD.
 * Gate P01→P03 đang "AI-COMPLETE · chờ ký"; P04 chưa bắt đầu (roadmap S6).
 * Nếu bạn thấy số ở đây lệch với tài liệu, sửa seed — đừng sửa tài liệu cho khớp.
 */
export function seed(portal) {
  // Email dùng domain ví dụ — cùng luật với demo/docsend: không email thật trong fixture.
  const po = portal.addMember({ name: 'Lexuankhanh1612', email: 'owner@example.org', role: 'po', kind: 'human' });
  const arch = portal.addMember({ name: 'Principal Architect', role: 'maintainer', kind: 'human' });
  const dev1 = portal.addMember({ name: 'Dev Hà Nội', role: 'dev', kind: 'human' });
  const ba = portal.addMember({ name: 'Business Analyst', role: 'business', kind: 'human' });
  const agent = portal.addMember({
    name: 'Claude Code', role: 'ai_agent', kind: 'ai', agentName: 'claude-code',
  });
  // AI được cấp vai trò maintainer — để chứng minh luật chặn theo `kind` là thật,
  // không phải chỉ ẩn nút. Vai trò cho phép duyệt; bản chất AI vẫn bị chặn.
  portal.addMember({ name: 'AI Reviewer', role: 'maintainer', kind: 'ai', agentName: 'reviewer-ai' });

  const I = (o) => portal.createIssue({ author_id: po.id, author_kind: 'human', ...o });

  /* ---------- backlog thật, lấy từ backlog.md (E10 + vài mục đại diện) ---------- */
  const issues = [
    I({
      key: 'MP-1001', type: 'feature', title: 'Tạo hồ sơ dự án + upload PDF cho game',
      body: 'Studio tạo dossier thuộc một game, upload PDF ≤ 40MB, hệ thống băm SHA-256 và đếm trang.',
      acceptance: 'Upload PDF thật, sai magic bytes bị từ chối 415, tên file bị bỏ path traversal, sha256 dài 64 hex.',
      module: 'M11', gate: 'P01', status: 'done', points: 5, labels: ['feat', 'area:m11'],
    }),
    I({
      key: 'MP-1003', type: 'feature', title: 'Tạo link chia sẻ public/email/private',
      body: 'Token chỉ hiện một lần, DB chỉ lưu sha256(token). Passcode áp dụng cho mọi chế độ.',
      acceptance: 'Link public mở được không cần email; link email cần mã 6 số; link private chặn email lạ.',
      module: 'M11', gate: 'P03', status: 'in_review', points: 5, labels: ['feat', 'area:m11'],
      assignee_id: dev1.id,
    }),
    I({
      key: 'MP-1004', type: 'feature', title: 'Watermark động theo phiên xem',
      body: 'Mỗi lượt xem sinh mã WM-XXXX-XXXX, in email + giờ + mã lên mọi trang.',
      acceptance: 'Hai lượt xem liên tiếp cho hai mã khác nhau; tra ngược mã ra đúng email và thời điểm.',
      module: 'M11', gate: 'P04', status: 'in_progress', points: 5, labels: ['feat', 'area:m11'],
      assignee_id: agent.id, prompt_ref: 'prompts/m11-watermark.md',
    }),
    I({
      key: 'MP-1008', type: 'bug', title: 'Link private cho phép email lạ tự tạo dòng viewer',
      body: 'Người lạ gõ email ⇒ hệ thống tạo dòng viewer ⇒ dòng đó bị coi là "đã mời" ⇒ vào được. Mức độ: chặn GA nếu chưa sửa.',
      acceptance: 'Email không có trong danh sách mời nhận cùng thông điệp như email tồn tại; không tạo dòng mới.',
      module: 'M11', gate: 'P04', status: 'done', points: 3, labels: ['bug', 'area:m11', 'severity:high'],
      ai_confidence: 'high', author_kind: 'ai', author_id: agent.id,
      prompt_ref: 'prompts/m11-security-review.md', assignee_id: dev1.id,
    }),
    I({
      key: 'MP-1009', type: 'bug', title: 'Rate limiter dùng chung giữa các server instance',
      body: 'Đặt ở phạm vi module ⇒ test chạy song song ăn hết quota của nhau. Đã chuyển vào trong createServer().',
      acceptance: 'Hai server instance độc lập có bộ đếm riêng; test rate limit không ảnh hưởng test khác.',
      module: 'M11', gate: 'P04', status: 'done', points: 2, labels: ['bug', 'area:m11'],
      author_kind: 'ai', author_id: agent.id, prompt_ref: 'prompts/m11-security-review.md',
    }),
    I({
      key: 'MP-1101', type: 'feature', title: 'Portal: phân quyền 5 vai trò + cổng PO',
      body: 'Business/dev/AI agent/maintainer/PO. PO là chốt chặn cuối; AI không bao giờ được merge hay ký gate.',
      acceptance: 'Mỗi hành động bị từ chối đúng lý do; PO là tác giả PR thì phải có maintainer duyệt trước.',
      module: 'M12', gate: 'P02', status: 'in_review', points: 8, labels: ['feat', 'area:m12'],
      assignee_id: arch.id,
    }),
    I({
      key: 'MP-1102', type: 'feature', title: 'Portal: tạo issue + nhánh GitHub + PR từ một nút',
      body: 'Sinh tên nhánh theo quy ước, sinh body PR có DoD, sinh lệnh gh chính xác. Thật khi có GITHUB_TOKEN.',
      acceptance: 'Tên nhánh luôn chứa mã issue; PR do AI tạo có cảnh báo; không có đường nào để AI merge.',
      module: 'M12', gate: 'P02', status: 'in_progress', points: 5, labels: ['feat', 'area:m12'],
      assignee_id: agent.id, prompt_ref: 'prompts/m12-portal.md',
    }),
    I({
      key: 'MP-1103', type: 'feature', title: 'Portal: checklist gate trực quan cho nhà đầu tư',
      body: '6 gate P01..P06 đọc thẳng từ docs/00-framework §4. Thanh tiến độ + bằng chứng từng mục.',
      acceptance: 'Số mục khớp tài liệu (CI kiểm); nhà đầu tư thấy được gate nào đang chặn và vì sao.',
      module: 'M12', gate: 'P02', status: 'backlog', points: 5, labels: ['feat', 'area:m12'],
    }),
    I({
      key: 'MP-1104', type: 'feature', title: 'Playground: Neon Drift chơi được thật + SDK',
      body: 'Game canvas thật, vòng lặp chơi, telemetry gửi về portal như phiên chơi thật.',
      acceptance: 'Chơi được bằng bàn phím và cảm ứng; điểm số lưu; telemetry có batch 30s.',
      module: 'M3', gate: 'P02', status: 'in_progress', points: 8, labels: ['feat', 'area:m3'],
      assignee_id: dev1.id,
    }),
    I({
      key: 'MP-1105', type: 'chore', title: 'ADR-0019: portal đóng góp KHÔNG fork Plane (AGPL)',
      body: 'Plane/OpenProject/Apitable là AGPL-3.0 hoặc GPL ⇒ dùng làm SaaS là nghĩa vụ mở source. Tự viết phần lõi, tham khảo ý tưởng.',
      acceptance: 'ADR có trạng thái + người quyết + hệ quả license rõ ràng.',
      module: 'M12', gate: 'P05', status: 'backlog', points: 1, labels: ['docs', 'area:legal'],
      author_kind: 'ai', author_id: agent.id, prompt_ref: 'prompts/adr-license-audit.md',
      ai_confidence: 'high',
    }),
  ];

  // Bug do AI tạo, đã có branch + PR mô phỏng
  portal.addBranch({
    issueKey: 'MP-1008', name: 'fix/mp-1008-chan-email-la-tu-tao-viewer',
    actorId: agent.id, actorKind: 'ai', mode: 'simulated', sha: 'a1b2c3d4e5f60718',
    url: 'https://github.com/lexuankhanh1612/MetaPump/compare/main...fix/mp-1008',
  });
  portal.updateIssue('MP-1008', { pr_number: 5, pr_url: 'https://github.com/lexuankhanh1612/MetaPump/pull/5', checks_green: 1, reviewed_by: arch.id });

  portal.addBranch({
    issueKey: 'MP-1102', name: 'ai/mp-1102-portal-tao-issue-nhanh-github-pr',
    actorId: agent.id, actorKind: 'ai', mode: 'simulated', sha: '9f8e7d6c5b4a3928',
  });

  /* ---------- gate results: phản ánh đúng trạng thái repo ---------- */
  const set = (g, i, pass, ev) => portal.setGateItem({ gateId: g, itemId: i, pass, evidence: ev, by: 'cli:scripts' });
  set('P01', 'P01.1', true, '90/90 REQ có mapping');
  set('P01', 'P01.2', true, '79 kịch bản BDD có ID + truy vết');
  set('P01', 'P01.3', false, 'Q-01 (ai là PO) vẫn mở');
  set('P01', 'P01.4', true, '80 story / 290 điểm phân bổ đủ sprint');
  set('P01', 'P01.5', false, 'ADR-0011 legal chưa có ý kiến');

  set('P02', 'P02.1', true, '32 màn hình có spec');
  set('P02', 'P02.2', false, 'prototype có 17 màn hình click được, nhưng tài liệu yêu cầu đủ **6 luồng chính** — chưa đối chiếu đủ 6 luồng');
  set('P02', 'P02.3', true, 'check_traceability PASS: screen → API đầy đủ');
  set('P02', 'P02.4', null, 'chưa đo contrast tự động');
  set('P02', 'P02.5', false, 'i18n chưa hoàn tất, còn chuỗi hardcode');

  set('P03', 'P03.1', true, 'redocly lint 0 error, 99 operationId');
  set('P03', 'P03.2', true, 'check_traceability PASS');
  set('P03', 'P03.3', null, 'docs/04-data/schema.sql có 45 CREATE TABLE; chưa có script kiểm "mọi FK có index + mọi bảng có created_at" ⇒ mục này CHƯA được chứng minh');
  set('P03', 'P03.4', true, 'check_dbml_parity: 45 bảng khớp giữa schema.sql và dbml');
  set('P03', 'P03.5', false, 'event contract chưa có schema version');

  // P04..P06 chưa chạy mục nào
  return { po, arch, dev1, ba, agent, issueCount: issues.length };
}
