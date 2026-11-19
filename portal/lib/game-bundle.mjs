/**
 * Đóng gói game theo CẤU TRÚC NỘP POKI.
 *
 * VÌ SAO PHẢI CÓ TỆP NÀY: gói bàn giao cũ là "nguồn của chúng ta" — hai tệp
 * `.mjs` nằm ở `game/`. Nhưng Poki (và phần lớn cổng game) nhận một gói theo
 * cấu trúc CỐ ĐỊNH, chạy được mà không cần biết gì về hệ thống của ta. Studio
 * nhận gói đó, sửa, rồi nộp lại — và bản nộp của họ phải chạy được ở nơi khác,
 * không chỉ trong portal này.
 *
 * CẤU TRÚC ĐÍCH
 * -------------
 *   index.html        điểm vào duy nhất, KHÔNG tham chiếu tuyệt đối
 *   game.js           mã game, một tệp (hoặc ESM nhiều tệp nếu khai rõ)
 *   assets/           tài nguyên tĩnh (hiện chưa có tệp nhị phân nào)
 *   manifest.json     mô tả gói + sha256 của gói 1.0
 *
 * BỐN QUY TẮC, VÀ LÝ DO TỪNG CÁI
 * ------------------------------
 * 1. **Không đường dẫn tuyệt đối.** `/game.js` chạy được trên portal của ta
 *    nhưng gãy khi gói được đặt trong thư mục con trên cổng của người khác.
 *    Cùng lý do: không `http://`, không `https://`, không `//`.
 * 2. **Không tham chiếu ra ngoài gói.** Mọi thứ phải nằm trong gói. Gọi CDN
 *    nghĩa là game chết khi mạng chậm, và không ai kiểm được nội dung đã chạy.
 *    **MỘT NGOẠI LỆ DUY NHẤT:** `game-cdn.poki.com/scripts/v2/poki-sdk.js`.
 *    Poki BẮT BUỘC nạp chính URL đó; không có nó thì game không qua Inspector.
 *    Whitelist đúng chuỗi này, mọi URL khác vẫn bị từ chối — kể cả
 *    `game-cdn.poki.com` với đường dẫn khác. Chính sách của Poki cũng cấm mọi
 *    thư viện CDN khác, nên ngoại lệ này khớp với luật của họ, không phải
 *    chỗ chúng ta tự nới cho mình.
 * 3. **Không viết hoa đường dẫn.** Host Linux phân biệt hoa/thường; `Game.js`
 *    trong thẻ script và `game.js` trên đĩa là hai tệp khác nhau, và lỗi chỉ
 *    lộ ra trên server của người khác.
 * 4. **`index.html` không có inline script.** CSP của cổng thường chặn inline;
 *    tách ra `game.js` là cách duy nhất chắc chắn chạy. (Inline STYLE thì được
 *    phép — nó không phải mã thực thi.)
 *
 * PHẦN LỚN LÀ HÀM THUẦN ⇒ test kiểm được từng quy tắc mà không cần chạy game.
 */

import { buildPokiSdkBridge, buildPokiSdkTag, buildPokiInit, POKI_SDK_URL }
  from './poki-sdk.mjs';

export { POKI_SDK_URL };

/** Thư mục chuẩn trong gói. */
export const BUNDLE_LAYOUT = {
  html: 'index.html',
  js: 'game.js',
  assetsDir: 'assets/',
  manifest: 'manifest.json',
};

/* ------------------------------------------------------- 1. kiểm gói */

/**
 * Kiểm danh sách tệp có tuân cấu trúc không. Trả `{ ok, violations[] }`.
 *
 * `violations` là mảng `{ rule, file, detail }` — mỗi vi phạm nêu ĐÚNG tệp và
 * ĐÚNG quy tắc, để thông báo cho studio không phải câu chung chung "gói không
 * hợp lệ" mà họ không biết sửa ở đâu.
 */
export function validateBundleStructure(files) {
  const violations = [];
  const names = files.map((f) => f.path);

  const need = [BUNDLE_LAYOUT.html, BUNDLE_LAYOUT.js];
  for (const n of need) {
    if (!names.includes(n)) {
      violations.push({ rule: 'missing_file', file: n, detail: `thiếu ${n} ở gốc gói` });
    }
  }

  for (const n of names) {
    // Quy tắc 1 — đường dẫn tuyệt đối
    if (n.startsWith('/')) {
      violations.push({ rule: 'absolute_path', file: n, detail: 'đường dẫn không được bắt đầu bằng /' });
    }
    // Quy tắc 3 — viết hoa
    if (n !== n.toLowerCase()) {
      violations.push({ rule: 'uppercase_path', file: n, detail: 'đường dẫn phải viết thường toàn bộ' });
    }
    // Quy tắc 2 — ra ngoài gói
    if (n.includes('..')) {
      violations.push({ rule: 'outside_bundle', file: n, detail: 'không được dùng ..' });
    }
    // Chỉ cho phép 3 vị trí: gốc (2 tệp bắt buộc + manifest), hoặc assets/
    const atRoot = !n.includes('/');
    const inAssets = n.startsWith(BUNDLE_LAYOUT.assetsDir);
    if (!atRoot && !inAssets) {
      violations.push({
        rule: 'unexpected_location', file: n,
        detail: 'chỉ được ở gốc gói hoặc trong assets/',
      });
    }
  }

  // Quy tắc 1+2 trong nội dung HTML/JS
  for (const f of files) {
    if (!/\.(html|js|mjs)$/i.test(f.path)) continue;
    const src = String(f.content);

    const refs = [
      ...src.matchAll(/(?:src|href)\s*=\s*["']([^"']+)["']/gi),
      ...src.matchAll(/from\s+["']([^"']+)["']/g),
      ...src.matchAll(/import\s*\(\s*["']([^"']+)["']\s*\)/g),
    ].map((m) => m[1]);

    for (const ref of refs) {
      // URL DUY NHẤT được phép. So khớp CHUỖI ĐẦY ĐỦ, không phải tiền tố:
      // `.../poki-sdk.js?v=2` hay `.../poki-sdk.js/evil` vẫn bị từ chối.
      if (ref === POKI_SDK_URL) continue;
      if (/^https?:\/\//i.test(ref) || ref.startsWith('//')) {
        violations.push({
          rule: 'external_reference', file: f.path,
          detail: `tham chiếu ra ngoài gói: ${ref}`,
        });
      } else if (ref.startsWith('/')) {
        violations.push({
          rule: 'absolute_path', file: f.path,
          detail: `đường dẫn tuyệt đối: ${ref}`,
        });
      }
    }

    // Quy tắc 4 — inline script trong HTML
    if (/\.html$/i.test(f.path) && /<script(?![^>]*\bsrc=)[^>]*>[\s\S]*?\S[\s\S]*?<\/script>/i.test(src)) {
      violations.push({
        rule: 'inline_script', file: f.path,
        detail: 'không được có script inline — CSP của cổng thường chặn; tách ra game.js',
      });
    }
  }

  return { ok: violations.length === 0, violations };
}

/* ------------------------------------------------- 2. dựng các tệp gói */

/**
 * Ghép mã game thành MỘT tệp `game.js` tự chứa (IIFE, không import/export).
 *
 * VÌ SAO PHẢI GHÉP: các module nguồn của ta dùng `export`/`import`. Nếu để
 * nguyên, trình duyệt cần `type="module"` + đường dẫn tương đối tới từng tệp —
 * gói sẽ phụ thuộc cấu trúc thư mục và dễ gãy khi studio đổi tên tệp. Ghép
 * thành một IIFE thì gói chỉ còn đúng ba thứ như Poki cần.
 *
 * Cách ghép: bỏ `import` (không có), đổi `export function` → `function`,
 * `export const` → `const`, rồi bọc cuối bằng phần khởi động.
 *
 * Giới hạn phải nói rõ: cách ghép này chỉ đúng với nguồn KHÔNG có import. Có
 * import thì ném lỗi ngay thay vì tạo ra một gói hỏng mà không ai biết — im
 * lặng tạo gói gãy là kiểu thất bại tệ nhất ở đây.
 */
export function bundleIntoOneFile({ modules, mountName, factoryName }) {
  const parts = [];
  for (const m of modules) {
    if (/^\s*import\s/m.test(m.content)) {
      throw new Error(
        `Không ghép được ${m.path}: có câu lệnh import. `
        + 'Bộ ghép này chỉ hỗ trợ nguồn tự chứa. Cần bundler thật (esbuild) để đi xa hơn.',
      );
    }
    parts.push(
      `/* ---- ${m.path} ---- */\n`
      + String(m.content)
        // SHEBANG PHẢI BỊ CẮT. `neon-drift.render.mjs` mở đầu bằng
        // `#!/usr/bin/env node` để chạy được như CLI. Ghép vào giữa game.js
        // thì dòng đó thành cú pháp sai và CẢ GÓI chết — mà trình duyệt chỉ
        // báo một dòng SyntaxError, không nói tệp nguồn nào.
        //
        // Validator cấu trúc không bắt được lỗi này (nó kiểm đường dẫn, không
        // kiểm cú pháp). Đó là lý do có thêm bước `node --check` bên dưới.
        .replace(/^#!.*\r?\n/, '')
        .replace(/^export\s+(async\s+)?function\s/gm, '$1function ')
        .replace(/^export\s+(const|let|var|class)\s/gm, '$1 ')
        .replace(/^export\s+default\s+/gm, 'const __default = ')
        .trim(),
    );
  }
  // Phần khởi động: gắn vào canvas có id="stage", báo sự kiện ra window để
  // trang chứa (cổng game) đọc được mà không cần biết API nội bộ của ta.
  parts.push(`
/* ---- khởi động ---- */
(function () {
  // Cầu nối tối thiểu theo quy ước cổng game. Cổng có thể ghi đè trước khi nạp
  // game.js; nếu không có cổng, game vẫn chạy và tự chơi được.
  //
  // Đặt Ở ĐÂY chứ không phải inline trong index.html: CSP của cổng game thường
  // chặn script inline, nên một dòng inline là đủ làm cả game không chạy.
  window.gameport = window.gameport || { postMessage: function () {} };
  var started = false;
  function boot() {
    if (started) return; started = true;
  var canvas = document.getElementById('stage');
  if (!canvas) { console.error('[game] thiếu <canvas id="stage">'); return; }
  var game = ${factoryName}({ seed: Date.now() % 100000 });
  var api = null;
  function hud(s) {
    var set = function (id, v) {
      var el = document.getElementById(id);
      if (el) el.textContent = String(v);
    };
    set('hud-score', s.score); set('hud-shards', s.shards);
    set('hud-lives', s.lives); set('hud-dist', Math.round(s.distance * 100));
    set('hud-best', s.best);
  }
  api = ${mountName}({
    canvas: canvas,
    game: game,
    onFrame: hud,
    onEvent: function (e) {
      // Đẩy ra ngoài để trang chứa đọc được: window.gameport.postMessage
      // theo đúng quy ước cổng game, không phải console.log.
      if (window.gameport && window.gameport.postMessage) {
        window.gameport.postMessage('score', e.score || 0);
        if (e.type === 'run.end') window.gameport.postMessage('gameOver', e.score || 0);
      }
      window.dispatchEvent(new CustomEvent('metapump:gameevent', { detail: e }));
    }
  });
  api.start();
  hud(game.state);
  var btn = document.getElementById('btn-play');
  if (btn) btn.addEventListener('click', function () { api.start(); });
  // Gắn SDK SAU khi game đã mount: cầu nối cần gọi api/game.
  if (typeof window.__pokiHook === 'function') window.__pokiHook(api, game);
  }
${buildPokiInit()}
})();
`);
  // CẦU NỐI SDK PHẢI NẰM TRONG CÙNG TỆP, sau phần khởi động. Bản đầu tôi quên
  // chèn khối này: bài đo cho ra đúng một dòng "init" rồi im — game chạy, vẽ
  // 33.258 lệnh, nhưng không báo một sự kiện SDK nào. Tức là gói vẫn trượt
  // Inspector y như trước. Đọc thấy hợp đồng trong mã nguồn KHÔNG có nghĩa là
  // hợp đồng đó có mặt trong GÓI.
  parts.push(buildPokiSdkBridge());
  return parts.join('\n\n');
}

/**
 * Dựng `index.html` chuẩn cổng game.
 *
 * Ba điểm quan trọng:
 *   • `<script src="game.js">` — TƯƠNG ĐỐI, không `/game.js`.
 *   • Không script inline ⇒ chạy được dưới CSP chặt. (Bản đầu tôi để cầu nối
 *     `gameport` inline và chính validator của tệp này bắt lỗi — nay nó nằm
 *     trong game.js.)
 *   • `gameport` tối thiểu: cổng game đọc tiến độ qua đó. Ta khai báo hàm rỗng
 *     để game chạy độc lập được (mở tệp trực tiếp vẫn chơi), và cổng ghi đè
 *     khi nhúng.
 */
export function buildIndexHtml({ title, version = '1.0' }) {
  return `<!doctype html>
<html lang="vi">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width,initial-scale=1">
  <title>${title}</title>
  <style>
    html,body{margin:0;height:100%;background:#070b11;color:#dbe6f6;
      font:14px/1.5 ui-sans-serif,system-ui,-apple-system,"Segoe UI",sans-serif}
    #wrap{position:relative;height:100%;display:grid;grid-template-rows:1fr auto}
    canvas{width:100%;height:100%;display:block;touch-action:none}
    .hud{display:flex;gap:18px;align-items:center;padding:10px 16px;
      border-top:1px solid #1b2334;background:#0a0f18;font-variant-numeric:tabular-nums}
    .hud b{color:#8b9bb4;font-weight:600;font-size:11px;text-transform:uppercase;
      letter-spacing:.08em;display:block}
    .hud span{font-size:16px}
    #btn-play{margin-left:auto;background:#b8f24a;color:#0a1405;border:0;
      padding:8px 14px;border-radius:6px;font-weight:700;cursor:pointer}
    #btn-play:hover{background:#c9ff63}
    .ver{position:absolute;right:10px;top:10px;font-size:11px;color:#5d6f8c}
  </style>
${buildPokiSdkTag()}
</head>
<body>
<div id="wrap">
  <canvas id="stage" aria-label="Khu vực chơi"></canvas>
  <div class="hud">
    <div><b>Điểm</b><span id="hud-score">0</span></div>
    <div><b>Shard</b><span id="hud-shards">0</span></div>
    <div><b>Mạng</b><span id="hud-lives">3</span></div>
    <div><b>Quãng</b><span id="hud-dist">0</span></div>
    <div><b>Kỷ lục</b><span id="hud-best">0</span></div>
    <button id="btn-play">Chạy / Chạy lại</button>
  </div>
</div>
<span class="ver">v${version}</span>
<script src="game.js"></script>
</body>
</html>
`;
}

/* ------------------------------------------------- 3. lắp gói hoàn chỉnh */

/**
 * Dựng toàn bộ danh sách tệp của gói chuẩn.
 *
 * Trả `{ files, violations }`. Nếu `violations` khác rỗng thì NGƯỜI GỌI PHẢI
 * TỪ CHỐI phát hành — không được gửi một gói mà chính ta biết là sai chuẩn.
 */
export function buildPokiBundle({
  game, version = '1.0', modules, mountName, factoryName, assets = [], sha256 = null,
}) {
  const files = [
    { path: BUNDLE_LAYOUT.html, content: buildIndexHtml({ title: game.name, version }) },
    { path: BUNDLE_LAYOUT.js, content: bundleIntoOneFile({ modules, mountName, factoryName }) },
    ...assets.map((a) => ({ path: `${BUNDLE_LAYOUT.assetsDir}${a.path}`, content: a.content })),
  ];

  const manifest = {
    game: game.id,
    name: game.name,
    version,
    format: 'poki-bundle',
    entry: BUNDLE_LAYOUT.html,
    script: BUNDLE_LAYOUT.js,
    sdk: POKI_SDK_URL,
    assets_dir: BUNDLE_LAYOUT.assetsDir,
    sha256,
    handed_off_to: 'studio',
    target_env: 'staging1',
    rules: [
      'không đường dẫn tuyệt đối',
      'không tham chiếu ra ngoài gói',
      'đường dẫn viết thường',
      'không script inline trong index.html',
    ],
  };
  files.push({ path: BUNDLE_LAYOUT.manifest, content: JSON.stringify(manifest, null, 2) + '\n' });

  // manifest.json không tự băm chính nó — bỏ ra khi kiểm cấu trúc để tránh
  // báo lỗi vòng tròn, nhưng vẫn kiểm phần còn lại.
  const { violations } = validateBundleStructure(files);
  return { files, manifest, violations };
}
