#!/usr/bin/env node
/**
 * gate_decide.mjs — hỏi **cùng bốn câu hỏi gate** qua Gemini hoặc OpenRouter.
 *
 * Đây là bản mở rộng của `decide_gate.mjs`: giữ **nguyên** ba luật của ADR-0029,
 * thêm khả năng chọn nhà cung cấp (ADR-0035).
 *
 * ## Ba luật, không thương lượng
 *
 * 1. **Không chạy trong CI.** Thấy biến `CI` thì thoát `2` — kể cả `--dry-run`
 *    KHÔNG, vì `--dry-run` không gọi mạng nên vẫn phải chạy được. Thứ tự này
 *    từng bị tôi viết ngược ở `decide_gate.mjs` và làm đỏ chính cổng CI
 *    (ADR-0029 §6.6). Ở đây có test khoá thứ tự.
 * 2. **Không tự quyết.** In ra dải và gợi ý; `mayQuyet` luôn `false`. Không có
 *    cờ nào làm nó tick hộ.
 * 3. **Không đọc khoá từ chỗ khác ngoài môi trường**, và không bao giờ in khoá.
 *
 * ## Dùng
 *
 *   node scripts/gate_decide.mjs --dry-run docs/gates/P05-signoff.md
 *   node scripts/gate_decide.mjs docs/gates/P05-signoff.md              # tự dò
 *   node scripts/gate_decide.mjs --provider openrouter --json <tệp>
 *   node scripts/gate_decide.mjs --model google/gemini-decision-1 <tệp>
 *
 * Mã thoát: `0` chạy xong · `1` tệp/lý lẽ sai · `2` bị chặn (CI, hoặc cấu hình).
 *
 * @see docs/08-adr/ADR-0035-openrouter-cho-decisions-api.md
 */
import fs from 'node:fs';
import path from 'node:path';

import { GATE_QUESTIONS, readAnswer, gateHint } from './lib/decisions.mjs';
import {
  resolveProvider, keyFor, headersFor, endpointFor,
  OR_DEFAULT_MODEL, OR_MODELS, ProviderError,
  buildOrRequest, readOrAnswer, hintFor, describeOpenRouter,
} from './lib/decisions-openrouter.mjs';

const EXIT_OK = 0;
const EXIT_BAD = 1;
const EXIT_BLOCKED = 2;

function parseArgs(argv) {
  const out = {
    file: null, dryRun: false, json: false, provider: null, model: null, help: false,
  };
  for (let i = 2; i < argv.length; i += 1) {
    const a = argv[i];
    if (a === '--dry-run') out.dryRun = true;
    else if (a === '--json') out.json = true;
    else if (a === '--help' || a === '-h') out.help = true;
    else if (a === '--provider') { out.provider = argv[i + 1]; i += 1; }
    else if (a === '--model') { out.model = argv[i + 1]; i += 1; }
    else if (a.startsWith('--')) throw new Error(`cờ lạ: ${a}`);
    else if (!out.file) out.file = a;
    else throw new Error(`thừa tham số: ${a}`);
  }
  return out;
}

const USAGE = `gate_decide.mjs — đọc một tệp signoff, in dải tin cậy. KHÔNG ký hộ.

  node scripts/gate_decide.mjs --dry-run <P0x-signoff.md>     # không gọi mạng
  node scripts/gate_decide.mjs <P0x-signoff.md>               # gọi thật
  node scripts/gate_decide.mjs --provider openrouter <tệp>    # chỉ định đường
  node scripts/gate_decide.mjs --model google/gemini-decision-1 <tệp>

  --provider   openrouter | gemini   (bỏ trống thì tự dò TỪ MÔI TRƯỜNG,
                                      và BÁO LỖI nếu có cả hai key)
  --model      mặc định ${OR_DEFAULT_MODEL}

Model đã kiểm nhận noul/choice/score: ${OR_MODELS.map((m) => m.id).join(', ')}

Nếu 'tệp' bỏ trống trong chế độ --dry-run thì in ra mô tả cấu hình và thoát.
`;

/** Chỉ nhận tệp signoff. Một tệp bất kỳ thì "chấm gate" là vô nghĩa. */
function assertSignoff(file) {
  const base = path.basename(file);
  if (!/^P\d{2}-signoff\.md$/.test(base)) {
    throw Object.assign(
      new Error(`không phải tệp signoff gate: ${base} (cần dạng P01-signoff.md)`),
      { exit: EXIT_BAD },
    );
  }
  if (!fs.existsSync(file)) {
    throw Object.assign(new Error(`không thấy tệp: ${file}`), { exit: EXIT_BAD });
  }
}

async function main() {
  let args;
  try {
    args = parseArgs(process.argv);
  } catch (e) {
    console.error(`❌ ${e.message}`);
    console.error(USAGE);
    return EXIT_BAD;
  }

  if (args.help) { console.log(USAGE); return EXIT_OK; }

  // `--dry-run` được xử lý TRƯỚC khối chặn CI. Thứ tự này là bài học từ
  // ADR-0029 §6.6: viết ngược lại thì chính bước CI `--dry-run` chết với exit 2.
  if (args.dryRun) {
    const desc = describeOpenRouter();
    if (!args.file) {
      console.log(JSON.stringify({
        ...desc,
        note: 'chế độ --dry-run: không gọi mạng, không đọc khoá',
        questions: Object.keys(GATE_QUESTIONS),
      }, null, 2));
      return EXIT_OK;
    }
    try { assertSignoff(args.file); } catch (e) { console.error(`❌ ${e.message}`); return e.exit ?? EXIT_BAD; }

    const artifact = fs.readFileSync(args.file, 'utf8');
    // Cùng dựng body như lúc gọi thật, để --dry-run bắt được lỗi hình dạng.
    // Nếu nó chỉ in "ổn" mà không dựng body thì nó không kiểm gì cả.
    const { body, errors } = buildOrRequest({
      artifact, questions: GATE_QUESTIONS, model: args.model || OR_DEFAULT_MODEL,
    });
    if (!body) {
      console.error('❌ body không dựng được:');
      for (const e of errors) console.error(`   • ${e.field}: ${e.msg}`);
      return EXIT_BAD;
    }
    console.log(JSON.stringify({
      dryRun: true,
      file: args.file,
      artifactBytes: Buffer.byteLength(artifact),
      questions: Object.keys(body.questions),
      model: body.model,
      warnings: errors.filter((e) => e.severity === 'warn'),
      note: 'KHÔNG gọi mạng. Đặt OPENROUTER_API_KEY rồi bỏ --dry-run để đo thật.',
    }, null, 2));
    return EXIT_OK;
  }

  // Từ đây trở xuống là đường GỌI MẠNG. Chặn trong CI.
  if (process.env.CI) {
    console.error('❌ Từ chối chạy trong CI: cổng chặn merge phải offline và tất định (ADR-0029 §4).');
    return EXIT_BLOCKED;
  }

  if (!args.file) { console.error(USAGE); return EXIT_BAD; }
  try { assertSignoff(args.file); } catch (e) { console.error(`❌ ${e.message}`); return e.exit ?? EXIT_BAD; }

  let provider;
  try {
    provider = resolveProvider(args.provider ?? undefined, process.env);
  } catch (e) {
    if (e instanceof ProviderError) {
      console.error(`❌ ${e.code}: ${e.message}`);
      return EXIT_BLOCKED;
    }
    throw e;
  }
  const apiKey = keyFor(provider, process.env);
  const model = args.model || (provider === 'openrouter' ? OR_DEFAULT_MODEL : null);

  const artifact = fs.readFileSync(args.file, 'utf8');

  const started = Date.now();
  const result = provider === 'openrouter'
    ? await callOpenRouter({ artifact, model, apiKey })
    : await callGemini({ artifact, apiKey });

  if (!result.ok) {
    // Không có số ⇒ `khong_ro` ⇒ phải có người đọc. KHÔNG được coi là đạt.
    console.error(`❌ không đo được (${provider}). Đây là lỗi KỸ THUẬT, không phải nội dung đạt.`);
    for (const e of result.errors || []) console.error(`   • ${e.field}: ${e.msg}`);
    return EXIT_BAD;
  }

  const rows = [];
  for (const [key, answer] of Object.entries(result.answers)) {
    const reading = provider === 'openrouter' ? readOrAnswer(answer) : readAnswer(answer);
    const hint = provider === 'openrouter'
      ? hintFor('openrouter', reading)
      : { ...gateHint(reading ? reading.p : undefined), provider: 'gemini' };
    rows.push({ question: key, reading, hint });
  }

  const out = {
    provider,
    model: result.model || model,
    upstream: result.provider || null,
    file: args.file,
    ms: Date.now() - started,
    usage: result.usage || null,
    answers: rows,
    mayQuyet: false,
    note: 'Đây là GỢI Ý ĐỌC, không phải chữ ký. ADR-0029 §2.2 — không script nào được tick hộ gate.',
  };

  if (args.json) {
    console.log(JSON.stringify(out, null, 2));
  } else {
    console.log(`\n${args.file} — ${provider}${out.model ? ` · ${out.model}` : ''}`
      + `${out.upstream ? ` (served by ${out.upstream})` : ''}  [${out.ms} ms]\n`);
    for (const r of rows) {
      const d = r.reading;
      let val = '—';
      if (d?.type === 'noul') val = `p=${fmt(d.p)}`;
      else if (d?.type === 'choice') val = `${d.pick} (p=${fmt(d.p)})`;
      else if (d?.type === 'score') val = `${fmt(d.score)} ${JSON.stringify(d.probabilities)}`;
      console.log(`  ${r.question.padEnd(16)} ${String(r.hint.band).padEnd(10)} ${r.hint.action.padEnd(12)} ${val}`);
    }
    if (out.usage) {
      console.log(`\n  chi phí: ${out.usage.cost ?? '—'} USD · vào ${out.usage.input_tokens ?? '—'} token · ra ${out.usage.output_tokens ?? '—'} token`);
    }
    console.log('\n  ⚠️  Máy KHÔNG ký hộ. Người vẫn phải đọc tài liệu và ký.\n');
  }
  return EXIT_OK;
}

const fmt = (x) => (typeof x === 'number' ? (Math.round(x * 1000) / 1000).toFixed(3) : '—');

async function callOpenRouter({ artifact, model, apiKey }) {
  const { decideViaOpenRouter } = await import('./lib/decisions-openrouter.mjs');
  return decideViaOpenRouter({ artifact, questions: GATE_QUESTIONS, model, apiKey });
}

async function callGemini({ artifact, apiKey }) {
  const { decide } = await import('./lib/decisions.mjs');
  return decide({ input: artifact, questions: GATE_QUESTIONS, apiKey });
}

// Cho phép import để test mà không chạy CLI.
export { main, parseArgs, assertSignoff };

const isMain = process.argv[1] && path.resolve(process.argv[1]) === path.resolve(new URL(import.meta.url).pathname);
if (isMain) {
  main().then((code) => process.exit(code)).catch((e) => {
    console.error('❌ lỗi không lường trước:', e && e.message ? e.message : e);
    process.exit(EXIT_BAD);
  });
}
