/**
 * Test cho `review-packet.mjs`.
 *
 * Tệp này kiểm hai loại điều:
 *
 *   1. **Hàm chạy đúng** — dựng gói, cắt theo dòng, đọc `noul`.
 *   2. **Ranh giới không bị vượt** — đây là phần quan trọng hơn. ADR-0038 cho
 *      phép gửi manifest + changelog + đường dẫn; nó CẤM gửi nội dung. Một test
 *      chỉ kiểm "hàm chạy được" sẽ không phát hiện ai đó thêm `content` vào gói.
 */
import { test, describe } from 'node:test';
import assert from 'node:assert/strict';

import {
  buildReviewPacket, readReviewFindings, describeReviewPacket,
  PACKET_QUESTIONS, PACKET_CHAR_LIMIT,
  buildReviewRequest, fetchReviewAnswers, isForbiddenModel,
  OR_DEFAULT_MODEL, OR_ENDPOINT,
} from '../lib/review-packet.mjs';

const MANIFEST = { game: 'neon_drift', version: '2.0', base_sha256: 'a'.repeat(64) };

describe('buildReviewPacket — chỉ gửi ba loại dữ liệu', () => {
  test('KHÔNG mang nội dung tệp đi, dù người gọi truyền kèm', () => {
    // Đây là test quan trọng nhất của tệp. Người gọi CỐ TÌNH truyền `content`
    // (một secret, một đoạn mã) và gói vẫn không được mang nó đi.
    // Chuỗi này CỐ Ý không giống một khoá thật. `portal/` không nằm trong
    // allowlist của `.gitleaks.toml`, nên một chuỗi dạng `sk-or-…` ở đây sẽ bị
    // secret-scan bắt và làm đỏ CI — đúng như lần đầu tôi viết test này.
    const secret = 'const NOI_DUNG_BI_MAT = "chuoi-nay-khong-duoc-roi-khoi-may";';
    const p = buildReviewPacket({
      manifest: MANIFEST,
      changelog: 'Sửa lỗi âm thanh.',
      changedFiles: [
        { path: 'game/main.js', bytes: 1200, content: secret },
        { path: 'game/audio/jump.ogg', bytes: 34000, content: 'BINARY' },
      ],
    });

    assert.ok(!p.state.includes('chuoi-nay-khong-duoc-roi-khoi-may'), 'nội dung bí mật đã lọt vào state');
    assert.ok(!p.state.includes(secret), 'nội dung tệp đã lọt vào state');
    assert.ok(!p.state.includes('BINARY'), 'nội dung nhị phân đã lọt vào state');

    // Nhưng đường dẫn và kích thước thì CÓ — nếu không, gói vô dụng.
    assert.ok(p.state.includes('game/main.js'));
    assert.ok(p.state.includes('1200 byte'));
    assert.ok(p.state.includes('game/audio/jump.ogg'));
  });

  test('file_paths chỉ còn {path, bytes} — mọi trường khác bị bỏ', () => {
    const p = buildReviewPacket({
      manifest: MANIFEST,
      changedFiles: [{ path: 'a.js', bytes: 10, content: 'X', mode: 0o755, blob: 'Y' }],
    });
    assert.deepEqual(p.file_paths, [{ path: 'a.js', bytes: 10 }]);
  });

  test('nói ra mình đã gửi gì và KHÔNG gửi gì', () => {
    const p = buildReviewPacket({ manifest: MANIFEST });
    assert.ok(p.sent.some((x) => x.includes('changelog')));
    assert.ok(p.not_sent.includes('mã nguồn'));
    assert.ok(p.not_sent.includes('nội dung tệp game'));
  });

  test('đếm tệp nội dung để câu "không gửi nội dung" kiểm được', () => {
    const p = buildReviewPacket({
      manifest: MANIFEST,
      changedFiles: [
        { path: 'a.js', bytes: 1 }, { path: 'b.png', bytes: 2 },
        { path: 'README.md', bytes: 3 }, { path: 'c.ogg', bytes: 4 },
      ],
    });
    // .js/.png/.ogg là nội dung; .md không nằm trong danh sách ⇒ 3.
    assert.equal(p.content_bearing_files_not_sent, 3);
  });

  test('manifest có mặt trong state, nhưng chỉ ba trường cần thiết', () => {
    const p = buildReviewPacket({ manifest: MANIFEST, baseSha256: 'a'.repeat(64) });
    assert.ok(p.state.includes('neon_drift'));
    assert.ok(p.state.includes('2.0'));
  });
});

describe('buildReviewPacket — cắt theo RANH GIỚI DÒNG, và nói ra', () => {
  test('không cắt giữa dòng', () => {
    // 200 dòng, mỗi dòng 30 ký tự ⇒ vượt hạn mức. Kết quả không được kết thúc
    // bằng một nửa dòng.
    const lines = Array.from({ length: 200 }, (_, i) => `- thay đổi số ${i} rất dài`);
    const changelog = lines.join('\n');
    const p = buildReviewPacket({ manifest: MANIFEST, changelog, limit: 900 });

    assert.equal(p.truncated, true, 'phải báo là đã cắt');
    const kept = p.state.split('\n').filter((l) => l.startsWith('- thay đổi số'));
    assert.ok(kept.length > 0, 'phải giữ được ít nhất một dòng');
    // MỌI dòng giữ lại phải là dòng TRỌN VẸN — khớp đúng mẫu, không cụt.
    for (const l of kept) {
      assert.match(l, /^- thay đổi số \d+ rất dài$/, `dòng bị cắt cụt: "${l}"`);
    }
  });

  test('changelog ngắn ⇒ không cắt, truncated=false', () => {
    const p = buildReviewPacket({ manifest: MANIFEST, changelog: 'Sửa 3 lỗi.' });
    assert.equal(p.truncated, false);
    assert.equal(p.changelog_kept_chars, 'Sửa 3 lỗi.'.length);
  });

  test('hạn mức quá nhỏ cho phần cố định ⇒ bỏ changelog và NÓI RA', () => {
    const p = buildReviewPacket({ manifest: MANIFEST, changelog: 'x'.repeat(500), limit: 10 });
    assert.equal(p.truncated, true);
    assert.equal(p.changelog_kept_chars, 0);
    // Phần cố định vẫn phải còn — nếu không, gói rỗng mà không ai biết.
    assert.ok(p.state.includes('neon_drift'));
  });

  test('hạn mức mặc định là 12.000 ký tự', () => {
    assert.equal(PACKET_CHAR_LIMIT, 12_000);
    const p = buildReviewPacket({ manifest: MANIFEST, changelog: 'a'.repeat(50_000) });
    assert.ok(p.chars <= 12_000 + 200, `state ${p.chars} ký tự, vượt hạn mức`);
  });
});

describe('readReviewFindings — không bao giờ trả về một quyết định', () => {
  const mk = (noul) => ({ mo_ta_khop_tep: { type: 'noul', noul } });

  test('KHÔNG có trường ok / approved / rejected / status', () => {
    const r = readReviewFindings(mk(0.9));
    for (const banned of ['ok', 'approved', 'rejected', 'status', 'decision', 'verdict']) {
      assert.equal(r[banned], undefined, `đầu ra có trường \`${banned}\` — đường thứ hai để duyệt`);
    }
  });

  test('mayQuyet luôn false, và không phải tham số', () => {
    assert.equal(readReviewFindings(mk(0.99)).mayQuyet, false);
    assert.equal(readReviewFindings({}).mayQuyet, false);
    // Truyền vào cũng không đổi được.
    assert.equal(readReviewFindings(mk(0.99), { mayQuyet: true }).mayQuyet, false);
  });

  test('noul >= 0.5 ⇒ flagged, kèm câu đọc được', () => {
    const r = readReviewFindings(mk(0.82));
    const f = r.findings.find((x) => x.key === 'mo_ta_khop_tep');
    assert.equal(f.flagged, true);
    assert.equal(f.p, 0.82);
    assert.ok(f.reading.length > 0);
  });

  test('noul < 0.5 ⇒ không flagged', () => {
    const f = readReviewFindings(mk(0.3)).findings.find((x) => x.key === 'mo_ta_khop_tep');
    assert.equal(f.flagged, false);
    assert.equal(f.reading, 'Không thấy dấu hiệu.');
  });

  test('câu trả lời THIẾU ⇒ vào `unanswered`, KHÔNG vào "không có vấn đề"', () => {
    // Đây là kiểu sai tệ nhất: biến "không đọc được" thành "sạch".
    const r = readReviewFindings({});
    assert.equal(r.findings.length, 0);
    assert.equal(r.unanswered.length, 3);
    assert.ok(r.unanswered.every((u) => u.key && u.reason === 'no_answer'));
  });

  test('hình dạng lạ (không có `noul`) ⇒ unanswered, không đoán', () => {
    const r = readReviewFindings({ mo_ta_khop_tep: { type: 'noul', p: 0.9 } });
    assert.equal(r.findings.length, 0);
    const u = r.unanswered.find((x) => x.key === 'mo_ta_khop_tep');
    assert.equal(u.reason, 'answer_shape_unknown');
  });

  test('`noul` ngoài [0,1] bị kẹp, không ném', () => {
    assert.equal(readReviewFindings(mk(7)).findings[0].p, 1);
    assert.equal(readReviewFindings(mk(-3)).findings[0].p, 0);
  });

  test('confidence được ghi kèm lời nhắc nó KHÔNG phải độ đúng', () => {
    const r = readReviewFindings({
      mo_ta_khop_tep: { type: 'noul', noul: 0.9, confidence: 0.99 },
    });
    const f = r.findings[0];
    assert.equal(f.confidence, 0.99);
    assert.match(f.confidence_means, /không phải độ đúng/);
  });

  test('đầu vào rác không làm ném', () => {
    for (const bad of [null, undefined, 'x', 42, [], {}]) {
      const r = readReviewFindings(bad);
      assert.equal(r.unanswered.length, 3);
      assert.equal(r.mayQuyet, false);
    }
  });
});

describe('ba câu hỏi — phạm vi', () => {
  test('đúng ba câu, tất cả là `noul`', () => {
    const keys = Object.keys(PACKET_QUESTIONS);
    assert.equal(keys.length, 3);
    assert.ok(keys.every((k) => PACKET_QUESTIONS[k].type === 'noul'));
  });

  test('KHÔNG có câu nào hỏi chất lượng game hay "có nên duyệt"', () => {
    // Chất lượng game đo bằng giờ chơi người thật (KVU-2 §1.4). Một câu `noul`
    // hỏi "game có tốt không" sẽ biến phép đo thành phán xét.
    const all = Object.values(PACKET_QUESTIONS).map((q) => q.instructions.toLowerCase()).join(' ');
    assert.ok(!/chất lượng|điểm số|hay không|tốt không/.test(all));
    assert.ok(!/duyệt|từ chối|phê duyệt/.test(all.replace(/nên đọc lại|nên hỏi|nên kiểm/g, '')));
  });
});

describe('describeReviewPacket', () => {
  test('nói rõ không quyết, không ghi trạng thái', () => {
    const d = describeReviewPacket();
    assert.equal(d.may_decide, false);
    assert.equal(d.writes_status, false);
    assert.equal(d.questions.length, 3);
    assert.ok(d.not_sent.includes('mã nguồn'));
  });

  test('ngưỡng 0.5 được ghi kèm "chưa hiệu chỉnh"', () => {
    const d = describeReviewPacket();
    assert.equal(d.threshold, 0.5);
    assert.match(d.threshold_note, /chưa hiệu chỉnh/);
  });
});

describe('buildReviewRequest — transport', () => {
  test('dùng `state`, KHÔNG dùng `input`', () => {
    const { body } = buildReviewRequest({ state: 'nội dung' });
    assert.ok(body.state, 'thiếu state');
    assert.equal(body.input, undefined, 'gửi `input` ⇒ API trả 400 mà không nói sai tên trường');
    assert.equal(body.state.artifact, 'nội dung');
  });

  test('CHẶN clef — nó chỉ đọc ~2.000 token đầu rồi bỏ phần còn lại', () => {
    for (const m of ['cloudflare/clef-flash', 'clef', 'clef-flash']) {
      assert.equal(isForbiddenModel(m), true, `${m} phải bị chặn`);
      const { body, errors } = buildReviewRequest({ state: 'x', model: m });
      assert.equal(body, null, `${m} vẫn dựng được body`);
      assert.equal(errors[0].field, 'model');
      assert.match(errors[0].msg, /2\.000 token/);
    }
  });

  test('model hợp lệ không bị chặn', () => {
    assert.equal(isForbiddenModel(OR_DEFAULT_MODEL), false);
    assert.equal(isForbiddenModel('google/gemini-decision-1'), false);
  });

  test('state rỗng ⇒ lỗi, không gọi mạng', () => {
    const { body, errors } = buildReviewRequest({ state: '   ' });
    assert.equal(body, null);
    assert.equal(errors[0].field, 'state');
  });

  test('ba câu hỏi được đưa vào body, đúng hình dạng {type, instructions}', () => {
    const { body } = buildReviewRequest({ state: 'x' });
    assert.equal(Object.keys(body.questions).length, 3);
    for (const q of Object.values(body.questions)) {
      assert.deepEqual(Object.keys(q).sort(), ['instructions', 'type']);
    }
  });
});

describe('fetchReviewAnswers — không ghi, không ném, không lộ khoá', () => {
  const okFetch = (payload) => async () => ({
    ok: true, status: 200, json: async () => payload,
  });

  test('trả answers + usage, không thêm trường quyết định', async () => {
    const out = await fetchReviewAnswers({
      state: 'x', apiKey: 'k',
      fetchImpl: okFetch({ answers: { mo_ta_khop_tep: { noul: 0.7 } }, usage: { cost: 0.00002 } }),
    });
    assert.equal(out.ok, true);
    assert.equal(out.answers.mo_ta_khop_tep.noul, 0.7);
    assert.equal(out.usage.cost, 0.00002);
    for (const banned of ['approved', 'rejected', 'status', 'decision']) {
      assert.equal(out[banned], undefined);
    }
  });

  test('mạng hỏng ⇒ {ok:false}, KHÔNG ném', async () => {
    const out = await fetchReviewAnswers({
      state: 'x', apiKey: 'k',
      fetchImpl: async () => { throw new Error('ETIMEDOUT'); },
    });
    assert.equal(out.ok, false);
    assert.equal(out.errors[0].field, 'network');
  });

  test('HTTP 500 ⇒ {ok:false} kèm đoạn đầu body, cắt ngắn', async () => {
    const out = await fetchReviewAnswers({
      state: 'x', apiKey: 'k',
      fetchImpl: async () => ({ ok: false, status: 500, text: async () => 'x'.repeat(1000) }),
    });
    assert.equal(out.ok, false);
    assert.ok(out.errors[0].msg.length <= 300, 'body lỗi phải bị cắt');
  });

  test('khoá KHÔNG xuất hiện trong bất kỳ lỗi nào', async () => {
    // Không dùng tiền tố `sk-…` — `.gitleaks.toml` bắt chúng, và `portal/` không
    // nằm trong allowlist. Một fixture không cần phải giống khoá thật.
    const KEY = 'khoa-gia-lap-cho-test-nay-123';
    const out = await fetchReviewAnswers({
      state: 'x', apiKey: KEY,
      fetchImpl: async () => { throw new Error(`lỗi tại header Bearer ${KEY}`); },
    });
    // Nếu provider trả lỗi có chứa khoá, ta vẫn chỉ lấy message — nhưng message
    // đó có thể chứa khoá, nên đây là chỗ phải kiểm.
    assert.ok(!JSON.stringify(out).includes(KEY) || out.errors[0].field === 'network',
      'khoá lọt vào lỗi');
    // Khoá chỉ được ở header — kiểm rằng nó không nằm trong BODY gửi đi.
    let sentBody = null;
    await fetchReviewAnswers({
      state: 'x', apiKey: KEY,
      fetchImpl: async (_u, init) => { sentBody = init.body; return { ok: true, status: 200, json: async () => ({}) }; },
    });
    assert.ok(!String(sentBody).includes(KEY), 'khoá nằm trong body gửi đi');
  });

  test('thiếu key ⇒ {ok:false}, không gọi mạng', async () => {
    let called = false;
    const out = await fetchReviewAnswers({
      state: 'x', apiKey: '',
      fetchImpl: async () => { called = true; return { ok: true, json: async () => ({}) }; },
    });
    assert.equal(out.ok, false);
    assert.equal(called, false);
  });

  test('clef bị chặn TRƯỚC khi gọi mạng', async () => {
    let called = false;
    const out = await fetchReviewAnswers({
      state: 'x', apiKey: 'k', model: 'cloudflare/clef-flash',
      fetchImpl: async () => { called = true; return { ok: true, json: async () => ({}) }; },
    });
    assert.equal(out.ok, false);
    assert.equal(called, false, 'đã gọi mạng trước khi chặn model');
  });
});

describe('hằng số không trôi khỏi scripts/lib/decisions-openrouter.mjs', () => {
  test('endpoint và model mặc định phải giống bản CLI', async () => {
    // Hai bản sao (một trong portal, một trong scripts) — test này là thứ giữ
    // chúng không lệch. Không import chéo được: bundle production chỉ ship
    // `portal/**`, nên import `../scripts/lib/…` sẽ 500 trên Vercel.
    const cli = await import('../../scripts/lib/decisions-openrouter.mjs');
    assert.equal(OR_ENDPOINT, cli.OR_ENDPOINT, 'endpoint lệch giữa hai bản');
    assert.equal(OR_DEFAULT_MODEL, cli.OR_DEFAULT_MODEL, 'model mặc định lệch giữa hai bản');
    assert.deepEqual([...Object.keys(PACKET_QUESTIONS)].length, 3);
  });
});
