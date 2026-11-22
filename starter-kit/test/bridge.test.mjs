/**
 * bridge.test.mjs — cổng bất biến cho ranh giới tin cậy.
 *
 * Ranh giới này là chỗ dữ liệu KHÔNG ĐÁNG TIN đi vào hệ thống. Nếu nó không chặn được,
 * mọi thứ phía sau đều vô nghĩa.
 */

import test from "node:test";
import assert from "node:assert/strict";
import { normalizeEvent, LIMITS, makeRateLimiter } from "../src/bridge/types.mjs";
import { createTikTokAdapter, createYouTubeAdapter } from "../src/bridge/adapters.mjs";

test("BR-01 · cắt tên người dùng về 40 ký tự (chống tràn UI)", () => {
  const e = normalizeEvent({ type: "chat", user: "a".repeat(200), platform: "tiktok" });
  assert.equal(e.user.length, LIMITS.userMaxLen);
});

test("BR-02 · coin âm bị kẹp về 0; coin quá lớn bị kẹp về trần", () => {
  assert.equal(normalizeEvent({ type: "gift", user: "u", coins: -50 }).coins, 0);
  assert.equal(normalizeEvent({ type: "gift", user: "u", coins: 1e9 }).coins, LIMITS.maxCoinsPerEvent);
});

test("BR-03 · làn ngoài 1..4 bị BỎ (không kẹp, không đoán)", () => {
  assert.equal(normalizeEvent({ type: "gift", user: "u", lane: 0 }).lane, undefined);
  assert.equal(normalizeEvent({ type: "gift", user: "u", lane: 5 }).lane, undefined);
  assert.equal(normalizeEvent({ type: "gift", user: "u", lane: 2 }).lane, 2);
});

test("BR-04 · sự kiện không hợp lệ trả null, không ném lỗi", () => {
  assert.equal(normalizeEvent(null), null);
  assert.equal(normalizeEvent({}), null);
  assert.equal(normalizeEvent({ type: "hack", user: "u" }), null);
  assert.equal(normalizeEvent({ type: "chat", user: "" }), null);
  assert.equal(normalizeEvent("string"), null);
});

test("BR-05 · trường `raw` KHÔNG được truyền qua ranh giới", () => {
  const e = normalizeEvent({ type: "chat", user: "u", raw: { secret: "không được lọt" } });
  assert.equal(e.raw, undefined);
});

test("BR-06 · TikTok: lệnh chat !1..!4 chọn làn; chữ khác thì không", () => {
  const a = createTikTokAdapter();
  assert.equal(a.ingest({ type: "chat", user: "x", comment: "!3" }).lane, 3);
  assert.equal(a.ingest({ type: "chat", user: "x", comment: "!9" }).lane, undefined);
  assert.equal(a.ingest({ type: "chat", user: "x", comment: "!3 xin chào" }).lane, undefined);
});

test("BR-07 · TikTok: quà tra bảng, quà lạ = 0 coin (không đoán giá)", () => {
  const a = createTikTokAdapter();
  assert.equal(a.ingest({ type: "gift", user: "x", giftId: "crown" }).coins, 99);
  assert.equal(a.ingest({ type: "gift", user: "x", giftId: "quà-lạ-chưa-biết" }).coins, 0);
});

test("BR-08 · TikTok: host thêm được quà mới mà không sửa code", () => {
  const a = createTikTokAdapter();
  a.setGiftValue("robert", 50);
  assert.equal(a.ingest({ type: "gift", user: "x", giftId: "robert" }).coins, 50);
});

test("BR-09 · YouTube: Super Chat quy đổi theo tỉ lệ CẤU HÌNH, kẹp trần 99", () => {
  const y = createYouTubeAdapter();
  const ev = (usd) => ({
    snippet: { type: "superChatEvent", authorDetails: { displayName: "u" }, superChatDetails: { amountMicros: usd * 1e6 } },
  });
  assert.equal(y.ingest(ev(1)).coins, 100 > 99 ? 99 : 100);
  y.setCoinsPerUsd(10);
  assert.equal(y.ingest(ev(1)).coins, 10);
  assert.equal(y.ingest(ev(100)).coins, 99, "phải bị kẹp ở maxCoinsPerEvent");
});

test("BR-10 · YouTube: textMessage !2 chọn làn, join map đúng", () => {
  const y = createYouTubeAdapter();
  const t = y.ingest({ snippet: { type: "textMessageEvent", authorDetails: { displayName: "u" }, displayMessage: "!2" } });
  assert.equal(t.type, "chat");
  assert.equal(t.lane, 2);
  const j = y.ingest({ snippet: { type: "newSponsorEvent", authorDetails: { displayName: "u" } } });
  assert.equal(j.type, "join");
});

test("BR-11 · cả hai adapter đều đi qua CÙNG một hàm chuẩn hoá", () => {
  const a = createTikTokAdapter();
  const y = createYouTubeAdapter();
  const t = a.ingest({ type: "chat", user: "z".repeat(100), comment: "hi" });
  const u = y.ingest({ snippet: { type: "textMessageEvent", authorDetails: { displayName: "z".repeat(100) }, displayMessage: "hi" } });
  assert.equal(t.user.length, u.user.length);
  assert.equal(t.user.length, LIMITS.userMaxLen);
});

test("BR-12 · rate limit chặn vượt ngưỡng, và mở lại sau 1 giây", () => {
  const allow = makeRateLimiter(3);
  assert.equal(allow(0), true);
  assert.equal(allow(1), true);
  assert.equal(allow(2), true);
  assert.equal(allow(3), false, "phải chặn khi vượt ngưỡng");
  assert.equal(allow(1000), true, "phải mở lại ở cửa sổ mới");
});

test("BR-13 · adapter chịu được đầu vào rác mà không ném lỗi", () => {
  const a = createTikTokAdapter();
  const y = createYouTubeAdapter();
  for (const junk of [null, undefined, {}, { type: 123 }, { snippet: null }, []]) {
    assert.doesNotThrow(() => a.ingest(junk));
    assert.doesNotThrow(() => y.ingest(junk));
  }
});
