import assert from "node:assert/strict";
import test from "node:test";
import { normalizeGmailAppPassword } from "../src/lib/sending-credentials";

test("normalizes grouped Gmail App Passwords to 16 characters", () => {
  assert.equal(normalizeGmailAppPassword("abcd efgh ijkl mnop"), "abcdefghijklmnop");
});

test("rejects malformed or incorrectly sized App Passwords", () => {
  assert.equal(normalizeGmailAppPassword("short"), null);
  assert.equal(normalizeGmailAppPassword("abcdefghijklmnopq"), null);
  assert.equal(normalizeGmailAppPassword("abcd-efgh-ijkl-mnop"), null);
});