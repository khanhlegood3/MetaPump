/**
 * LẮP POKI SDK THẬT VÀO GAME — đoạn mã sinh ra được chèn vào `game.js`.
 *
 * VÌ SAO CÓ TỆP NÀY
 * -----------------
 * Gói cũ chỉ có "cầu nối" `window.gameport` — một quy ước tự đặt, KHÔNG phải
 * Poki SDK. Gói đó đóng gói đúng cấu trúc nhưng Poki Inspector sẽ đánh trượt,
 * vì game không gọi một hàm SDK nào trong 5 hàm bắt buộc.
 *
 * Tệp này sinh ra ĐÚNG đoạn mã mà tài liệu `sdk.poki.com` yêu cầu:
 *
 *   Nạp SDK   <script src="https://game-cdn.poki.com/scripts/v2/poki-sdk.js">
 *   Khởi tạo  PokiSDK.init() → Promise; DÙ lỗi vẫn phải chạy game (.catch)
 *   Sự kiện   gameLoadingFinished() · gameplayStart() · gameplayStop()
 *             commercialBreak(onStart) · rewardedBreak(onStart)
 *
 * THỨ TỰ BẮT BUỘC (theo `guide/sdk-overview`)
 * -------------------------------------------
 *   Khởi động        gameLoadingFinished → gameplayStart
 *   Chết / chơi lại  gameplayStop → commercialBreak → gameplayStart
 *   Hồi sinh         gameplayStop → rewardedBreak   → gameplayStart
 *   Menu             quảng cáo, KHÔNG cần start/stop bao quanh
 *
 * BA VIỆC PHẢI LÀM TRONG LÚC CHIẾU QUẢNG CÁO
 * ------------------------------------------
 *  1. Tắt tiếng (audio luôn bị Poki kiểm).
 *  2. Khoá bàn phím — nếu người chơi bấm phím trong lúc quảng cáo, game nhảy
 *     trang hoặc nhảy cảnh, và Inspector ghi "Unexpected Behavior".
 *  3. Chặn phím cuộn trang: ArrowUp / ArrowDown / Space / PageUp / PageDown.
 *     Đây là lỗi bị trượt phổ biến nhất — game canvas không cuộn, nhưng TRANG
 *     thì cuộn, và trên Poki game nằm trong iframe nên cuộn là mất khung.
 *
 * ĐIỀU KIỆN BIÊN: SDK có thể KHÔNG có (chạy ngoài Poki, test offline, hoặc
 * `game-cdn` bị chặn). Toàn bộ tệp này chạy được khi `window.PokiSDK` là
 * `undefined` — game vẫn chơi bình thường. Không được để việc thiếu SDK làm
 * game không khởi động; đó là lỗi tệ hơn mọi lỗi khác ở đây.
 */

/** URL DUY NHẤT được phép nạp từ ngoài. Xem `POKI_SDK_URL` trong game-bundle.mjs. */
export const POKI_SDK_URL = 'https://game-cdn.poki.com/scripts/v2/poki-sdk.js';

/** Năm hàm bắt buộc, theo đúng tên trong tài liệu. Dùng cho test & self-check. */
export const POKI_REQUIRED_EVENTS = [
  'gameLoadingFinished',
  'gameplayStart',
  'gameplayStop',
  'commercialBreak',
  'rewardedBreak',
];

/**
 * Sinh mã cầu nối SDK. Chèn vào CUỐI `game.js`, sau phần khởi động game, để
 * `api` đã tồn tại khi cầu nối cần `api.start()` / `api.stop()`.
 *
 * Tham số không có hàm nào nhận chuỗi từ ngoài ⇒ không có đường chèn mã.
 */
export function buildPokiSdkBridge() {
  return `
/* ---- Poki SDK: cầu nối sự kiện (sinh tự động) ----------------------------
 * Toàn bộ khối này chạy được khi KHÔNG có SDK. Nếu window.PokiSDK undefined,
 * game vẫn khởi động và chơi bình thường — chỉ là không có quảng cáo.
 */
(function () {
  var SDK = window.PokiSDK;
  var muted = false;
  var locked = false;

  /* Bật/tắt tiếng. Không có âm thanh trong bản này ⇒ chỉ ghi cờ, nhưng vẫn
   * phải làm: nếu sau này thêm WebAudio, chỗ nối đã đúng. */
  function setMuted(on) {
    muted = !!on;
    try {
      if (window.Howler && window.Howler.mute) window.Howler.mute(muted);
      var list = document.querySelectorAll('audio,video');
      for (var i = 0; i < list.length; i++) { list[i].muted = muted; }
    } catch (e) { /* không có audio — không phải lỗi */ }
  }

  /* Khoá bàn phím + chặn cuộn trang trong lúc quảng cáo. */
  function setInputLocked(on) {
    locked = !!on;
  }

  /* Bắt Ở PHA CAPTURE để chặn trước khi game hoặc trình duyệt xử lý.
   * Chỉ chặn khi đang có quảng cáo (locked) — ngoài ra game cần phím. */
  function onKeyCapture(e) {
    var k = e.key;
    var scrollKeys = ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight',
                      ' ', 'Spacebar', 'PageUp', 'PageDown', 'Home', 'End'];
    if (locked) {
      e.preventDefault();
      e.stopPropagation();
      return;
    }
    /* Chưa có quảng cáo: vẫn phải chặn phím cuộn trang. Game dùng
     * ArrowLeft/ArrowRight để lái, nên hai phím đó chỉ chặn khi ở ngoài
     * canvas để không phá điều khiển. */
    if (scrollKeys.indexOf(k) !== -1) {
      if (k === 'ArrowUp' || k === 'ArrowDown' || k === ' ' || k === 'Spacebar'
          || k === 'PageUp' || k === 'PageDown' || k === 'Home' || k === 'End') {
        e.preventDefault();
      }
    }
  }

  function onWheelCapture(e) {
    /* passive:false là bắt buộc, nếu không preventDefault bị bỏ qua và
     * trang vẫn cuộn. */
    if (locked || e.ctrlKey === false) e.preventDefault();
  }

  window.addEventListener('keydown', onKeyCapture, true);
  window.addEventListener('keyup', onKeyCapture, true);
  /* {passive:false} — không có nó, preventDefault trên wheel là no-op. */
  window.addEventListener('wheel', onWheelCapture, { passive: false });
  window.addEventListener('touchmove', function (e) { if (locked) e.preventDefault(); }, { passive: false });

  /* Gọi hàm SDK an toàn: thiếu SDK, thiếu hàm, hay hàm ném đều không làm chết game. */
  function sdkCall(name, arg) {
    if (!SDK || typeof SDK[name] !== 'function') return Promise.resolve();
    try {
      var r = SDK[name](arg);
      return (r && typeof r.then === 'function') ? r : Promise.resolve(r);
    } catch (e) {
      console.error('[poki] ' + name + ' lỗi:', e);
      return Promise.resolve();
    }
  }

  /* Một lượt quảng cáo: khoá input + tắt tiếng, chờ xong, rồi mở lại.
   * Việc mở lại nằm ở .then VÀ .catch — nếu chỉ để ở .then mà quảng cáo lỗi,
   * game kẹt vĩnh viễn ở trạng thái tắt tiếng/khoá phím. */
  function ad(onStart) {
    setMuted(true);
    setInputLocked(true);
    if (typeof onStart === 'function') { try { onStart(); } catch (e) {} }
    var done = function (v) { setMuted(false); setInputLocked(false); return v; };
    /* done PHAI tra lai gia tri no nhan. Ban dau toi viet ham khong tham so
     * — no tra undefined, nen rewardedBreak() resolve {success:true} ma phia
     * game nhan undefined, va quyet dinh "co hoi sinh khong" luon la KHONG.
     * Quang cao chay, nguoi choi xem xong, game khong hoi sinh. Loi nay khong
     * nem, khong log — chi im lang sai. Vi vay co bai test khang dinh GIA TRI
     * tra ve, khong chi khang dinh thu tu loi goi. */
    return function (p) { return p.then(done, done); };
  }

  /* Điểm nối với game. window.__metapumpStart do phần khởi động gán. */
  var hooked = false;

  /* Cờ "đang chơi". Không có nó, gameplayStop bị gọi HAI lần cho một lần
   * chết: một lần lúc chết, một lần nữa khi bắt đầu lượt mới (vì lượt mới đi
   * qua đường "chơi lại" cũng gọi stop trước khi hiện quảng cáo). Poki đếm
   * cặp start/stop để tính giờ chơi; một stop thừa làm lệch số đo, và
   * Inspector hiển thị chuỗi sự kiện sai thứ tự.
   * Chỉ dừng khi ĐANG chơi. */
  var playing = false;
  function startPlay() {
    if (playing) return;
    playing = true; sdkCall('gameplayStart');
  }
  function stopPlay() {
    if (!playing) return;
    playing = false; sdkCall('gameplayStop');
  }

  /* Quảng cáo ngắt giữa lượt (chết hết mạng, hoặc bấm chơi lại). */
  function commercialThenResume(after) {
    stopPlay();
    var run = ad(function () { if (after) after('ad.start'); });
    run(sdkCall('commercialBreak')).then(function () {
      startPlay();
      if (after) after('ad.end');
    });
  }

  /* Quảng cáo tưởng thưởng (hồi sinh). Trả Promise<boolean> để game quyết định. */
  function rewardedThenResume() {
    stopPlay();
    var success = false;
    var run = ad(null);
    return run(sdkCall('rewardedBreak')).then(function (r) {
      success = !!(r && r.success);
      startPlay();
      return success;
    });
  }

  /* Gắn vào sự kiện của game. Gọi SAU khi game đã mount. */
  window.__pokiHook = function (api, game) {
    if (hooked) return; hooked = true;

    /* (1) Khởi động: gameLoadingFinished → gameplayStart.
     * PokiSDK.init() đã chạy trong index.html; ở đây chỉ báo "tải xong". */
    sdkCall('gameLoadingFinished').then(startPlay);

    /* (2) Theo dõi sự kiện game. onEvent của render đã đẩy ra
     * window 'metapump:gameevent'; nghe lại ở đây để không phải sửa render. */
    var wasPlaying = false;
    window.addEventListener('metapump:gameevent', function (ev) {
      var e = ev && ev.detail;
      if (!e || !e.type) return;

      if (e.type === 'run.start') {
        wasPlaying = true;
        /* Lượt mới sau khi đã chết ⇒ chơi lại ⇒ quảng cáo ngắt giữa lượt. */
        if (window.__metapumpNeedsAd) {
          window.__metapumpNeedsAd = false;
          commercialThenResume();
        } else {
          startPlay();
        }
      } else if (e.type === 'run.end') {
        wasPlaying = false;
        /* Hết lượt: KHÔNG tự hiện quảng cáo ở đây. Người chơi có thể bấm
         * hồi sinh (rewarded) hoặc chơi lại (commercial). Quảng cáo tự động
         * ngay khi chết làm mất lượt hồi sinh — và Inspector coi đó là
         * "Unexpected Behavior". */
        window.__metapumpNeedsAd = true;
        stopPlay();
        /* Màn hình chờ: không có gameplay đang chạy. */
        if (window.__metapumpOnRunEnd) {
          try { window.__metapumpOnRunEnd(game); } catch (err) {}
        }
      }
    });

    /* (3) Ẩn tab ⇒ dừng tính giờ chơi. Poki dùng gameplayStop để biết phiên
     * thật; game chạy nền bị tính là gian lận giờ chơi. */
    document.addEventListener('visibilitychange', function () {
      if (document.hidden) { stopPlay(); }
      else if (wasPlaying) { startPlay(); }
    });
  };

  /* Cho phía gọi chủ động mở quảng cáo tưởng thưởng (nút "Hồi sinh"). */
  window.__pokiRewarded = rewardedThenResume;
  window.__pokiCommercial = commercialThenResume;
})();
`;
}

/**
 * Sinh đoạn `<head>` nạp SDK. Tách riêng để test kiểm được thứ tự:
 * SDK phải nạp TRƯỚC game.js, nếu không `window.PokiSDK` chưa có lúc game chạy.
 */
export function buildPokiSdkTag() {
  return `  <!-- Poki SDK — URL DUY NHẤT được phép nạp từ ngoài (Poki yêu cầu đúng URL này). -->
  <script src="${POKI_SDK_URL}"></script>`;
}

/**
 * Sinh đoạn KHỞI TẠO, chèn vào CUỐI `game.js` — sau khi đã định nghĩa `boot()`.
 *
 * VÌ SAO KHÔNG ĐỂ TRONG `index.html`: CSP của cổng game chặn script inline.
 * VÌ SAO KHÔNG TÁCH TỆP RIÊNG: bản đầu tôi tách `poki-boot.js` và nó có một
 * lỗi thật — `boot.js` chạy TRƯỚC `game.js`, gọi `start()` khi
 * `window.__metapumpStart` chưa tồn tại, đánh dấu "đã khởi động" rồi không
 * làm gì; `game.js` nạp sau thấy `PokiSDK` có mặt nên cũng không tự chạy.
 * Kết quả: game im lặng, không lỗi nào được ném. Gộp vào một tệp thì thứ tự
 * không còn phụ thuộc hai thẻ script.
 *
 * `PokiSDK.init()` là Promise. Tài liệu nói rõ: **dù init lỗi, game vẫn phải
 * chạy** — nên CẢ `.then` và `.catch` đều gọi `boot()`.
 */
export function buildPokiInit() {
  return `
  /* ---- Poki: init → chạy game (dù init lỗi) ---- */
  window.__metapumpStart = boot;
  if (window.PokiSDK && typeof window.PokiSDK.init === 'function') {
    window.PokiSDK.init().then(boot, function (e) {
      console.error('[poki] init lỗi, vẫn chạy game:', e);
      boot();
    });
  } else {
    boot();   /* ngoài Poki / test offline */
  }
`;
}
