/**
 * decisions.test.mjs — test cho cầu Decisions API.
 *
 * Chạy offline: `node --test scripts/lib/decisions.test.mjs`
 *
 * Ba nhóm:
 *   D-01..  dựng request đúng hình dạng API
 *   D-10..  đọc kết quả — ba loại trả ba hình dạng khác nhau
 *   D-20..  phân dải + gợi ý gate: **máy không bao giờ được quyết**
 */

import test from "node:test";
import assert from "node:assert/strict";

import {
  BANDS,
  ENDPOINT,
  GATE_QUESTIONS,
  LIMITS,
  MODEL,
  band,
  buildRequest,
  decide,
  gateHint,
  readAnswer,
  validateQuestion,
} from "./decisions.mjs";

/* ---------------------------------------------------------------------- */
/* Dựng request                                                           */
/* ---------------------------------------------------------------------- */

test("D-01 · body có đúng 3 khoá top-level", () => {
  const { body, errors } = buildRequest({
    input: "văn bản",
    questions: { a: { type: "noul", instructions: "Có không?" } },
  });
  assert.deepEqual(errors, []);
  assert.deepEqual(Object.keys(body).sort(), ["input", "model", "questions"]);
  assert.equal(body.model, MODEL);
});

test("D-02 · bỏ trường chỉ dùng ở client khỏi payload", () => {
  const { body } = buildRequest({
    input: "x",
    questions: {
      b: { type: "choice", instructions: "Chọn", criteria: { a: "A", b: "B" }, label: "nhãn", hint: "gợi ý" },
    },
  });
  assert.deepEqual(Object.keys(body.questions.b).sort(), ["criteria", "instructions", "type"]);
});

test("D-03 · 🔴 input rỗng bị chặn TRƯỚC khi gọi mạng", async () => {
  const { errors } = buildRequest({ input: "   ", questions: { a: { type: "noul", instructions: "?" } } });
  assert.ok(errors.some((e) => e.field === "input"));

  // và decide() không gọi fetch khi build đã lỗi
  let called = 0;
  const r = await decide({
    input: "   ",
    questions: { a: { type: "noul", instructions: "?" } },
    apiKey: "k",
    fetchImpl: async () => {
      called++;
      return { ok: true, json: async () => ({}) };
    },
  });
  assert.equal(r.ok, false);
  assert.equal(called, 0, "không được gọi mạng khi request đã sai");
});

test("D-04 · choice dưới 2 option bị chặn, nêu đúng key + field", () => {
  const errs = validateQuestion("k", {
    type: "choice",
    instructions: "c",
    criteria: { only: "một" },
  });
  assert.equal(errs.length, 1);
  assert.equal(errs[0].field, "criteria");
  assert.equal(errs[0].key, "k");
});

test("D-05 · score ngoài khoảng bậc bị chặn", () => {
  const one = validateQuestion("k", { type: "score", instructions: "s", levels: ["a"] });
  assert.equal(one[0].field, "levels");
  assert.match(one[0].msg, new RegExp(String(LIMITS.minLevels)));
});

test("D-06 · type lạ bị chặn và nêu danh sách hợp lệ", () => {
  const errs = validateQuestion("k", { type: "text", instructions: "s" });
  assert.equal(errs[0].field, "type");
  assert.match(errs[0].msg, /noul/);
});

test("D-07 · key có dấu cách bị chặn", () => {
  const errs = validateQuestion("co dau cach", { type: "noul", instructions: "?" });
  assert.equal(errs[0].field, "key");
});

test("D-08 · quá 1000 câu hỏi bị chặn", () => {
  const questions = {};
  for (let i = 0; i < LIMITS.questionsPerRequest + 1; i++) {
    questions[`q${i}`] = { type: "noul", instructions: "?" };
  }
  const { errors } = buildRequest({ input: "x", questions });
  assert.ok(errors.some((e) => e.field === "questions"));
});

test("D-09 · GATE_QUESTIONS tự nó phải hợp lệ", () => {
  for (const [k, q] of Object.entries(GATE_QUESTIONS)) {
    assert.deepEqual(validateQuestion(k, q), [], `câu hỏi mẫu "${k}" không hợp lệ`);
  }
});

/* ---------------------------------------------------------------------- */
/* Đọc kết quả                                                            */
/* ---------------------------------------------------------------------- */

test("D-10 · noul → p", () => {
  const a = readAnswer({ noul: 0.93, confidence: 0.8 });
  assert.equal(a.type, "noul");
  assert.equal(a.p, 0.93);
  assert.equal(a.confidence, 0.8);
});

test("D-11 · choice → pick + p của đúng option đó", () => {
  const a = readAnswer({ choice: "b", probabilities: { a: 0.2, b: 0.7, c: 0.1 } });
  assert.equal(a.pick, "b");
  assert.equal(a.p, 0.7);
});

test("D-12 · choice trả tên option KHÔNG có trong probabilities ⇒ p undefined, không đoán", () => {
  const a = readAnswer({ choice: "z", probabilities: { a: 0.5, b: 0.5 } });
  assert.equal(a.pick, "z");
  assert.equal(a.p, undefined, "không được lấy đại một xác suất khác");
});

test("D-13 · score → p undefined nhưng vẫn đọc được", () => {
  const a = readAnswer({ score: 2.4, probabilities: { "0": 0.1, "1": 0.4, "2": 0.5 } });
  assert.equal(a.type, "score");
  assert.equal(a.p, undefined);
  assert.ok(a);
});

test("D-14 · hình dạng dự phòng probabilities.true vẫn đọc được", () => {
  const a = readAnswer({ probabilities: { true: 0.66 } });
  assert.equal(a.type, "noul");
  assert.equal(a.p, 0.66);
});

test("D-15 · rác ⇒ null, không ném lỗi", () => {
  assert.equal(readAnswer(null), null);
  assert.equal(readAnswer({}), null);
  assert.equal(readAnswer({ noul: "0.9" }), null, "chuỗi không phải số ⇒ không đọc");
});

test("D-16 · noul ngoài [0,1] bị kẹp lại", () => {
  assert.equal(readAnswer({ noul: 1.7 }).p, 1);
  assert.equal(readAnswer({ noul: -3 }).p, 0);
});

/* ---------------------------------------------------------------------- */
/* Phân dải — và luật "máy không quyết"                                    */
/* ---------------------------------------------------------------------- */

test("D-20 · ba dải, biên đúng", () => {
  assert.equal(band(BANDS.high), "dat");
  assert.equal(band(BANDS.high - 0.001), "hoi");
  assert.equal(band(BANDS.low), "hoi");
  assert.equal(band(BANDS.low - 0.001), "khong_dat");
});

test("D-21 · 🔴 p không xác định ⇒ khong_ro, KHÔNG mặc định đạt", () => {
  assert.equal(band(undefined), "khong_ro");
  assert.equal(band(NaN), "khong_ro");
  assert.equal(gateHint(undefined).band, "khong_ro");
  assert.equal(gateHint(undefined).action, "xem_lai_ky");
});

test("D-22 · 🔴 không nhánh nào cho máy quyết", () => {
  for (const p of [0, 0.3, BANDS.low, 0.79, BANDS.high, 0.99, undefined]) {
    const h = gateHint(p);
    assert.equal(h.mayQuyet, false, `p=${p} cho máy quyết — vi phạm ADR-0029 §2.2`);
  }
});

test("D-23 · p thấp ⇒ chan_gate, không phải im lặng", () => {
  const h = gateHint(0.2);
  assert.equal(h.action, "chan_gate");
  assert.equal(h.mayQuyet, false);
});

test("D-24 · p rất cao vẫn là xem_lai, không phải 'dat'", () => {
  const h = gateHint(0.999);
  assert.equal(h.band, "dat");
  assert.equal(h.action, "xem_lai", "0.999 vẫn phải qua người");
});

/* ---------------------------------------------------------------------- */
/* Ranh giới mạng                                                         */
/* ---------------------------------------------------------------------- */

test("D-30 · thiếu apiKey ⇒ dừng, không gọi fetch", async () => {
  let called = 0;
  const r = await decide({ input: "x", questions: {}, apiKey: "", fetchImpl: async () => (called++, {}) });
  assert.equal(r.ok, false);
  assert.equal(called, 0);
});

test("D-31 · fetch trả 400 ⇒ ok:false + status, KHÔNG ném lỗi", async () => {
  const r = await decide({
    input: "x",
    questions: { a: { type: "noul", instructions: "?" } },
    apiKey: "k",
    fetchImpl: async () => ({ ok: false, status: 400, text: async () => "bad request" }),
  });
  assert.equal(r.ok, false);
  assert.equal(r.status, 400);
  assert.match(r.errors[0].msg, /bad request/);
});

test("D-32 · gọi đúng endpoint, đúng header, khoá KHÔNG nằm trong body", async () => {
  let seen = null;
  await decide({
    input: "x",
    questions: { a: { type: "noul", instructions: "?" } },
    apiKey: "SECRET_KEY_123",
    fetchImpl: async (url, init) => {
      seen = { url, init };
      return { ok: true, status: 200, json: async () => ({ answers: {} }) };
    },
  });
  assert.equal(seen.url, ENDPOINT);
  assert.match(seen.url, /\/v1beta\/decisions$/);
  assert.equal(seen.init.headers["x-goog-api-key"], "SECRET_KEY_123");
  assert.equal(
    seen.init.body.includes("SECRET_KEY_123"),
    false,
    "khoá API lọt vào body ⇒ có thể lọt vào prompt",
  );
});

test("D-33 · phản hồi thành công trả answers", async () => {
  const r = await decide({
    input: "x",
    questions: { a: { type: "noul", instructions: "?" } },
    apiKey: "k",
    fetchImpl: async () => ({ ok: true, status: 200, json: async () => ({ answers: { a: { noul: 0.9 } } }) }),
  });
  assert.equal(r.ok, true);
  assert.equal(r.answers.a.noul, 0.9);
});

test("D-34 · 🔴 fetchImpl:null TẮT mạng thật, không âm thầm gọi Google", async () => {
  const r = await decide({
    input: "x",
    questions: { a: { type: "noul", instructions: "?" } },
    apiKey: "k",
    fetchImpl: null,
  });
  assert.equal(r.ok, false);
  assert.equal(r.errors[0].field, "fetch");
});

test("D-34b · 🔴 lỗi MẠNG trả ok:false, KHÔNG ném stack trace", async () => {
  const r = await decide({
    input: "x",
    questions: { a: { type: "noul", instructions: "?" } },
    apiKey: "k",
    fetchImpl: async () => {
      throw new TypeError("fetch failed");
    },
  });
  assert.equal(r.ok, false);
  assert.equal(r.errors[0].field, "network");
  assert.match(r.errors[0].msg, /fetch failed/);
});

test("D-35 · fetchImpl:undefined dùng fetch của môi trường (không tắt nhầm)", async () => {
  const real = globalThis.fetch;
  let called = 0;
  globalThis.fetch = async () => (called++, { ok: true, status: 200, json: async () => ({ answers: {} }) });
  try {
    await decide({ input: "x", questions: { a: { type: "noul", instructions: "?" } }, apiKey: "k" });
  } finally {
    globalThis.fetch = real;
  }
  assert.equal(called, 1);
});
