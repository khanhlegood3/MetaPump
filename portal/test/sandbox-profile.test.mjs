/**
 * HỒ SƠ SANDBOX — test đơn vị + test hành vi qua HTTP thật.
 *
 * Nguyên tắc của bộ test này: mỗi khẳng định phải CÓ THỂ SAI. Một test chỉ kiểm
 * "không ném lỗi" là test trang trí.
 */
import { test, describe } from 'node:test';
import fs from 'node:fs';
import assert from 'node:assert/strict';

import {
  CAPABILITY_NAMES, MINIMAL_PROFILE, NEVER_GRANTED,
  normalizeCapabilities, sandboxAttr, allowAttr, permissionsPolicy,
  profileFor, describeSandbox, ProfileError,
} from '../lib/sandbox-profile.mjs';

describe('danh sách khả năng là danh sách ĐÓNG', () => {
  test('tên lạ bị từ chối, không im lặng bỏ qua', () => {
    assert.throws(() => normalizeCapabilities(['scriptz']),
      (e) => e instanceof ProfileError && e.code === 'unknown_capability');
    // Và thông điệp phải nêu tên sai — nếu không người sửa phải đi mò.
    assert.throws(() => normalizeCapabilities(['scriptz']), /scriptz/);
  });

  test('không phải mảng ⇒ lỗi, không phải "coi như rỗng"', () => {
    assert.throws(() => normalizeCapabilities('scripts'), (e) => e.code === 'bad_profile');
    assert.throws(() => normalizeCapabilities(['scripts', 42]), (e) => e.code === 'bad_profile');
  });

  test('quyền phần cứng không bao giờ cấp, kể cả khi khai báo', () => {
    for (const bad of NEVER_GRANTED) {
      // `camera` cũng không nằm trong danh sách khả năng, nên nó rơi vào
      // `unknown_capability`. Điểm quan trọng là nó KHÔNG được lọt.
      assert.throws(() => normalizeCapabilities([bad]));
    }
  });

  test('rỗng/không khai báo ⇒ mức tối thiểu, không phải "không có gì"', () => {
    assert.deepEqual(normalizeCapabilities([]), [...MINIMAL_PROFILE]);
    assert.deepEqual(normalizeCapabilities(null), [...MINIMAL_PROFILE]);
    assert.deepEqual(normalizeCapabilities(undefined), [...MINIMAL_PROFILE]);
    // Vì không có `allow-scripts` thì game chỉ là một tấm ảnh — "an toàn" tới
    // mức vô dụng.
    assert.match(sandboxAttr([]), /allow-scripts/);
  });

  test('kết quả không phụ thuộc thứ tự khai báo', () => {
    assert.deepEqual(normalizeCapabilities(['autoplay', 'scripts']),
      normalizeCapabilities(['scripts', 'autoplay']));
  });

  test('khử trùng lặp — khai hai lần không thành hai token', () => {
    const a = sandboxAttr(['scripts', 'scripts', 'fullscreen']);
    assert.equal(a.split(' ').filter((t) => t === 'allow-scripts').length, 1);
  });
});

describe('thuộc tính HTML sinh ra từ hồ sơ', () => {
  test('KHÔNG BAO GIỜ có allow-same-origin — đó là bỏ hẳn ranh giới', () => {
    // `allow-scripts` + `allow-same-origin` cùng lúc = iframe đọc được cookie
    // của portal. Đây là dòng quan trọng nhất của cả tệp.
    for (const caps of [[], ['scripts'], ['autoplay', 'fullscreen', 'storage'], CAPABILITY_NAMES]) {
      assert.doesNotMatch(sandboxAttr(caps), /allow-same-origin/,
        `hồ sơ ${JSON.stringify(caps)} không được cấp same-origin`);
    }
  });

  test('allow= và sandbox= không lệch nhau', () => {
    const p = profileFor({ id: 'g', sandbox: ['scripts', 'autoplay'] });
    assert.match(p.allow, /autoplay/);
    assert.match(p.sandbox, /allow-scripts/);
    // Đổi hồ sơ thì cả hai cùng đổi — không có đường nào sửa một mà quên kia,
    // vì cả hai đều sinh từ `normalizeCapabilities`.
    const q = profileFor({ id: 'g', sandbox: ['scripts'] });
    assert.equal(q.allow, '');
  });

  test('game không khai báo ⇒ hồ sơ tối thiểu và `declared: false`', () => {
    const p = profileFor({ id: 'cu' });
    assert.equal(p.declared, false);
    assert.deepEqual(p.capabilities, [...MINIMAL_PROFILE]);
    assert.equal(p.sandbox, 'allow-scripts');
  });
});

describe('Permissions-Policy: "không cấp" phải là lời khẳng định', () => {
  test('mọi quyền cấm đều xuất hiện tường minh với =()', () => {
    const pol = permissionsPolicy([]);
    for (const f of NEVER_GRANTED) {
      assert.ok(pol.includes(`${f}=()`), `${f} phải bị khoá tường minh trong header`);
    }
  });

  test('quyền chưa cấp KHÔNG được xuất hiện dưới dạng (self)', () => {
    const pol = permissionsPolicy([]);
    for (const f of ['camera', 'microphone', 'geolocation', 'payment']) {
      assert.doesNotMatch(pol, new RegExp(`${f}=\\(self\\)`));
    }
  });

  test('quyền đã khai báo thì cho self, và chỉ khi đã khai báo', () => {
    assert.doesNotMatch(permissionsPolicy([]), /fullscreen=\(self\)/);
    assert.match(permissionsPolicy(['fullscreen']), /fullscreen=\(self\)/);
  });

  test('mọi tính năng trong danh sách cấm đều có mặt — không có mục nào bị quên', () => {
    const pol = permissionsPolicy(['fullscreen']);
    const missing = NEVER_GRANTED.filter((f) => !pol.includes(f));
    assert.deepEqual(missing, [], `bị quên: ${missing.join(', ')}`);
  });
});

describe('mô tả công khai không được nói quá', () => {
  test('describeSandbox nói rõ nó KHÔNG phải e2b và không dùng mã e2b', () => {
    const d = describeSandbox();
    assert.match(d.inspired_by, /KHÔNG dùng mã hay API của e2b/);
    assert.equal(d.same_origin, false);
  });

  test('không lộ tên game hay bí mật nào trong mô tả', () => {
    const s = JSON.stringify(describeSandbox());
    for (const leak of ['neon_drift', 'XSOLLA', 'secret', 'password']) {
      assert.ok(!s.includes(leak), `mô tả công khai không được chứa "${leak}"`);
    }
  });
});

/* ====== cổng chống hồi quy ở CALL SITE, không chỉ ở hàm thuần ======
 *
 * Phép phá RT-S2 đã chứng minh vì sao cần nhóm này: thêm `allow-same-origin`
 * vào chỗ bơm thuộc tính trong `server.mjs` thì toàn bộ test hàm thuần vẫn
 * 15/15 XANH. Hàm đúng mà call site sai là đúng nửa đường.
 *
 * Test này đọc mã nguồn. Nó thô, nhưng nó là thứ duy nhất bắt được lớp lỗi đó
 * mà không phải dựng trình duyệt trong CI.
 */
describe('call site không được nới quyền sau lưng hồ sơ', () => {
  const srv = fs.readFileSync(new URL('../server.mjs', import.meta.url), 'utf8');
  const lib = fs.readFileSync(new URL('../lib/sandbox-profile.mjs', import.meta.url), 'utf8');
  const html = fs.readFileSync(new URL('../public/play.html', import.meta.url), 'utf8');

  test('server.mjs không tự nối thêm token vào thuộc tính sandbox', () => {
    // allow-same-origin chỉ được xuất hiện trong lib (nơi có chú thích giải
    // thích vì sao KHÔNG cấp), không được trong server.mjs.
    assert.ok(!srv.includes('allow-same-origin'),
      'server.mjs không được chứa allow-same-origin — quyền chỉ đến từ profileFor()');
  });

  test('server.mjs bơm SANDBOX/ALLOW từ profile, không viết chuỗi cứng', () => {
    assert.match(srv, /SANDBOX: escapeAttr\(profile\.sandbox\)/);
    assert.match(srv, /ALLOW: escapeAttr\(profile\.allow\)/);
    // Một chuỗi sandbox cứng trong route /play là dấu hiệu ai đó đã bỏ hồ sơ.
    assert.doesNotMatch(srv, /sandbox="allow-scripts/);
  });

  test('play.html không viết cứng giá trị sandbox/allow', () => {
    const m = html.match(/<iframe[^>]*>/);
    assert.ok(m, 'phải còn iframe');
    assert.match(m[0], /sandbox="\{\{SANDBOX\}\}"/);
    assert.match(m[0], /allow="\{\{ALLOW\}\}"/);
    assert.doesNotMatch(m[0], /allow-same-origin/);
  });

  test('lib vẫn là nơi DUY NHẤT biết token allow-same-origin, và chỉ để nói nó bị cấm', () => {
    const hits = lib.split('\n').filter((l) => l.includes('allow-same-origin'));
    assert.ok(hits.length > 0, 'phải có chú thích giải thích vì sao cấm');
    for (const line of hits) {
      // Không dòng nào được TRẢ về token này.
      assert.doesNotMatch(line, /return\s+['"`]/);
      assert.doesNotMatch(line, /sandboxToken:\s*['"]allow-same-origin/);
    }
  });
});
