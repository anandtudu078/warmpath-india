import assert from "node:assert/strict";
import test from "node:test";
import { createUnsubscribeToken, normalizeSuppressionEmail, readUnsubscribeToken } from "../src/lib/unsubscribe-token";

process.env.NEXTAUTH_SECRET = "test-unsubscribe-secret";

test("round-trips a signed unsubscribe token", () => {
  const token = createUnsubscribeToken({ userId: "user_123", email: "Founder@Example.com" });
  assert.deepEqual(readUnsubscribeToken(token), { userId: "user_123", email: "founder@example.com" });
});

test("normalizes suppression emails", () => {
  assert.equal(normalizeSuppressionEmail("  Hello@Example.COM "), "hello@example.com");
});

test("rejects a token whose payload was altered", () => {
  const token = createUnsubscribeToken({ userId: "user_123", email: "founder@example.com" });
  const [payload, signature] = token.split(".");
  const alteredPayload = `${payload.slice(0, -1)}${payload.endsWith("A") ? "B" : "A"}`;
  assert.equal(readUnsubscribeToken(`${alteredPayload}.${signature}`), null);
});

test("rejects malformed and unsigned tokens", () => {
  assert.equal(readUnsubscribeToken(""), null);
  assert.equal(readUnsubscribeToken("only-one-part"), null);
  assert.equal(readUnsubscribeToken("a.b.c"), null);
  assert.equal(readUnsubscribeToken("payload.signature"), null);
});

test("rejects a payload with an invalid email after signature verification", () => {
  const token = createUnsubscribeToken({ userId: "user_123", email: "not-an-email" });
  assert.equal(readUnsubscribeToken(token), null);
});
