/**
 * Test cho bộ trích xuất bảng việc.
 *
 * Vì sao cần test riêng, ngoài `check_work_items_sync.py`: cổng đó chỉ so **bản
 * sinh có khớp tệp đã commit** — nó không biết vì sao bản sinh đúng. Bộ sinh đã
 * từng đọc 25/43 ADR và báo 0/48 câu hỏi mà **mọi cổng vẫn xanh**, vì bản sinh
 * khớp chính nó. Test này kiểm từng hàm bóc tách trên chuỗi dựng sẵn.
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

import {
  collect, statusOf, titleOf, questionsOf, outOfScopeOf, isAccepted,
} from '../../scripts/extract_work_items.mjs';

const ROOT = path.resolve(import.meta.dirname, '../..');

test('statusOf đọc được CẢ BA kiểu viết trạng thái trong repo', () => {
  // (a) kiểu ADR từ 0027
  assert.equal(statusOf('**Trạng thái:** Accepted\n'), 'Accepted');
  // (b) kiểu danh sách — ADR-0034
  assert.equal(statusOf('- **Trạng thái:** Proposed\n'), 'Proposed');
  // (c) kiểu BẢNG — ADR-0001…0026. Bản đầu bỏ sót kiểu này ⇒ mất 17 ADR.
  assert.equal(statusOf('| **Trạng thái** | Accepted |\n'), 'Accepted');
  // Không có trạng thái ⇒ chuỗi rỗng, KHÔNG đoán.
  assert.equal(statusOf('# ADR không có dòng trạng thái\n'), '');
});

test('isAccepted: "Accepted cho §3" vẫn còn mở nếu có Proposed', () => {
  assert.equal(isAccepted('Accepted'), true);
  assert.equal(isAccepted('Proposed — chờ PO ký'), false);
  // ADR-0041: "Proposed — một phần đã cài" ⇒ CÒN MỞ, dù có chữ "đã cài".
  assert.equal(isAccepted('Proposed — một phần **đã cài** (§6)'), false);
  // ADR-0038: "Accepted cho §3" ⇒ đóng (không có Proposed).
  assert.equal(isAccepted('**Accepted** cho §3 (PO quyết 2026-11-23)'), true);
  // Cả hai ⇒ coi là CHƯA đóng: an toàn hơn là đánh dấu xong nhầm.
  assert.equal(isAccepted('Accepted một phần, Proposed phần còn lại'), false);
});

test('titleOf đọc được ba kiểu phân cách, và lấy mã từ TÊN TỆP khi tiêu đề thiếu', () => {
  assert.deepEqual(
    titleOf('# ADR-0001 — Tên có gạch dài\n', 'ADR-0001-x.md'),
    { id: 'ADR-0001', title: 'Tên có gạch dài' },
  );
  assert.deepEqual(
    titleOf('# ADR-0027 · Tên có dấu chấm giữa\n', 'ADR-0027-x.md'),
    { id: 'ADR-0027', title: 'Tên có dấu chấm giữa' },
  );
  // Tiêu đề không có mã ⇒ dùng tên tệp. Bản đầu trả null ⇒ mất 18 ADR.
  assert.deepEqual(
    titleOf('# Bảng quyết định không ghi số\n', 'ADR-0012-modular-monolith.md'),
    { id: 'ADR-0012', title: 'Bảng quyết định không ghi số' },
  );
});

test('questionsOf khớp cả bốn biến thể mã câu hỏi', () => {
  const mk = (id) => `| **${id}** | Câu hỏi gì đó đủ dài |\n`;
  // ADR-0043 dùng dạng bỏ số 0; ADR-0031 cũng vậy. Thử cả dạng có/không gạch.
  for (const id of ['Q-ADR43-a', 'Q-ADR-43-a', 'Q-ADR0043-a', 'Q-ADR-0043-a']) {
    const got = questionsOf(mk(id), 'ADR-0043');
    assert.equal(got.length, 1, `không khớp biến thể ${id}`);
    assert.equal(got[0].id, id);
  }
  // Mã của ADR khác KHÔNG được lọt vào.
  assert.equal(questionsOf(mk('Q-ADR44-a'), 'ADR-0043').length, 0);
});

test('outOfScopeOf đọc bảng ngoài phạm vi, và BỎ QUA bảng số liệu', () => {
  const md = `## 4. Điều ADR này **KHÔNG** bao gồm

| Không bao gồm | Vì sao | Ai quyết |
|---|---|---|
| Bật thanh toán thật | REQ-M5-009 cấm fiat | PO |
| Webhook | chưa có endpoint | — |

## 5. Bảng đo

| Số viên | Thời gian |
|---|---|
| 4 | 15,9 ms |
| 32 | 19,0 ms |
`;
  const rows = outOfScopeOf(md);
  assert.equal(rows.length, 2, 'phải chỉ có 2 dòng ngoài phạm vi');
  assert.equal(rows[0].what, 'Bật thanh toán thật');
  assert.equal(rows[0].owner, 'PO');
  // Bảng benchmark ở §5 KHÔNG phải "việc không làm" — đọc sai sẽ biến số đo
  // thành quyết định, đúng lỗi đã mắc.
  assert.ok(!rows.some((r) => /15,9|19,0/.test(r.what + r.why)));
});

test('collect(): đọc ĐỦ tệp ADR, không bỏ sót im lặng', () => {
  const { items, stats } = collect();
  const adrFiles = fs.readdirSync(path.join(ROOT, 'docs', '08-adr'))
    .filter((f) => /^ADR-\d{4}.*\.md$/.test(f));
  assert.equal(stats.adrTotal, adrFiles.length, 'adrTotal phải bằng số tệp ADR');
  assert.ok(stats.adrOpen > 0, 'phải có ADR còn mở');
  assert.ok(stats.adrQuestions > 0,
    'phải đếm được câu hỏi — bản từng báo 0 trong khi tài liệu có 48');
  assert.ok(stats.unmeasured > 0, 'phải thấy dòng "chưa đo"');

  // Mọi item phải có href trỏ tới tệp thật, không phải link chết.
  for (const it of items) {
    const m = it.href.match(/docs\/08-adr\/(.+)$/);
    assert.ok(m && fs.existsSync(path.join(ROOT, 'docs', '08-adr', m[1])),
      `href hỏng cho ${it.id}`);
  }
});

test('không giá trị rác: không "undefined", không chuỗi rỗng ở tiêu đề', () => {
  const { items } = collect();
  for (const it of items) {
    assert.ok(!JSON.stringify(it).includes('undefined'), `${it.id} chứa "undefined"`);
    assert.ok(it.title.length > 0, `${it.id} thiếu tiêu đề`);
  }
});

test('shortAnswerOf đọc được cả ba kiểu §0, và không bỏ blockquote', async () => {
  const { shortAnswerOf } = await import('../../scripts/extract_work_items.mjs');

  // (a) đoạn văn
  const para = shortAnswerOf('## 0. Trả lời ngắn\n\nĐây là một đoạn văn đủ dài để được nhận làm tóm tắt.\n\n## 1. X\n');
  assert.match(para, /đoạn văn đủ dài/);

  // (b) blockquote — 11 ADR dùng kiểu này. Bản đầu lọc bỏ mọi dòng `>`
  //     ⇒ tóm tắt RỖNG, và thẻ "chờ ký" trên bảng việc không có nội dung.
  const quote = shortAnswerOf('## 0. Trả lời ngắn\n\n> Đây là quyết định viết trong blockquote đủ dài.\n\n## 1. X\n');
  assert.match(quote, /quyết định viết trong blockquote/);

  // (c) bảng không có ô tiêu đề, có `---` chen giữa
  // Nhãn cột KHÔNG được in ra như tiền tố: ghép cả 2 dòng mới thành một câu có
  // nghĩa ("… — …"). Bản trước in "Vấn đề: …", đọc như một mục đánh số.
  const table = shortAnswerOf('## 0. Trả lời ngắn\n\n| | |\n|---|---|\n| Vấn đề | Mô tả vấn đề đủ dài để nhận |\n| Cách làm | Làm thế này |\n\n---\n\n## 1. X\n');
  assert.match(table, /Mô tả vấn đề đủ dài/);
  assert.match(table, /Làm thế này/, 'phải ghép cả dòng thứ hai (vế kết luận)');
  // Nhãn số thứ tự KHÔNG được in ra như một nhãn nghĩa.
  const numbered = shortAnswerOf('## 0. Trả lời ngắn\n\n| # | Nội dung | Vì sao |\n|---|---|---|\n| 1 | Một nội dung đủ dài để nhận | vì lý do |\n\n## 1. X\n');
  assert.ok(!/^1:/.test(numbered), `nhãn số bị in ra: ${numbered}`);
});

test('mọi ADR CÓ §0 đều ra tóm tắt khác rỗng', () => {
  const { items } = collect();
  const adrDir = path.join(ROOT, 'docs', '08-adr');
  const missing = [];
  for (const it of items) {
    const file = it.href.match(/docs\/08-adr\/(.+)$/)[1];
    const md = fs.readFileSync(path.join(adrDir, file), 'utf8');
    const hasSec0 = /^##\s*0\./m.test(md);
    if (hasSec0 && !it.shortAnswer) missing.push(it.id);
  }
  // ADR-0001…0025 không có §0 (viết trước mẫu) nên rỗng là ĐÚNG. Nhưng ADR có
  // §0 mà ra rỗng là lỗi bóc tách — đã xảy ra với 36/44 ADR một lần.
  assert.deepEqual(missing, [], `ADR có §0 nhưng tóm tắt rỗng: ${missing.join(', ')}`);
});

test('shortAnswerOf KHÔNG trả về dòng tiêu đề cột, và không cắt cụt câu trả lời', async () => {
  const { shortAnswerOf } = await import('../../scripts/extract_work_items.mjs');

  // Bảng có dòng tiêu đề `| # | Yêu cầu | Kết quả |` — bản vá trước in nguyên
  // dòng đó ra, và tóm tắt của ADR-0042 thành "Yêu cầu · Kết quả". Vô nghĩa,
  // nhưng trông như một câu tóm tắt nên không ai nghi.
  const withHeader = shortAnswerOf(
    '## 0. Trả lời ngắn\n\n| # | Yêu cầu | Kết quả |\n|---|---|---|\n'
    + '| 1 | Áp source code repo kia | Không áp được vì không có giấy phép |\n'
    + '\n## 1. X\n',
  );
  assert.ok(!/^Yêu cầu · Kết quả/.test(withHeader), `trả về dòng tiêu đề: ${withHeader}`);
  assert.match(withHeader, /Không áp được/);

  // Tóm tắt phải chứa CẢ câu trả lời, không chỉ vế "Yêu cầu". Bản trước cắt ở
  // ranh giới ô ⇒ "Áp Xsolla SDK…" mà không có kết luận.
  const qa = shortAnswerOf(
    '## 0. Trả lời ngắn\n\n| | |\n|---|---|\n'
    + '| Yêu cầu | Áp SDK vào dự án theo mẫu kia |\n'
    + '| Kết quả | Không có SDK cho web, chỉ có native |\n'
    + '\n## 1. X\n',
  );
  assert.match(qa, /Không có SDK cho web/, `mất vế kết luận: ${qa}`);
});

test('tóm tắt không phải chuỗi rác: không rỗng-dấu-hai-chấm, không cụt giữa từ', () => {
  const { items } = collect();
  for (const it of items) {
    if (!it.shortAnswer) continue;
    assert.ok(!/^\W*:?\W*$/.test(it.shortAnswer), `${it.id} tóm tắt là rác: ${it.shortAnswer}`);
    assert.ok(it.shortAnswer.length > 15, `${it.id} tóm tắt quá ngắn: ${it.shortAnswer}`);
    // Cắt cứng bằng `slice` phải kèm dấu …, không để câu đứt giữa từ.
    // Bộ sinh chỉ cắt khi vượt 320 ký tự (cắt ở ranh giới từ, kèm `…`). Dưới
    // ngưỡng đó thì KHÔNG được cắt — đây chính là lỗi trước: cắt ngầm ở 237.
    assert.ok(it.shortAnswer.length <= 330,
      `${it.id} tóm tắt dài ${it.shortAnswer.length} ký tự — vượt ngưỡng cắt`);
  }
});
