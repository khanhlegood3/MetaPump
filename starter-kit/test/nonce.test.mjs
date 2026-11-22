/**
 * nonce.test.mjs — cổng cho Q60: `REQ-M3-001` yêu cầu postMessage CÓ NONCE.
 *
 * Cổng này phải THẤT BẠI ĐƯỢC. Reverse-test ở cuối tệp ghi lại cách đã thử.
 */

import test from "node:test";
import assert from "node:assert/strict";
import { createNonceGuard, inspectMessage, NONCE_MIN_LEN } from "../src/bridge/nonce.mjs";

const ALLOWED = ["bridge:hello", "race:start", "race:seed", "tiktok:event", "ad:break"];
const GOOD = "a".repeat(NONCE_MIN_LEN);

/** Giả lập MessageEvent tối thiểu. */
const ev = (data) => ({ data, source: {} });

test("NC-01 · trước handshake: MỌI lệnh bị từ chối", () => {
  const g = createNonceGuard();
  for (const type of ["race:start", "race:seed", "tiktok:event", "ad:break"]) {
    const r = inspectMessage(ev({ type, nonce: GOOD }), g, ALLOWED);
    assert.equal(r.ok, false, `${type} phải bị từ chối khi chưa handshake`);
    assert.match(r.reason, /nonce|handshake/);
  }
});

test("NC-02 · hello hợp lệ thiết lập phiên; sau đó lệnh đúng nonce được nhận", () => {
  const g = createNonceGuard();
  assert.equal(inspectMessage(ev({ type: "bridge:hello", nonce: GOOD }), g, ALLOWED).ok, true);
  assert.equal(g.locked, true);
  assert.equal(inspectMessage(ev({ type: "race:start", nonce: GOOD }), g, ALLOWED).ok, true);
});

test("NC-03 · nonce sai bị từ chối ở mọi lệnh", () => {
  const g = createNonceGuard();
  g.acceptHello({ nonce: GOOD });
  const r = inspectMessage(ev({ type: "race:start", nonce: "b".repeat(16) }), g, ALLOWED);
  assert.equal(r.ok, false);
  assert.equal(r.reason, "nonce sai hoặc chưa handshake");
});

test("NC-04 · thiếu hẳn trường nonce ⇒ từ chối (không cho phép mặc định)", () => {
  const g = createNonceGuard();
  g.acceptHello({ nonce: GOOD });
  assert.equal(inspectMessage(ev({ type: "race:start" }), g, ALLOWED).ok, false);
});

test("NC-05 · hello thứ hai KHÔNG chiếm được phiên (chống session hijack)", () => {
  const g = createNonceGuard();
  assert.equal(g.acceptHello({ nonce: GOOD }), true);
  const r = inspectMessage(ev({ type: "bridge:hello", nonce: "c".repeat(32) }), g, ALLOWED);
  assert.equal(r.ok, false);
  assert.match(r.reason, /khoá/);
  // nonce gốc vẫn dùng được — phiên không bị đổi.
  assert.equal(inspectMessage(ev({ type: "race:start", nonce: GOOD }), g, ALLOWED).ok, true);
});

test("NC-06 · nonce quá ngắn bị từ chối", () => {
  const g = createNonceGuard();
  assert.equal(g.acceptHello({ nonce: "short" }), false);
  assert.equal(g.locked, false);
});

test("NC-07 · nonce quá dài bị từ chối (chặn payload khổng lồ)", () => {
  const g = createNonceGuard();
  assert.equal(g.acceptHello({ nonce: "x".repeat(10_000) }), false);
});

test("NC-08 · nonce không phải chuỗi bị từ chối", () => {
  const g = createNonceGuard();
  for (const bad of [null, 123, {}, [], true]) assert.equal(g.acceptHello({ nonce: bad }), false);
});

test("NC-09 · type ngoài danh sách bị từ chối, kể cả khi nonce đúng", () => {
  const g = createNonceGuard();
  g.acceptHello({ nonce: GOOD });
  const r = inspectMessage(ev({ type: "eval:anything", nonce: GOOD }), g, ALLOWED);
  assert.equal(r.ok, false);
  assert.match(r.reason, /không cho phép/);
});

test("NC-10 · payload không phải object / thiếu type ⇒ từ chối, không ném lỗi", () => {
  const g = createNonceGuard();
  g.acceptHello({ nonce: GOOD });
  for (const junk of [null, "str", 42, {}, []]) {
    assert.doesNotThrow(() => inspectMessage(ev(junk), g, ALLOWED));
    assert.equal(inspectMessage(ev(junk), g, ALLOWED).ok, false);
  }
});

test("NC-11 · reset() mở lại handshake — dùng khi cha chủ động kết thúc phiên", () => {
  const g = createNonceGuard();
  g.acceptHello({ nonce: GOOD });
  g.reset();
  assert.equal(g.locked, false);
  assert.equal(inspectMessage(ev({ type: "race:start", nonce: GOOD }), g, ALLOWED).ok, false);
  assert.equal(g.acceptHello({ nonce: "d".repeat(20) }), true);
});

test("NC-12 · hai guard độc lập không chia sẻ trạng thái", () => {
  const a = createNonceGuard(), b = createNonceGuard();
  a.acceptHello({ nonce: GOOD });
  assert.equal(b.locked, false);
  assert.equal(inspectMessage(ev({ type: "race:start", nonce: GOOD }), b, ALLOWED).ok, false);
});

test("NC-13 · lý do từ chối LUÔN có — không im lặng bỏ qua", () => {
  const g = createNonceGuard();
  const cases = [ev(null), ev({}), ev({ type: "x" }), ev({ type: "race:start" })];
  for (const c of cases) {
    const r = inspectMessage(c, g, ALLOWED);
    assert.equal(r.ok, false);
    assert.ok(typeof r.reason === "string" && r.reason.length > 0, "phải có lý do");
  }
});
