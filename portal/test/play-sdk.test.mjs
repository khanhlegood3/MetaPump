/**
 * TEST LÕI: Play SDK + Xsolla sandbox. KHÔNG dựng HTTP server, không DB.
 *
 * Vì sao tách khỏi `server.test.mjs`: tệp kia kiểm route qua HTTP thật (chậm,
 * cần Postgres). Ở đây kiểm THUẦN HÀM — phần dễ sai nhất và sai im lặng nhất:
 * trần phút, máy trạng thái đồng hồ, chữ ký webhook, và việc không rò bí mật.
 *
 * Nguyên tắc: mỗi test khẳng định một hành vi mà nếu sai sẽ khiến người chơi
 * mất phút hoặc bị cấp vật phẩm miễn phí. Test "cho có" thì không viết.
 */
import { test, describe } from 'node:test';
import assert from 'node:assert/strict';

import {
  minutesFromMs, accrue, createClock, frameFor, frameThresholds,
  describeSdk, POKI_SUBSET_EVENTS, PLAY_EVENTS, PLAY_SDK_VERSION,
  MAX_MINUTES_PER_DAY, MAX_MINUTES_PER_RUN, XP_PER_MINUTE,
} from '../lib/play-sdk.mjs';
import {
  xsollaConfig, assertNoSecretInUrl, buildPaystationUrl, buildTokenRequest,
  verifyWebhook, sha1Hex, nextOrderState, catalogItem, CATALOG,
  PAYSTATION_ORIGIN, describeXsolla, ALLOWED_ENVS,
} from '../lib/xsolla.mjs';

/* ============================================================ play-sdk */

describe('play-sdk · phút chơi', () => {
  test('chỉ lấy phần nguyên: 50 giây KHÔNG phải 1 phút', () => {
    // Nếu cộng phần lẻ, hai lượt 30 giây thành "1 phút" và con số "phút đã xác
    // thực" thôi là thời gian thật.
    assert.equal(minutesFromMs(50000), 0);
    assert.equal(minutesFromMs(59999), 0);
    assert.equal(minutesFromMs(60000), 1);
    assert.equal(minutesFromMs(119999), 1);
  });

  test('giá trị rác trả 0, không ném', () => {
    // Một SDK ném lỗi làm chết game là lỗi tệ hơn mọi lỗi khác ở đây.
    for (const v of [null, undefined, NaN, -5, 'abc', Infinity, {}]) {
      assert.equal(minutesFromMs(v), 0, `phải là 0 với ${String(v)}`);
    }
  });

  test('accrue áp trần MỘT LƯỢT', () => {
    const r = accrue({ activeMs: (MAX_MINUTES_PER_RUN + 30) * 60000, usedMinutesToday: 0 });
    assert.equal(r.minutes, MAX_MINUTES_PER_RUN);
    assert.equal(r.capped, true);
    assert.equal(r.reason, 'run_cap');
  });

  test('accrue áp trần NGÀY và trả lý do khác', () => {
    const r = accrue({ activeMs: 10 * 60000, usedMinutesToday: MAX_MINUTES_PER_DAY - 3 });
    assert.equal(r.minutes, 3);
    assert.equal(r.capped, true);
    assert.equal(r.reason, 'daily_cap');
  });

  test('hết quota ngày thì cộng 0 nhưng KHÔNG ném', () => {
    const r = accrue({ activeMs: 10 * 60000, usedMinutesToday: MAX_MINUTES_PER_DAY });
    assert.equal(r.minutes, 0);
    assert.equal(r.xp, 0);
    assert.equal(r.capped, true);
    // `capped` PHẢI được trả về: người chơi đạt trần mà không được nói gì sẽ
    // tưởng hệ thống hỏng.
  });

  test('XP = phút × hệ số, và khung suy ra từ XP', () => {
    const r = accrue({ activeMs: 7 * 60000, usedMinutesToday: 0, totalMinutes: 10 });
    assert.equal(r.minutes, 7);
    assert.equal(r.xp, 7 * XP_PER_MINUTE);
    assert.equal(r.total_minutes, 17);
    assert.equal(r.frame, frameFor(17 * XP_PER_MINUTE));
  });

  test('khung là thang bậc tuyến tính công khai, có ngưỡng đọc được', () => {
    assert.equal(frameFor(0), 1);
    assert.equal(frameFor(4), 1);
    assert.equal(frameFor(5), 2);
    assert.equal(frameFor(60), 5);
    assert.equal(frameFor(99999), 5);
    const th = frameThresholds();
    assert.equal(th.length, 5);
    assert.equal(th[0].xp, 0);
    // Ngưỡng phải TĂNG — nếu không, "còn N XP nữa" ở UI sẽ vô nghĩa.
    for (let i = 1; i < th.length; i++) assert.ok(th[i].xp > th[i - 1].xp);
  });
});

describe('play-sdk · máy trạng thái đồng hồ', () => {
  test('start hai lần liên tiếp KHÔNG đặt lại mốc', () => {
    // Đây là lỗi đã mắc trong `poki-sdk.mjs` (đổi cảnh, chơi lại) và làm mất
    // khoảng thời gian giữa hai lần gọi.
    const c = createClock(0);
    assert.equal(c.start(100), true);
    assert.equal(c.start(999), false);
    assert.equal(c.elapsed(1000), 900);   // tính từ mốc 100, không phải 999
  });

  test('stop khi chưa chạy trả 0, không ném, không âm', () => {
    const c = createClock(0);
    assert.equal(c.stop(500), 0);
    assert.equal(c.elapsed(500), 0);
  });

  test('cộng dồn nhiều lượt trong một phiên', () => {
    const c = createClock(0);
    c.start(0); c.stop(1000);
    c.start(2000); c.stop(2500);
    assert.equal(c.elapsed(9999), 1500);
  });

  test('đồng hồ lùi không tạo thời gian âm', () => {
    const c = createClock(0);
    c.start(10000);
    assert.equal(c.stop(9000), 0);
    assert.equal(c.elapsed(0), 0);
  });
});

describe('play-sdk · lời công bố phải trung thực', () => {
  test('nói rõ KHÔNG phải SDK Poki và chưa có quảng cáo', () => {
    const d = describeSdk();
    const all = d.not_claimed.join(' | ');
    assert.match(all, /không hiển thị quảng cáo/i);
    assert.match(all, /Poki Inspector/i);
    assert.match(all, /phút chơi/i);
  });

  test('describeSdk() PHẢI trả version — không có version thì không khoá được biên bản', () => {
    // Vì sao test này tồn tại: trước nó, `PLAY_SDK_VERSION` được khai và được
    // trả về, nhưng KHÔNG test nào nhắc tới nó. Sửa `describeSdk()` xoá dòng
    // `version:` thì không gì đỏ — và `sdkVersion` trên route thành `undefined`.
    //
    // Hệ quả thật: `play_sessions` ghi được giờ chơi (người thật), nhưng không
    // có khoá nào nói lượt chơi đó thuộc SDK nào. Hai khoá cho hai câu hỏi
    // khác nhau (KVU tầng hai, docs/00-framework/nguyen-ly-don-vi-khanh-tang-hai.md §6.2).
    const d = describeSdk();
    assert.equal(typeof d.version, 'string', 'version phải là chuỗi');
    assert.equal(d.version, PLAY_SDK_VERSION, 'describeSdk phải trả ĐÚNG hằng số, không phải bản sao');
    assert.match(d.version, /^\d+\.\d+\.\d+$/, 'version phải theo semver — đây là thứ để so tương thích');
  });

  test('tập sự kiện phủ đủ 5 hàm Poki và không có tên lạ', () => {
    assert.deepEqual([...POKI_SUBSET_EVENTS].sort(), [
      'commercialBreak', 'gameLoadingFinished', 'gameplayStart', 'gameplayStop', 'rewardedBreak',
    ].sort());
    for (const e of PLAY_EVENTS) assert.match(e, /^[a-z_]+$/);
  });
});

/* ============================================================== xsolla */

describe('xsolla · chưa được bán gì (REQ-M5-009)', () => {
  test('mặc định TẮT, và nói thiếu gì', () => {
    const c = xsollaConfig({});
    assert.equal(c.enabled, false);
    assert.equal(c.reason, 'no_merchant_id');
  });

  test('XSOLLA_ENV=live bị TỪ CHỐI, kể cả khi có đủ credential', () => {
    // Đây là hàng rào của REQ-M5-009. Nếu test này đỏ, ai đó đã mở đường fiat.
    const c = xsollaConfig({ XSOLLA_ENV: 'live', XSOLLA_MERCHANT_ID: '1', XSOLLA_API_KEY: 'k' });
    assert.equal(c.enabled, false);
    assert.equal(c.reason, 'live_not_allowed');
    assert.match(c.message, /REQ-M5-009/);
    // `apiKey` KHÔNG được có trong object trả về khi bị từ chối.
    assert.equal(c.apiKey, undefined);
  });

  test('chỉ sandbox nằm trong danh sách cho phép', () => {
    assert.deepEqual(ALLOWED_ENVS, ['sandbox']);
  });

  test('thiếu api key vẫn tắt, và không lộ merchant id qua message', () => {
    const c = xsollaConfig({ XSOLLA_MERCHANT_ID: 'merchant_secret_123' });
    assert.equal(c.enabled, false);
    assert.equal(c.reason, 'no_api_key');
    assert.doesNotMatch(String(c.message), /merchant_secret_123/);
  });

  test('mô tả công khai nói rõ không có SDK JS và chưa bán gì', () => {
    const d = describeXsolla({});
    assert.match(d.not_claimed.join(' '), /không có SDK JavaScript/i);
    assert.match(d.not_claimed.join(' '), /chưa bán gì/i);
    assert.equal(d.origin, PAYSTATION_ORIGIN);
  });
});

describe('xsolla · không rò bí mật', () => {
  test('từ chối api_key trong query', () => {
    const r = assertNoSecretInUrl('https://secure.xsolla.com/paystation4/?token=a&api_key=b');
    assert.equal(r.ok, false);
    assert.equal(r.reason, 'secret_param:api_key');
  });

  test('từ chối thông tin đăng nhập trong URL', () => {
    assert.equal(assertNoSecretInUrl('https://u:p@x.com/a').reason, 'credentials_in_url');
  });

  test('chấp nhận URL payment UI hợp lệ', () => {
    assert.equal(assertNoSecretInUrl(buildPaystationUrl('abc123')).ok, true);
  });

  test('token rỗng thì NÉM, không trả URL hỏng', () => {
    assert.throws(() => buildPaystationUrl(''), /token rỗng/);
    assert.throws(() => buildPaystationUrl('   '), /token rỗng/);
  });

  test('token được encode — không thoát được khỏi tham số', () => {
    const u = buildPaystationUrl('a&api_key=b');
    assert.equal(u.includes('&api_key='), false);
    assert.match(u, /token=a%26api_key%3Db/);
  });
});

describe('xsolla · thân request tạo token', () => {
  test('luôn sandbox:true và giá lấy từ tham số, không từ client', () => {
    const p = buildTokenRequest({ user: { id: 'mem_1' }, purchase: { sku: 'frame_gold', amount: 4.99 } });
    assert.equal(p.sandbox, true);
    assert.equal(p.purchase.items[0].price.amount, '4.99');
    // `close_button:false` — nút X của Xsolla đóng payment UI mà không quay về
    // đâu cả, người chơi mất luồng.
    assert.equal(p.settings.ui.theme.desktop.header.close_button, false);
  });

  test('thiếu user.id thì NÉM — user phải lấy từ phiên', () => {
    assert.throws(() => buildTokenRequest({ user: {}, purchase: { sku: 'x', amount: 1 } }), /user\.id/);
  });

  test('amount ≤ 0 hoặc không phải số thì NÉM', () => {
    for (const amount of [0, -1, NaN, 'abc', null]) {
      assert.throws(
        () => buildTokenRequest({ user: { id: 'm' }, purchase: { sku: 'x', amount } }),
        /amount/, `phải ném với amount=${String(amount)}`);
    }
  });
});

describe('xsolla · chữ ký webhook', () => {
  // Vector chuẩn để chắc phép băm không tự bịa ra kết quả "đúng".
  test('SHA-1 khớp vector chuẩn', () => {
    assert.equal(sha1Hex('abc'), 'a9993e364706816aba3e25717850c26c9cd0d89d');
    assert.equal(sha1Hex(''), 'da39a3ee5e6b4b0d3255bfef95601890afd80709');
    assert.equal(sha1Hex('a'.repeat(1000)), '291e9a6c66994949b57ba5e650361e98fc36b1ba');
    // Chuỗi dài hơn 55 byte buộc phải đệm thêm một khối 64 byte — chỗ dễ sai.
    assert.equal(sha1Hex('abcdbcdecdefdefgefghfghighijhijkijkljklmklmnlmnomnopnopq'),
      '84983e441c3bd26ebaae4aa1f95129e5e54670f1');
  });

  test('chữ ký đúng được chấp nhận; body bị sửa một byte thì bị từ chối', () => {
    const secret = 'proj_secret';
    const body = Buffer.from('{"payment":{"status":"paid"}}', 'utf8');
    const sig = sha1Hex(Buffer.concat([body, Buffer.from(secret, 'utf8')]));

    const ok = verifyWebhook({ rawBody: body, signature: `Signature ${sig}`, secret });
    assert.equal(ok.ok, true);

    const tampered = Buffer.from('{"payment":{"status":"paid"}}', 'utf8');
    tampered[5] = 0x20;   // đổi đúng một byte
    const bad = verifyWebhook({ rawBody: tampered, signature: `Signature ${sig}`, secret });
    assert.equal(bad.ok, false);
    assert.equal(bad.reason, 'signature_mismatch');
    assert.equal(bad.status, 401);
  });

  test('KHÔNG có project secret ⇒ 501, KHÔNG phải 200', () => {
    // Trả 200 cho một webhook không kiểm được chữ ký là dạy Xsolla rằng mọi
    // thứ đều ổn, và mở đường cấp vật phẩm không cần thanh toán.
    const r = verifyWebhook({ rawBody: '{}', signature: 'Signature ' + 'a'.repeat(40), secret: '' });
    assert.equal(r.ok, false);
    assert.equal(r.status, 501);
    assert.equal(r.reason, 'no_project_secret');
  });

  test('chữ ký sai định dạng bị từ chối trước khi so', () => {
    for (const s of ['', 'abc', 'Signature', 'g'.repeat(40), 'a'.repeat(39)]) {
      const r = verifyWebhook({ rawBody: '{}', signature: s, secret: 'k' });
      assert.equal(r.ok, false, `phải từ chối ${JSON.stringify(s)}`);
      assert.equal(r.reason, 'bad_signature_format');
    }
  });
});

describe('xsolla · máy trạng thái đơn (chống webhook gửi lại)', () => {
  test('created → paid CẤP vật phẩm đúng một lần', () => {
    assert.deepEqual(nextOrderState('created', 'paid'),
      { state: 'paid', changed: true, grant: true, reason: null });
    // Xsolla CÓ gửi lại webhook. Nếu lần hai vẫn `grant:true`, người chơi nhận
    // vật phẩm nhiều lần.
    const again = nextOrderState('paid', 'paid');
    assert.equal(again.grant, false);
    assert.equal(again.changed, false);
  });

  test('đã paid thì không quay lại trạng thái trước', () => {
    assert.equal(nextOrderState('paid', 'created').state, 'paid');
    assert.equal(nextOrderState('paid', 'failed').state, 'paid');
  });

  test('paid → refunded là hợp lệ', () => {
    const r = nextOrderState('paid', 'refunded');
    assert.equal(r.state, 'refunded');
    assert.equal(r.changed, true);
    assert.equal(r.grant, false);
  });

  test('trạng thái lạ không đổi gì và nói lý do', () => {
    const r = nextOrderState('created', 'hacked');
    assert.equal(r.state, 'created');
    assert.equal(r.changed, false);
    assert.equal(r.reason, 'unknown_state');
  });
});

describe('xsolla · danh mục', () => {
  test('mọi SKU tra ngược được, giá > 0, không phải tài sản', () => {
    for (const c of CATALOG) {
      assert.ok(catalogItem(c.sku), c.sku);
      assert.ok(c.amount > 0);
      // Chỉ cosmetic/consumable — KHÔNG bán token. Bán tài sản bằng fiat sẽ
      // đụng REQ-M5-009 ở một tầng sâu hơn.
      assert.ok(['consumable', 'cosmetic'].includes(c.kind), `${c.sku}: ${c.kind}`);
    }
    assert.equal(catalogItem('khong_ton_tai'), null);
  });
});
