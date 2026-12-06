import assert from "node:assert/strict";
import test from "node:test";
import { isHiddenUnverifiedContact } from "../src/lib/contact-sourcing";

const baseContact = {
  ownerUserId: null,
  email: "person@company.in",
  role: "Founder",
  tags: ["fintech"],
  hasUserDraft: false,
};

test("hides global demo and investor placeholders but preserves owned or drafted contacts", () => {
  assert.equal(isHiddenUnverifiedContact({ ...baseContact, email: "person@example.com" }), true);
  assert.equal(isHiddenUnverifiedContact({ ...baseContact, role: "Investment Director" }), true);
  assert.equal(isHiddenUnverifiedContact({ ...baseContact, tags: ["venture capital"] }), true);
  assert.equal(isHiddenUnverifiedContact({ ...baseContact, hasUserDraft: true, email: "person@example.com", role: "Investor" }), false);
  assert.equal(isHiddenUnverifiedContact({ ...baseContact, ownerUserId: "user-1", email: "person@example.com" }), false);
  assert.equal(isHiddenUnverifiedContact(baseContact), false);
});