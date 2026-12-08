import assert from "node:assert/strict";
import test from "node:test";
import { checkLiveSendCapacity, nextUtcMidnight, startOfUtcDay } from "../src/lib/send-limits";

const now = new Date("2026-12-08T10:00:00.000Z");

test("allows a send under the daily limit after the cooldown", () => {
  assert.deepEqual(checkLiveSendCapacity({
    sentToday: 4,
    lastSentAt: new Date("2026-12-08T09:50:00.000Z"),
    now,
  }), { allowed: true });
});

test("blocks at the daily limit and retries at the next UTC midnight", () => {
  const result = checkLiveSendCapacity({ sentToday: 25, lastSentAt: null, now });
  assert.equal(result.allowed, false);
  if (result.allowed) return;
  assert.deepEqual(result.retryAt, new Date("2026-12-09T00:00:00.000Z"));
  assert.match(result.reason, /daily live-send limit/);
});

test("blocks inside the cooldown window", () => {
  const result = checkLiveSendCapacity({
    sentToday: 1,
    lastSentAt: new Date("2026-12-08T09:59:00.000Z"),
    now,
  });
  assert.equal(result.allowed, false);
  if (result.allowed) return;
  assert.deepEqual(result.retryAt, new Date("2026-12-08T10:01:00.000Z"));
});

test("allows exactly when the cooldown elapses", () => {
  assert.deepEqual(checkLiveSendCapacity({
    sentToday: 1,
    lastSentAt: new Date("2026-12-08T09:58:00.000Z"),
    now,
  }), { allowed: true });
});

test("falls back to the default limit for invalid limits", () => {
  const result = checkLiveSendCapacity({ sentToday: 0, lastSentAt: null, now, dailyLimit: 0 });
  assert.equal(result.allowed, true);
  assert.equal(checkLiveSendCapacity({ sentToday: 25, lastSentAt: null, now, dailyLimit: 0 }).allowed, false);
});

test("computes UTC day boundaries", () => {
  assert.deepEqual(startOfUtcDay(now), new Date("2026-12-08T00:00:00.000Z"));
  assert.deepEqual(nextUtcMidnight(now), new Date("2026-12-09T00:00:00.000Z"));
});
