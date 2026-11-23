/**
 * HỒ SƠ SANDBOX CHO TỪNG GAME — "template" theo nghĩa của e2b.
 *
 * VẤN ĐỀ
 *
 * `play.html` đang có MỘT thuộc tính cứng: `sandbox="allow-scripts"`, giống nhau
 * cho mọi game. Và máy chủ KHÔNG gửi `Permissions-Policy`, nên trình duyệt áp
 * mặc định: game bên thứ ba được ngầm cấp camera, micro, vị trí, clipboard,
 * toàn màn hình, thanh toán… Không có gì trong mã nguồn nói ra điều đó, và không
 * ai đọc mã nguồn của studio trước khi phát hành.
 *
 * Đó đúng là thứ e2b làm ngược lại: một sandbox là một *hồ sơ khai báo trước*
 * (template), và mọi thứ không khai báo thì **không có**. Không phải "chặn cái
 * xấu", mà là "không cấp cái chưa xin".
 *
 * ĐIỀU TỆP NÀY LÀM
 *
 *   • Danh sách ĐÓNG những gì một game được phép xin. Không có mục "khác".
 *   • `profileFor(game)` trả hồ sơ đã kiểm; game không khai báo thì nhận hồ sơ
 *     TỐI THIỂU, và hồ sơ tối thiểu vẫn đủ để chơi.
 *   • `sandboxAttr()` và `permissionsPolicy()` sinh ra từ CÙNG một hồ sơ, nên
 *     thuộc tính iframe và header không thể lệch nhau.
 *   • Xin thứ ngoài danh sách ⇒ ném lỗi có tên, KHÔNG âm thầm bỏ qua. Một hồ sơ
 *     bị gõ sai mà vẫn chạy được là hồ sơ nói dối về quyền của game.
 *
 * ĐIỀU TỆP NÀY **KHÔNG** LÀM — phải nói trước, vì rất dễ hiểu nhầm
 *
 *   • Nó KHÔNG phải e2b và không dùng e2b. e2b chạy code không tin cậy trong
 *     microVM trên máy chủ; ở đây code chạy trong TRÌNH DUYỆT NGƯỜI CHƠI. Hai
 *     thứ khác nhau. Không thể thay iframe bằng VM mà không đổi toàn bộ kiến
 *     trúc (và bắt người chơi trả tiền cho một VM mỗi phiên).
 *   • Nó KHÔNG bảo vệ máy chủ khỏi game. iframe là ranh giới giữa *trang* và
 *     *game*, không phải giữa *game* và *hạ tầng*. Game vẫn gọi được API của
 *     portal bằng `fetch` như mọi trang khác — vì thế phút chơi do MÁY CHỦ đếm
 *     (xem ADR-0033), không do game tự khai.
 *   • `sandbox=""` của trình duyệt không chặn được lỗi trong chính trình duyệt.
 */

/** Danh sách ĐÓNG. Mỗi khoá là một khả năng cố ý cho phép. */
export const CAPABILITIES = Object.freeze({
  /**
   * Chạy JavaScript. KHÔNG có mục này thì game chỉ là một tấm ảnh.
   * Đây là mức tối thiểu tuyệt đối — mọi hồ sơ đều có.
   */
  scripts: {
    sandboxToken: 'allow-scripts',
    permissions: [],
    why: 'không có nó thì game không chạy được gì',
  },
  /** Tự phát âm thanh không cần người chơi bấm. */
  autoplay: {
    sandboxToken: null,            // autoplay không phải token của `sandbox=`
    allowFeature: 'autoplay',      // mà là của `allow=` trên iframe
    permissions: [],
    why: 'game có nhạc nền/âm thanh phản hồi',
  },
  /** Vẽ toàn màn hình theo yêu cầu của người chơi. */
  fullscreen: {
    sandboxToken: null,
    allowFeature: 'fullscreen',
    permissions: ['fullscreen'],
    why: 'game hành động cần toàn màn hình; vẫn phải do người chơi bấm',
  },
  /**
   * Con trỏ bị khoá khi chơi (game bắn súng/góc nhìn thứ nhất).
   * Cố ý để ở đây vì nó ảnh hưởng trực tiếp tới khả năng thoát trang.
   */
  pointer_lock: {
    sandboxToken: null,
    allowFeature: null,
    permissions: ['pointer-lock'],
    why: 'game cần khoá con trỏ; ESC luôn thoát được',
  },
  /**
   * Lưu tiến trình trong chính khung game.
   *
   * KHÔNG cấp `allow-same-origin`: cấp nó cùng `allow-scripts` là cấp luôn quyền
   * đọc cookie/localStorage của portal, tức là bỏ hẳn ranh giới. Vì vậy khung
   * game là origin mờ, và `localStorage` trong đó sẽ NÉM. Game muốn lưu thì gửi
   * qua SDK (`game9k.earnReward`, phút chơi do máy chủ giữ), không tự lưu.
   */
  storage: {
    sandboxToken: null,
    allowFeature: null,
    permissions: [],
    // Cố ý ánh xạ sang KHÔNG quyền gì: có tên để game khai báo ý định, nhưng
    // việc lưu thật do portal làm. Khai báo mà không có hiệu lực thì phải nói ra.
    why: 'ý định lưu tiến trình; việc lưu do portal làm, xem HTTP API của SDK',
  },
});

/** Tên hợp lệ — dùng để kiểm đầu vào, không ai truyền chuỗi thô vào thuộc tính. */
export const CAPABILITY_NAMES = Object.freeze(Object.keys(CAPABILITIES));

/**
 * Hồ sơ TỐI THIỂU. Đây là mặc định cho mọi game không khai báo gì.
 * Chỉ đủ để chơi: chạy script, không thiết bị, không toàn màn hình, không lưu.
 */
export const MINIMAL_PROFILE = Object.freeze(['scripts']);

/** Quyền điều khiển phần cứng mà portal KHÔNG BAO GIỜ cấp cho game. */
export const NEVER_GRANTED = Object.freeze([
  'camera', 'microphone', 'geolocation', 'clipboard-read', 'clipboard-write',
  'payment', 'usb', 'serial', 'bluetooth', 'midi', 'hid',
  'display-capture', 'screen-wake-lock', 'idle-detection',
]);

/** Lỗi cấu hình hồ sơ — ném ra, không nuốt. */
export class ProfileError extends Error {
  constructor(code, message) {
    super(message);
    this.name = 'ProfileError';
    this.code = code;
  }
}

/**
 * Kiểm một danh sách khả năng. Trả bản đã chuẩn hoá (đã sắp xếp, đã khử trùng).
 *
 * Vì sao sắp xếp: hai hồ sơ cùng nội dung phải cho ra cùng thuộc tính HTML, nếu
 * không thì test so chuỗi sẽ đỏ/đỏ-giả tuỳ thứ tự khai báo.
 */
export function normalizeCapabilities(list) {
  if (list == null) return [...MINIMAL_PROFILE];
  if (!Array.isArray(list)) {
    throw new ProfileError('bad_profile', 'Hồ sơ sandbox phải là mảng tên khả năng.');
  }
  const out = new Set(MINIMAL_PROFILE);
  for (const raw of list) {
    if (typeof raw !== 'string') {
      throw new ProfileError('bad_profile', `Tên khả năng phải là chuỗi, nhận: ${typeof raw}`);
    }
    const name = raw.trim();
    if (!CAPABILITY_NAMES.includes(name)) {
      // Gõ sai phải đỏ, không được lặng lẽ thành "không có quyền" — vì khi đó
      // game chạy thiếu thứ nó cần và người ta đi tìm lỗi ở chỗ khác.
      throw new ProfileError('unknown_capability',
        `Khả năng "${name}" không có trong danh sách. Hợp lệ: ${CAPABILITY_NAMES.join(', ')}`);
    }
    if (NEVER_GRANTED.includes(name)) {
      throw new ProfileError('never_granted',
        `Portal không cấp "${name}" cho game, kể cả khi khai báo.`);
    }
    out.add(name);
  }
  return [...out].sort();
}

/** Sinh giá trị thuộc tính `sandbox` của iframe. Rỗng nghĩa là chặn tất cả. */
export function sandboxAttr(caps) {
  const norm = normalizeCapabilities(caps);
  const tokens = norm
    .map((n) => CAPABILITIES[n].sandboxToken)
    .filter(Boolean);
  // Không bao giờ trả `allow-same-origin`: xem chú thích ở `storage`.
  return tokens.join(' ');
}

/** Sinh giá trị thuộc tính `allow` của iframe. */
export function allowAttr(caps) {
  const norm = normalizeCapabilities(caps);
  const feats = norm
    .map((n) => CAPABILITIES[n].allowFeature)
    .filter(Boolean);
  return feats.join('; ');
}

/**
 * Sinh header `Permissions-Policy`.
 *
 * Vì sao phải liệt kê cả quyền KHÔNG cấp: `Permissions-Policy` hợp lệ ở hai
 * dạng — `camera=()` khoá, và vắng mặt thì giữ mặc định của trình duyệt (mà mặc
 * định này khác nhau giữa các trình duyệt và đã từng nới ra). Liệt kê tường
 * minh là cách duy nhất để "không cấp" là một lời khẳng định thay vì một giả
 * định.
 */
export function permissionsPolicy(caps) {
  const norm = normalizeCapabilities(caps);
  const granted = new Set(norm.flatMap((n) => CAPABILITIES[n].permissions));
  const parts = [];
  for (const feature of NEVER_GRANTED) {
    if (!parts.includes(feature)) parts.push(`${feature}=()`);
  }
  // Các tính năng còn lại của hồ sơ: chỉ cho chính khung này dùng.
  for (const feature of [...granted].sort()) {
    parts.push(`${feature}=(self)`);
  }
  return parts.join(', ');
}

/**
 * Hồ sơ của một game, đọc từ khai báo trong `GAME_CATALOG`.
 *
 * `game` là một mục của catalog. Trường `sandbox` là danh sách tên khả năng.
 * Thiếu trường ⇒ hồ sơ tối thiểu (và như vậy là ĐÚNG: game cũ không phải sửa).
 */
export function profileFor(game) {
  const declared = game && game.sandbox;
  const caps = normalizeCapabilities(declared);
  return {
    gameId: (game && game.id) || null,
    declared: declared != null,
    capabilities: caps,
    sandbox: sandboxAttr(caps),
    allow: allowAttr(caps),
    permissions: permissionsPolicy(caps),
    /**
     * Những thứ game KHÔNG có, nói bằng lời — để giao diện in ra được thay vì
     * để người đọc phải suy từ chuỗi thuộc tính.
     */
    denied: NEVER_GRANTED.filter((n) => !caps.includes(n)),
  };
}

/** Mô tả công khai cho `/api/play/sdk` — không lộ gì nội bộ, chỉ nói sự thật. */
export function describeSandbox() {
  return {
    model: 'hồ sơ khai báo trước, mặc định từ chối',
    allowlist: CAPABILITY_NAMES,
    minimal: [...MINIMAL_PROFILE],
    never_granted: [...NEVER_GRANTED],
    same_origin: false,
    note: 'iframe origin mờ: không đọc được cookie/localStorage của portal, '
      + 'và vì thế event.origin = "null" (bắt tay dùng ev.source + nonce).',
    inspired_by: 'nguyên tắc template-của-e2b, KHÔNG dùng mã hay API của e2b',
  };
}
