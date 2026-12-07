import assert from "node:assert/strict";
import test from "node:test";
import { refineDraftLocally } from "../src/lib/draft-tone";
import { generateGroundedDraft } from "../src/lib/draft-generation";
import { isAllowedDispatchRecipient, isAllowedOutreachRecipient } from "../src/lib/outreach-mode";
import { parseProfileTraits } from "../src/lib/profile-traits";
import { groupReviewDrafts } from "../src/lib/review-queue";
import { isOwnTestRecipient } from "../src/lib/safe-test-recipient";
import { DraftDispatchError, normalizeProviderDispatchError } from "../src/lib/draft-dispatch-error";

test("provider send failures become actionable 400 errors instead of upstream failures", () => {
  const missingScope = normalizeProviderDispatchError(Object.assign(new Error("insufficient authentication scopes"), { code: 403 }));
  assert.equal(missingScope.status, 400);
  assert.equal(missingScope.recoveryAction, "provider-send-failed");
  assert.match(missingScope.message, /check Sent before retrying/i);

  const expiredCredentials = normalizeProviderDispatchError(new DraftDispatchError("Reconnect Google.", 503));
  assert.equal(expiredCredentials.status, 400);
  assert.equal(expiredCredentials.recoveryAction, "provider-send-failed");

  const invalidRecipient = new DraftDispatchError("Invalid recipient.", 400);
  assert.equal(normalizeProviderDispatchError(invalidRecipient), invalidRecipient);
});

test("test email delivery only accepts the signed-in user's own address", () => {
  assert.equal(isOwnTestRecipient(" Person@Example.com ", "person@example.com"), true);
  assert.equal(isOwnTestRecipient("founder@startup.com", "person@example.com"), false);
  assert.equal(isOwnTestRecipient("person@example.com", null), false);
});

test("live outreach only accepts the selected contact's MX-verified email", () => {
  const contact = { contactEmail: "founder@startup.com", contactMxValid: true };
  assert.equal(isAllowedOutreachRecipient({ mode: "live", recipientEmail: "FOUNDER@startup.com ", accountEmail: "me@example.com", ...contact }), true);
  assert.equal(isAllowedOutreachRecipient({ mode: "live", recipientEmail: "other@startup.com", accountEmail: "me@example.com", ...contact }), false);
  assert.equal(isAllowedOutreachRecipient({ mode: "live", recipientEmail: "founder@startup.com", accountEmail: "me@example.com", ...contact, contactMxValid: false }), false);
  assert.equal(isAllowedDispatchRecipient({ recipientEmail: "me@example.com", accountEmail: "me@example.com", ...contact }), true);
  assert.equal(isAllowedDispatchRecipient({ recipientEmail: "founder@startup.com", accountEmail: "me@example.com", ...contact }), true);
});

test("review queue groups duplicate contacts and retains sparse contact profiles", () => {
  const drafts = [
    { id: "aman-initial", contact: { id: "aman-1", email: "aman@example.com", role: "Founder", company: "Warm Co" } },
    { id: "aman-followup", contact: { id: "aman-1", email: "aman@example.com", role: "Founder", company: "Warm Co" } },
    { id: "duplicate-email", contact: { id: "aman-2", email: "AMAN@example.com", role: "Founder", company: "Warm Co" } },
    { id: "placeholder-role", contact: { id: "github", email: "builder@example.com", role: "GitHub Contributor", company: "Warm Co" } },
    { id: "placeholder-company", contact: { id: "unknown", email: "other@example.com", role: "Engineer", company: "Not listed" } },
  ];

  const groups = groupReviewDrafts(drafts);
  assert.equal(groups.length, 3);
  assert.deepEqual(groups.map(({ drafts: groupDrafts }) => groupDrafts.map(({ id }) => id)), [
    ["aman-initial", "aman-followup", "duplicate-email"],
    ["placeholder-role"],
    ["placeholder-company"],
  ]);
});

test("local tone options work without a paid AI key and use only confirmed shared signals", () => {
  const builder = refineDraftLocally({
    tone: "builder",
    subject: "A quick question",
    body: "I am exploring product engineering and would value your perspective.",
    sharedSignals: ["Skill · Next.js"],
  });
  assert.match(builder.body, /share a connection around Next\.js/i);

  const shorter = refineDraftLocally({
    tone: "shorter",
    subject: "A quick question",
    body: "We share a school connection. I have been exploring several ideas. Would you be open to a short chat?",
    sharedSignals: ["School · IIT Bombay"],
  });
  assert.match(shorter.body, /school connection/i);
  assert.doesNotMatch(shorter.body, /several ideas/i);

  const warmer = refineDraftLocally({
    tone: "warmer",
    subject: "Hello",
    body: "I noticed your work in fintech.",
    sharedSignals: [],
  });
  assert.match(warmer.body, /^I hope your week is going well\./);
});

test("fallback writing studio drafts stay grounded and under 100 words without Gemini", () => {
  const draft = generateGroundedDraft({
    contact: { name: "Maya Shah" },
    traits: parseProfileTraits({ skills: ["Next.js"], industries: ["Fintech"] }),
    sharedConnections: ["School · BIT Sindri"],
    sharedSkills: [],
    sharedIndustries: [],
  });
  const wordCount = `${draft.subject} ${draft.body}`.trim().split(/\s+/).length;

  assert.match(draft.subject, /BIT Sindri/);
  assert.match(draft.body, /Hi Maya/);
  assert.match(draft.body, /Next\.js and Fintech/);
  assert.ok(wordCount < 100);

  const neutral = generateGroundedDraft({
    contact: { name: "Arjun Nair" },
    traits: parseProfileTraits({}),
    sharedConnections: [],
    sharedSkills: [],
    sharedIndustries: [],
  });
  assert.equal(neutral.subject, "A brief introduction");
  assert.doesNotMatch(neutral.body, /we share/i);
});