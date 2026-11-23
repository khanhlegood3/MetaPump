/**
 * BẤT BIẾN: chỉ có MỘT đường tạo ra `status: 'approved'` cho một bản nộp.
 *
 * ## Vì sao tệp này tồn tại
 *
 * `game-handoff.mjs` đã chặn AI ở tầng quyền (`ai_cannot_approve`), và
 * `canApproveSubmission` có test riêng. Nhưng cả hai đều kiểm **hàm**, không kiểm
 * **đường đi**. Một đường vòng có thể xuất hiện mà mọi test hiện có vẫn xanh:
 *
 *   1. thêm một route gọi thẳng `decideHandoff()`, bỏ qua `canApproveSubmission`;
 *   2. thêm một hàm `approveNow()` trong `store.mjs` ghi `'approved'` trực tiếp;
 *   3. cho `createSubmission()` nhận tham số `status` — chú thích trong `store.mjs`
 *      cảnh báo đúng điều này: *"sẽ có ngày ai đó truyền 'approved' từ route và
 *      toàn bộ cơ chế duyệt thành hình thức."*
 *
 * Không test nào ở trên bắt được ba đường đó, vì chúng không gọi hàm sai — chúng
 * **đi vòng qua** hàm đúng.
 *
 * ## Cách kiểm
 *
 * Kiểm ở mức NGUỒN, có chủ ý: đường vòng không phải là một hành vi để gọi vào, nó
 * là một **cấu trúc** để không được xuất hiện. Muốn kiểm cấu trúc thì phải đọc mã.
 *
 * Giới hạn phải nói rõ: test này **không** chứng minh hệ thống an toàn. Nó chỉ bắt
 * đúng ba mẫu đã biết. Một đường vòng viết khác đi (ví dụ SQL dựng bằng chuỗi nối)
 * sẽ lọt. Đọc kỹ §"Nó KHÔNG bắt gì" ở cuối tệp.
 */
import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const PORTAL = path.resolve(HERE, '..');
const STORE = fs.readFileSync(path.join(PORTAL, 'lib', 'store.mjs'), 'utf8');
const SERVER = fs.readFileSync(path.join(PORTAL, 'server.mjs'), 'utf8');
const HANDOFF = fs.readFileSync(path.join(PORTAL, 'lib', 'game-handoff.mjs'), 'utf8');

/** Bỏ chú thích khối + chú thích dòng, để không khớp chữ nằm trong ghi chú. */
function stripComments(src) {
  return src
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .replace(/(^|[^:])\/\/[^\n]*/g, '$1');
}

const STORE_CODE = stripComments(STORE);
const SERVER_CODE = stripComments(SERVER);
const HANDOFF_CODE = stripComments(HANDOFF);

/** Tên hàm/hằng chứa một chuỗi, dùng để báo lỗi có địa chỉ. */
function linesWith(src, needle) {
  return src.split('\n')
    .map((l, i) => [i + 1, l])
    .filter(([, l]) => l.includes(needle));
}

describe('bất biến duyệt bản nộp — không có đường thứ hai', () => {
  test('chỉ `decideHandoff` được UPDATE status của game_handoffs', () => {
    // `UPDATE game_handoffs SET status` phải xuất hiện ĐÚNG một lần trong store.mjs.
    const hits = linesWith(STORE_CODE, 'UPDATE game_handoffs');
    assert.equal(hits.length, 1,
      `có ${hits.length} chỗ UPDATE game_handoffs (dòng ${hits.map(([n]) => n).join(', ')}). `
      + 'Chỉ `decideHandoff` được làm việc này — nếu không, duyệt trở thành hình thức.');

    const [lineNo] = hits[0];
    // Xác nhận nó nằm trong decideHandoff: tìm khai báo hàm gần nhất phía trên.
    const before = STORE_CODE.split('\n').slice(0, lineNo).join('\n');
    const fns = [...before.matchAll(/async (\w+)\(/g)].map((m) => m[1]);
    assert.equal(fns.at(-1), 'decideHandoff',
      `câu UPDATE nằm trong \`${fns.at(-1)}\`, không phải \`decideHandoff\`.`);
  });

  test('`createSubmission` viết cứng `in_review` và KHÔNG có tham số `status`', () => {
    const m = STORE_CODE.match(/async createSubmission\(\{([\s\S]*?)\}\)/);
    assert.ok(m, 'không tìm thấy createSubmission — tệp đã đổi cấu trúc, cập nhật test này');

    const params = m[1];
    // Tham số `status` (không tính `targetEnv`, `submittedBy`…). Khớp `status` như một
    // khoá đối tượng: `status`, `status:`, `status =`.
    assert.doesNotMatch(params, /(^|[\s,{])status\s*(?::|=|,|$)/m,
      'createSubmission nhận tham số `status`. Chú thích trong store.mjs cảnh báo đúng điều này: '
      + 'sẽ có ngày ai đó truyền \'approved\' từ route và cơ chế duyệt thành hình thức.');

    // Và giá trị cứng phải là 'in_review', không phải biến.
    // Lấy cả THÂN hàm, không chỉ danh sách tham số — `'in_review'` nằm trong câu INSERT.
    const bodyStart = m.index + m[0].length;
    const body = STORE_CODE.slice(bodyStart, STORE_CODE.indexOf('\n  }', bodyStart));
    assert.match(body, /'in_review'/,
      'createSubmission không còn viết cứng \'in_review\' — bản nộp mới phải LUÔN chờ duyệt');
  });

  test('route duyệt PHẢI kiểm quyền trước khi ghi quyết định', () => {
    // Tìm route POST .../decide.
    const routeAt = SERVER_CODE.indexOf("'/api/submissions/:id/decide'");
    assert.ok(routeAt > 0, 'không tìm thấy route duyệt — nếu route đổi tên, cập nhật test này');

    const after = SERVER_CODE.slice(routeAt);
    const end = after.indexOf('\n  }));');
    const body = end > 0 ? after.slice(0, end) : after;

    const checkAt = body.indexOf('canApproveSubmission(');
    const decideAt = body.indexOf('decideHandoff(');

    assert.ok(checkAt > 0, 'route duyệt không gọi `canApproveSubmission` — đây là lỗ hổng');
    assert.ok(decideAt > 0, 'route duyệt không gọi `decideHandoff` — tệp đã đổi cấu trúc');
    assert.ok(checkAt < decideAt,
      'route duyệt gọi `decideHandoff` TRƯỚC `canApproveSubmission`. '
      + 'Thứ tự sai thì kiểm quyền chỉ còn là trang trí.');

    // Và nó phải ném khi kiểm quyền thất bại, không chỉ gọi rồi bỏ qua.
    assert.match(body.slice(checkAt, decideAt), /if\s*\(!check\.ok\)[\s\S]*?throw/,
      'kết quả `canApproveSubmission` không được dùng để chặn (thiếu `if (!check.ok) throw`)');
  });

  test('`game-handoff.mjs` không tự ghi trạng thái nào', () => {
    // Tệp này là hàm THUẦN. Nếu nó bắt đầu có SQL/ghi DB thì ranh giới đã vỡ.
    assert.doesNotMatch(HANDOFF_CODE, /UPDATE\s+game_handoffs/i,
      'game-handoff.mjs chứa UPDATE — nó phải là hàm thuần, không ghi DB');
    assert.doesNotMatch(HANDOFF_CODE, /INSERT\s+INTO/i,
      'game-handoff.mjs chứa INSERT — nó phải là hàm thuần, không ghi DB');
  });

  test('AI bị chặn TRƯỚC khi xét vai trò (thứ tự trong mã)', () => {
    // Nếu `kind === 'ai'` được kiểm SAU `can(...)`, thông báo sẽ là "thiếu vai trò"
    // và người sửa đi cấp quyền thay vì hiểu luật. Đây là lý do thứ tự quan trọng,
    // không phải chi tiết phong cách.
    const fnAt = HANDOFF_CODE.indexOf('function canApproveSubmission');
    assert.ok(fnAt > 0, 'không tìm thấy canApproveSubmission');
    const fn = HANDOFF_CODE.slice(fnAt, HANDOFF_CODE.indexOf('\n}', fnAt));

    const aiAt = fn.indexOf("actor.kind === 'ai'");
    const canAt = fn.indexOf('can({');
    assert.ok(aiAt > 0, "không còn kiểm actor.kind === 'ai'");
    assert.ok(canAt > 0, 'không còn gọi can() — cập nhật test này');
    assert.ok(aiAt < canAt, 'AI bị kiểm SAU khi xét vai trò — đảo lại thứ tự');
  });
});

/*
 * ## Nó KHÔNG bắt gì
 *
 * Trung thực về giới hạn, để không ai tin nhầm:
 *
 *   • SQL dựng bằng chuỗi nối hoặc biến (`UPDATE ${table} SET status = ?`) — mẫu
 *     khớp là chuỗi cố định, nên nó lọt.
 *   • Một route MỚI gọi `decideHandoff` mà không qua `canApproveSubmission` — test
 *     này chỉ kiểm đúng route `/api/submissions/:id/decide` đã biết.
 *   • Ai đó sửa `canApproveSubmission` để bỏ nhánh `kind === 'ai'` — test thứ năm
 *     kiểm sự tồn tại và thứ tự của nhánh, không kiểm nó trả về gì; việc đó do
 *     `game-handoff.test.mjs` lo.
 *   • Một bảng khác có cột `status` bị ghi đè — ngoài phạm vi.
 *
 * Nghĩa là: test này thu hẹp bề mặt, **không** chứng minh hệ thống an toàn. Nó là
 * hàng rào cho ba đường vòng đã biết, không phải một chứng minh.
 */
