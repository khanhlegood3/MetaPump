/**
 * nonce.mjs — Chống replay cho giao thức postMessage. Đóng Q60.
 *
 * VÌ SAO CẦN — `REQ-M3-001` của repo yêu cầu nguyên văn:
 *   "Iframe sandbox: `allow-scripts` không `allow-same-origin` khi khác origin;
 *    CSP nghiêm; **postMessage protocol có nonce**."
 *
 * Kiểm `event.source === window.parent` chứng minh THÔNG ĐIỆP ĐẾN TỪ KHUNG CHA.
 * Nó KHÔNG chứng minh thông điệp đó là của PHIÊN NÀY. Nếu game dùng origin mờ (`null`),
 * nhiều khung có thể cùng `null`; và một script khác trong trang cha có thể gửi
 * `race:start` giả. Nonce buộc mỗi thông điệp phải mang một giá trị chỉ phiên này biết.
 *
 * MÔ HÌNH: handshake hai chiều.
 *
 *   khung cha                          game (iframe)
 *       │                                   │
 *       │ ── hello {nonce} ───────────────► │   cha SINH nonce, gửi xuống
 *       │ ◄──────────── ready {nonce} ───── │   game NHẬN, phải trả lại đúng
 *       │ ── start {nonce} ───────────────► │   mọi lệnh sau đó phải kèm nonce
 *
 * Game **không tự sinh** nonce. Nếu game tự sinh, kẻ tấn công gửi `hello` trước là chiếm phiên.
 *
 * GIỚI HẠN — nói thẳng:
 *   - Nonce này chống REPLAY và chống lệnh từ khung không phải cha. Nó KHÔNG chống được
 *     script chạy trong CÙNG trang cha (script đó đọc được nonce). Muốn chống phải có
 *     kênh riêng hoặc ký bằng khoá không nằm trong trang — ngoài phạm vi bản mẫu.
 *   - Nonce là chuỗi, so sánh bằng so sánh thường. Không phải mật mã.
 */

/** Độ dài tối thiểu của nonce. Cha ngắn hơn ⇒ từ chối. */
export const NONCE_MIN_LEN = 16;
/** Độ dài tối đa — chặn payload khổng lồ. */
export const NONCE_MAX_LEN = 128;

/**
 * Tạo bộ kiểm nonce phía GAME.
 *
 * @returns {{
 *   acceptHello: (msg:object)=>boolean,
 *   check: (msg:object)=>boolean,
 *   get nonce(): string|null,
 *   get locked(): boolean,
 *   reset: ()=>void
 * }}
 */
export function createNonceGuard() {
  let nonce = null;
  /** Đã gán ⇒ khoá, không cho `hello` thứ hai chiếm phiên. */
  let locked = false;

  return {
    /** Nhận `hello` từ cha. Chỉ lần đầu được chấp nhận. */
    acceptHello(msg) {
      if (locked) return false;                       // chống chiếm phiên
      const n = msg && msg.nonce;
      if (typeof n !== "string") return false;
      if (n.length < NONCE_MIN_LEN || n.length > NONCE_MAX_LEN) return false;
      nonce = n;
      locked = true;
      return true;
    },
    /** Mọi lệnh sau handshake phải mang đúng nonce. */
    check(msg) {
      if (!locked) return false;                      // chưa handshake ⇒ từ chối tất
      return !!msg && msg.nonce === nonce;
    },
    get nonce() { return nonce; },
    get locked() { return locked; },
    /** Chỉ dùng khi cha chủ động kết thúc phiên (vd đổi seed/khởi động lại). */
    reset() { nonce = null; locked = false; },
  };
}

/**
 * Kiểm một thông điệp postMessage thô. Trả lý do từ chối để gỡ lỗi được,
 * thay vì im lặng bỏ qua — im lặng là cách hỏng tệ nhất của giao thức.
 *
 * @param {MessageEvent} ev
 * @param {object} guard từ createNonceGuard()
 * @param {string[]} allowed danh sách loại thông điệp được phép
 * @returns {{ok:boolean, reason?:string, type?:string, data?:any}}
 */
export function inspectMessage(ev, guard, allowed) {
  // Kiểm `ev.source === window.parent` do NƠI GỌI làm — hàm này không có truy cập `window`.
  // Tách hai lớp để test được cả hai mà không cần giả lập trình duyệt.
  const d = ev.data;
  if (!d || typeof d !== "object") return { ok: false, reason: "payload không phải object" };
  if (typeof d.type !== "string") return { ok: false, reason: "thiếu type" };
  if (!allowed.includes(d.type)) return { ok: false, reason: `type không cho phép: ${d.type}` };

  if (d.type === "bridge:hello") {
    return guard.acceptHello(d)
      ? { ok: true, type: d.type }
      : { ok: false, reason: guard.locked ? "phiên đã khoá — bỏ qua hello thứ hai" : "nonce không hợp lệ" };
  }
  if (!guard.check(d)) return { ok: false, reason: "nonce sai hoặc chưa handshake" };
  return { ok: true, type: d.type, data: d };
}
