/**
 * Test cho `decisions-openrouter.mjs`. **Chạy offline 100%** — không đồng nào,
 * không mạng, không phụ thuộc máy nào có khoá hay không.
 *
 * Vì sao lại offline khi cả tệp nói về một API mạng: xem ADR-0035 §6. Cổng chặn
 * merge phải tất định. API là `alpha`, model có thể đổi, và một test đỏ vì mạng
 * là test dạy người ta bấm "chạy lại", không dạy điều gì.
 */
import { test, describe } from 'node:test';
import assert from 'node:assert/strict';

import {
  OR_ENDPOINT, OR_DEFAULT_MODEL, OR_MODELS, OR_BANDS,
  ProviderError, resolveProvider, keyFor, headersFor, endpointFor,
  buildOrRequest, readOrAnswer, bandOf, bandForScore, hintFor,
  decideViaOpenRouter, describeOpenRouter,
} from './decisions-openrouter.mjs';

import { GATE_QUESTIONS, band as geminiBand, BANDS as GEMINI_BANDS } from './decisions.mjs';

/* ------------------------------------------------------------------ */
/* Chọn nhà cung cấp — chỗ dễ mất tiền nhất                            */
/* ------------------------------------------------------------------ */

describe('chọn nhà cung cấp: không bao giờ chọn hộ', () => {
  test('chỉ định rõ thắng env, kể cả khi env có cả hai', () => {
    const both = { GEMINI_API_KEY: 'g', OPENROUTER_API_KEY: 'o' };
    assert.equal(resolveProvider('openrouter', both), 'openrouter');
    assert.equal(resolveProvider('gemini', both), 'gemini');
  });

  test('chỉ có một key trong env ⇒ chọn key đó', () => {
    assert.equal(resolveProvider(undefined, { OPENROUTER_API_KEY: 'o' }), 'openrouter');
    assert.equal(resolveProvider(undefined, { GEMINI_API_KEY: 'g' }), 'gemini');
    assert.equal(resolveProvider(undefined, { GOOGLE_API_KEY: 'g' }), 'gemini');
  });

  test('CẢ HAI key mà không chỉ định ⇒ NÉM, không chọn hộ', () => {
    // Đây là khẳng định quan trọng nhất của tệp. Bản nháp đầu tiên của tôi chọn
    // Google ở đúng tình huống này — đúng "ưu tiên cũ", sai về tiền: hoá đơn đi
    // hướng này trong khi người vận hành tưởng hướng kia.
    assert.throws(
      () => resolveProvider(undefined, { GEMINI_API_KEY: 'g', OPENROUTER_API_KEY: 'o' }),
      (e) => e instanceof ProviderError && e.code === 'ambiguous_provider',
    );
  });

  test('chỉ định openrouter mà thiếu key OpenRouter ⇒ lỗi, KHÔNG lặng lẽ dùng Google', () => {
    assert.throws(
      () => resolveProvider('openrouter', { GEMINI_API_KEY: 'g' }),
      (e) => e.code === 'no_key',
    );
  });

  test('không có key nào ⇒ lỗi có tên, không phải undefined', () => {
    assert.throws(() => resolveProvider(undefined, {}), (e) => e.code === 'no_key');
    assert.throws(() => resolveProvider(undefined, {}), /OPENROUTER_API_KEY/);
  });

  test('provider lạ ⇒ lỗi, không rơi vào nhánh mặc định', () => {
    assert.throws(() => resolveProvider('openai', {}), (e) => e.code === 'unknown_provider');
    assert.throws(() => resolveProvider('', {}), (e) => e.code === 'no_key');
  });
});

describe('khoá chỉ nằm ở header, không bao giờ ở body', () => {
  test('header đúng tên cho từng provider', () => {
    const or = headersFor('openrouter', 'k');
    assert.equal(or.authorization, 'Bearer k');
    assert.equal(or['x-goog-api-key'], undefined);

    const gem = headersFor('gemini', 'k');
    assert.equal(gem['x-goog-api-key'], 'k');
    assert.equal(gem.authorization, undefined);
  });

  test('endpoint đúng cho từng provider', () => {
    assert.equal(endpointFor('openrouter'), 'https://openrouter.ai/api/alpha/decisions');
    assert.equal(endpointFor('gemini'), 'https://generativelanguage.googleapis.com/v1beta/decisions');
    assert.throws(() => endpointFor('nope'), (e) => e.code === 'unknown_provider');
  });

  test('keyFor không trả key của provider khác', () => {
    const env = { OPENROUTER_API_KEY: 'o', GEMINI_API_KEY: 'g' };
    assert.equal(keyFor('openrouter', env), 'o');
    assert.equal(keyFor('gemini', env), 'g');
    assert.equal(keyFor('openrouter', { GEMINI_API_KEY: 'g' }), null);
  });

  test('body request KHÔNG chứa khoá — kiểm trên body thật', () => {
    const { body } = buildOrRequest({
      artifact: 'x', questions: { q: { type: 'noul', instructions: 'i' } },
    });
    const s = JSON.stringify(body);
    for (const k of ['apiKey', 'api_key', 'authorization', 'Bearer', 'x-goog']) {
      assert.ok(!s.includes(k), `body không được chứa "${k}"`);
    }
  });
});

/* ------------------------------------------------------------------ */
/* Hình dạng request — chỗ chuyển từ decisions.mjs dễ sai              */
/* ------------------------------------------------------------------ */

describe('body theo hình dạng của OpenRouter, không phải của Gemini', () => {
  test('văn bản nằm ở `state.artifact`, KHÔNG phải `input`', () => {
    const { body } = buildOrRequest({
      artifact: 'văn bản', questions: { q: { type: 'noul', instructions: 'i' } },
    });
    assert.equal(body.state.artifact, 'văn bản');
    assert.equal(body.input, undefined, "gửi `input` cho OpenRouter là 400");
  });

  test('score gửi `criteria` (mảng), KHÔNG gửi `levels`', () => {
    const { body } = buildOrRequest({
      artifact: 'x',
      questions: { s: { type: 'score', instructions: 'i', levels: ['a', 'b', 'c'] } },
    });
    assert.deepEqual(body.questions.s.criteria, ['a', 'b', 'c']);
    assert.equal('levels' in body.questions.s, false);
  });

  test('score nhận cả `criteria` đã có sẵn trong GATE_QUESTIONS cũ', () => {
    // GATE_QUESTIONS dùng `levels`; nếu chỉ nhận `levels` thì khi ai đổi sang
    // `criteria` trong decisions.mjs, tệp này lặng lẽ gửi mảng rỗng.
    const { body } = buildOrRequest({
      artifact: 'x',
      questions: { s: { type: 'score', instructions: 'i', criteria: ['a', 'b'] } },
    });
    assert.deepEqual(body.questions.s.criteria, ['a', 'b']);
  });

  test('bốn câu hỏi gate dùng được nguyên vẹn', () => {
    const { body, errors } = buildOrRequest({ artifact: 'văn bản', questions: GATE_QUESTIONS });
    assert.deepEqual(errors.filter((e) => e.severity !== 'warn'), []);
    assert.equal(Object.keys(body.questions).length, 4);
    assert.equal(body.questions.muc_do_san_sang.criteria.length, 4);
  });

  test('artifact rỗng ⇒ lỗi, và body là null (không gửi nửa vời)', () => {
    const r = buildOrRequest({ artifact: '   ', questions: { q: { type: 'noul', instructions: 'i' } } });
    assert.equal(r.body, null);
    assert.ok(r.errors.some((e) => e.field === 'artifact'));
  });

  test('model lạ chỉ CẢNH BÁO, không chặn — OpenRouter có 600+ model', () => {
    const r = buildOrRequest({
      artifact: 'x', questions: { q: { type: 'noul', instructions: 'i' } }, model: 'ai/moi-tinh',
    });
    assert.ok(r.body, 'vẫn dựng được body');
    const warn = r.errors.find((e) => e.field === 'model');
    assert.equal(warn.severity, 'warn');
  });
});

/* ------------------------------------------------------------------ */
/* Đọc kết quả — dùng CHÍNH response thật trong tài liệu OpenRouter     */
/* ------------------------------------------------------------------ */

describe('đọc response thật (chép từ tài liệu OpenRouter)', () => {
  const REAL = {
    is_bug: { type: 'noul', noul: 0.96 },
    team: {
      type: 'choice', choice: 'payments', confidence: 0.67,
      probabilities: { payments: 0.78, frontend: 0.22, account: 0 },
    },
    urgency: {
      type: 'score', score: 1.99, confidence: 0.99,
      probabilities: { 0: 0, 1: 0, 2: 1 },
      legend: { 0: 'Can wait', 1: 'This week', 2: 'Blocking revenue' },
    },
  };

  test('noul ⇒ p đúng', () => {
    const r = readOrAnswer(REAL.is_bug);
    assert.equal(r.type, 'noul');
    assert.equal(r.p, 0.96);
  });

  test('choice ⇒ chọn đúng nhãn và xác suất CỦA NHÃN ĐÓ', () => {
    const r = readOrAnswer(REAL.team);
    assert.equal(r.pick, 'payments');
    assert.equal(r.p, 0.78);
    assert.equal(r.confidence, 0.67);
  });

  test('choice: nhãn không có trong probabilities ⇒ p undefined, không phải 0', () => {
    // Khác nhau rất xa: `undefined` ⇒ khong_ro (phải có người đọc);
    // `0` ⇒ khong_dat (máy nói không đạt). Hai kết luận trái ngược.
    const r = readOrAnswer({ choice: 'x', probabilities: { y: 0.9 } });
    assert.equal(r.p, undefined);
  });

  test('score ⇒ GIỮ phân bố, không chỉ một số', () => {
    const r = readOrAnswer(REAL.urgency);
    assert.equal(r.score, 1.99);
    assert.deepEqual(r.probabilities, [0, 0, 1], 'khoá "0"/"1"/"2" thành mảng đúng thứ tự');
    assert.equal(r.legend['2'], 'Blocking revenue');
  });

  test('score: khoá không theo thứ tự vẫn đọc đúng thứ tự số', () => {
    // JSON object không đảm bảo thứ tự. Nếu đọc theo thứ tự khai báo thì
    // "10" sẽ đứng trước "2" và mọi thang >10 bậc bị đảo.
    const r = readOrAnswer({ score: 2, probabilities: { 10: 0.1, 2: 0.9, 1: 0 } });
    assert.deepEqual(r.probabilities, [0, 0.9, 0.1]);
  });

  test('hình dạng lạ ⇒ null, KHÔNG ném và KHÔNG đoán', () => {
    for (const bad of [null, undefined, {}, { noul: 'cao' }, { score: '1.9' }, 42]) {
      assert.equal(readOrAnswer(bad), null, `phải trả null cho ${JSON.stringify(bad)}`);
    }
  });

  test('xác suất ngoài [0,1] bị kẹp, không được tràn ra ngoài', () => {
    assert.equal(readOrAnswer({ noul: 1.7 }).p, 1);
    assert.equal(readOrAnswer({ noul: -3 }).p, 0);
  });
});

/* ------------------------------------------------------------------ */
/* Phân dải — ba dải, và score dùng PHÂN BỐ                            */
/* ------------------------------------------------------------------ */

describe('phân dải: ba dải, không hai; score dùng phân bố', () => {
  test('ngưỡng KHỚP decisions.mjs — lệch là hai đường cho hai kết luận', () => {
    assert.deepEqual(OR_BANDS, GEMINI_BANDS);
    for (const p of [0, 0.49, 0.5, 0.79, 0.8, 0.95, 1]) {
      assert.equal(bandOf(p), geminiBand(p), `p=${p} phải cùng dải ở hai provider`);
    }
  });

  test('không có số ⇒ khong_ro, KHÔNG mặc định đạt', () => {
    for (const bad of [undefined, null, NaN, '0.9', {}]) {
      assert.equal(bandOf(bad), 'khong_ro');
    }
  });

  test('score: khối lượng ở bậc cao nhất ⇒ dat', () => {
    assert.equal(bandForScore([0, 0.01, 0.99]), 'dat');
  });

  test('score: khối lượng dồn nửa dưới ⇒ khong_dat', () => {
    assert.equal(bandForScore([0.9, 0.05, 0.05]), 'khong_dat');
  });

  test('score: 50/50 hai ĐẦU thang ⇒ hoi — chỗ con số trộn không phân biệt được', () => {
    // `score` trộn của [0.5,0,0,0.5] là 1.5/3 = 0.5 ⇒ nếu phân dải theo số trộn
    // thì rơi vào `hoi` một cách tình cờ. Nhưng [0.5,0.5,0,0] cũng cho 0.5.
    // Phân bố phân biệt hai ca này; con số thì không.
    assert.equal(bandForScore([0.5, 0, 0, 0.5]), 'hoi');
    assert.equal(bandForScore([0.95, 0.05, 0, 0]), 'khong_dat');
  });

  test('score: phân bố KHÁC cách vị trí trộn — và chưa biết cách nào đúng', () => {
    // Đo trên bản ĐÚNG (đã kiểm sau khi khôi phục, xem ADR-0035 §6.2):
    // 200.000 phân bố ngẫu nhiên, thang 3..6 bậc ⇒ 82.755 ca lệch (41,4%).
    //
    // Test này không tuyên bố ưu việt. Nó chỉ khoá rằng HAI CÁCH KHÁC NHAU —
    // nếu một ngày ai đó "đơn giản hoá" hàm này về cách vị trí trộn, con số
    // dưới đây sẽ báo động, và người đó phải đọc ADR-0035 §6.2 trước khi đổi.
    const byExact = (p) => {
      const n = p.length;
      const exact = p.reduce((s, v, i) => s + v * i, 0) / (n - 1);
      if (p[n - 1] >= OR_BANDS.high) return 'dat';
      if (exact < OR_BANDS.low) return 'khong_dat';
      return 'hoi';
    };

    // Ca tất định, không dùng Math.random trong test.
    const cases = [
      [0.6, 0.1, 0.3],       // hàm: hoi    · vị trí (0.35): khong_dat
      [0.1, 0.2, 0.7],       // hàm: hoi    · vị trí (0.30): khong_dat
      [0, 0.5, 0.5],         // hàm: hoi    · vị trí (0.75): hoi
      [0.7, 0.1, 0.2],       // hàm: khong_dat? nửa dưới = 0.8 ⇒ khong_dat
    ];
    assert.equal(bandForScore([0.6, 0.1, 0.3]), 'hoi');
    assert.equal(byExact([0.6, 0.1, 0.3]), 'khong_dat');
    assert.equal(bandForScore([0.7, 0.1, 0.2]), 'khong_dat',
      'nửa dưới = 0.7+0.1 = 0.8 ≥ high ⇒ khong_dat');

    // Lưới 2 đỉnh trên thang 3..6 bậc: phải có ca lệch, nếu không thì hoặc hàm
    // đã bị đổi về cách vị trí, hoặc ngưỡng đã đổi.
    let diffs = 0;
    for (let n = 3; n <= 6; n += 1) {
      for (let i = 0; i < n; i += 1) {
        for (let j = 0; j < n; j += 1) {
          const p = new Array(n).fill(0);
          p[i] += 0.5; p[j] += 0.5;
          if (bandForScore(p) !== byExact(p)) diffs += 1;
        }
      }
    }
    assert.ok(diffs > 0,
      'hai cách phải lệch nhau trên lưới 2 đỉnh — nếu không, hàm đã bị đổi về cách vị trí trộn');
    assert.deepEqual(cases.length, 4);
  });

  test('score: `[0.6,0.1,0.3]` ⇒ hoi (không phải khong_dat) — chốt hành vi đã chọn', () => {
    // Đây là hành vi có thể gây tranh cãi nhất trong tệp: 70% khối lượng nằm ở
    // nửa dưới thang (0.6 + 0.1), nhưng hàm nói `hoi` chứ không nói `khong_dat`,
    // vì ngưỡng là 0.8 chứ không phải 0.7. Nếu PO muốn chặt hơn, đổi `OR_BANDS`
    // — không sửa hàm này. ADR-0035 §6.2 ghi lại lựa chọn này.
    assert.equal(bandForScore([0.6, 0.1, 0.3]), 'hoi');
    assert.ok(0.6 + 0.1 < OR_BANDS.high, '0.7 < 0.8 — vì thế mới là hoi');
  });

  test('score: không có phân bố ⇒ khong_ro, không đoán từ `score`', () => {
    for (const bad of [undefined, null, [], 'x']) assert.equal(bandForScore(bad), 'khong_ro');
  });

  test('mọi dải ⇒ mayQuyet === false, kể cả 0.999', () => {
    const cases = [
      { type: 'noul', p: 0.999 }, { type: 'noul', p: 0.0 },
      { type: 'noul', p: 0.5 }, { type: 'noul', p: undefined },
      { type: 'score', probabilities: [0, 0, 1] }, { type: 'score', probabilities: null },
    ];
    for (const c of cases) {
      const h = hintFor('openrouter', c);
      assert.equal(h.mayQuyet, false, `mayQuyet phải false cho ${JSON.stringify(c)}`);
      assert.equal(h.provider, 'openrouter');
    }
  });

  test('hint ghi tên provider — biết AI nói, không chỉ nói gì', () => {
    assert.equal(hintFor('gemini', { type: 'noul', p: 0.9 }).provider, 'gemini');
    assert.equal(hintFor('openrouter', { type: 'noul', p: 0.9 }).provider, 'openrouter');
  });

  test('reading null ⇒ khong_ro, không crash', () => {
    const h = hintFor('openrouter', null);
    assert.equal(h.band, 'khong_ro');
    assert.equal(h.action, 'xem_lai_ky');
  });
});

/* ------------------------------------------------------------------ */
/* Gọi mạng — chỉ bằng fetch GIẢ, không bao giờ ra Internet            */
/* ------------------------------------------------------------------ */

describe('đường gọi mạng, kiểm bằng fetch giả', () => {
  const fake = (payload, { status = 200, capture } = {}) => async (url, init) => {
    if (capture) Object.assign(capture, { url, init });
    return {
      ok: status >= 200 && status < 300,
      status,
      json: async () => payload,
      text: async () => JSON.stringify(payload),
    };
  };

  test('gửi đúng endpoint, đúng header, đúng body', async () => {
    const cap = {};
    const r = await decideViaOpenRouter({
      artifact: 'văn bản', apiKey: 'sk-or-test',
      questions: { q: { type: 'noul', instructions: 'i' } },
      fetchImpl: fake({ answers: { q: { type: 'noul', noul: 0.9 } } }, { capture: cap }),
    });
    assert.equal(r.ok, true);
    assert.equal(cap.url, OR_ENDPOINT);
    assert.equal(cap.init.headers.authorization, 'Bearer sk-or-test');
    const sent = JSON.parse(cap.init.body);
    assert.equal(sent.state.artifact, 'văn bản');
    assert.equal(sent.model, OR_DEFAULT_MODEL);
  });

  test('`usage` được giữ — đó là con số DUY NHẤT về tiền, và đến từ nhà cung cấp', async () => {
    const r = await decideViaOpenRouter({
      artifact: 'x', apiKey: 'k',
      questions: { q: { type: 'noul', instructions: 'i' } },
      fetchImpl: fake({ answers: {}, usage: { input_tokens: 476, output_tokens: 0, cost: 0.000019992 } }),
    });
    assert.equal(r.usage.cost, 0.000019992);
    assert.equal(r.usage.output_tokens, 0);
  });

  test('fetchImpl: null ⇒ TẮT mạng, và nói rõ là tắt chứ không phải lỗi mạng', async () => {
    const r = await decideViaOpenRouter({
      artifact: 'x', apiKey: 'k',
      questions: { q: { type: 'noul', instructions: 'i' } },
      fetchImpl: null,
    });
    assert.equal(r.ok, false);
    assert.equal(r.errors[0].field, 'fetch');
  });

  test('thiếu apiKey ⇒ dừng trước khi dựng body, không gọi gì', async () => {
    let called = false;
    const r = await decideViaOpenRouter({
      artifact: 'x', questions: { q: { type: 'noul', instructions: 'i' } },
      fetchImpl: async () => { called = true; return {}; },
    });
    assert.equal(r.ok, false);
    assert.equal(called, false, 'không được gọi mạng khi thiếu khoá');
  });

  test('HTTP 402 (hết tiền) ⇒ ok:false kèm status, không ném', async () => {
    const r = await decideViaOpenRouter({
      artifact: 'x', apiKey: 'k',
      questions: { q: { type: 'noul', instructions: 'i' } },
      fetchImpl: fake({ error: 'insufficient credits' }, { status: 402 }),
    });
    assert.equal(r.ok, false);
    assert.equal(r.status, 402);
  });

  test('lỗi MẠNG khác lỗi HTTP — phải phân biệt được', async () => {
    const r = await decideViaOpenRouter({
      artifact: 'x', apiKey: 'k',
      questions: { q: { type: 'noul', instructions: 'i' } },
      fetchImpl: async () => { throw new Error('ECONNRESET'); },
    });
    assert.equal(r.ok, false);
    assert.equal(r.errors[0].field, 'network');
    assert.equal(r.status, undefined);
  });
});

/* ------------------------------------------------------------------ */
/* Mô tả công khai — không được nói quá                                */
/* ------------------------------------------------------------------ */

describe('describeOpenRouter không được nói quá', () => {
  test('nói rõ KHÔNG quyết gate và KHÔNG chạy CI', () => {
    const d = describeOpenRouter();
    assert.equal(d.may_decide_gate, false);
    assert.equal(d.runs_in_ci, false);
    assert.equal(d.dependencies, 0);
  });

  test('danh sách model đều ghi provider — không có mục mồ côi', () => {
    const d = describeOpenRouter();
    assert.equal(d.models.length, OR_MODELS.length);
    for (const m of d.models) {
      assert.ok(m.id && m.provider && m.note, `${m.id} thiếu thông tin`);
    }
  });

  test('không lộ khoá nào trong mô tả', () => {
    const s = JSON.stringify(describeOpenRouter());
    for (const k of ['sk-or-', 'Bearer ', 'secret']) {
      assert.ok(!s.includes(k), `mô tả không được chứa "${k}"`);
    }
  });
});

/* ------------------------------------------------------------------ */
/* Sự thật về việc CHƯA gọi API thật                                   */
/* ------------------------------------------------------------------ */

describe('trung thực về việc chưa kiểm chứng', () => {
  test('môi trường này KHÔNG có khoá nào — nên mọi thứ trên là đọc tài liệu', () => {
    // Test này cố ý ĐỎ nếu ai đó chạy nó trên máy có key, để buộc người đó
    // cập nhật ADR-0035 §6.5 thay vì tin rằng hình dạng đã được đối chiếu thật.
    // Đó là điều ADR-0029 §6.1 ước có và không có.
    const has = ['OPENROUTER_API_KEY', 'GEMINI_API_KEY', 'GOOGLE_API_KEY']
      .filter((k) => process.env[k]);
    assert.deepEqual(has, [],
      `có ${has.join(', ')} ⇒ chạy được API THẬT. Hãy chạy CLI, ghi kết quả vào ADR-0035 §6.5.`);
  });
});
