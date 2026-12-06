import assert from "node:assert/strict";
import test from "node:test";
import { assessOutreachConfidence } from "../src/lib/outreach-confidence";

test("scores concise messages with a shared hook and clean language as fully confident", () => {
  const result = assessOutreachConfidence({
    subject: "A BIT Sindri connection",
    body: "Hi, I noticed BIT Sindri is part of your story too. Would you be open to a short chat?",
    badges: ["School · BIT Sindri"],
  });

  assert.equal(result.score, 100);
  assert.deepEqual(result.checks, { concise: true, sharedHook: true, cleanLanguage: true });
});

test("recognizes individual shared-signal tokens from the match reason", () => {
  const result = assessOutreachConfidence({
    subject: "A quick introduction",
    body: "I noticed Wharton brought us onto a similar path.",
    badges: [],
    matchReason: "Shared signals: School: Wharton School; Company: Temasek; City: Singapore.",
  });

  assert.equal(result.checks.sharedHook, true);
  assert.equal(result.score, 100);
});

test("recognizes a single shared badge token without matching generic signal labels", () => {
  const shared = assessOutreachConfidence({
    subject: "Temasek and fintech",
    body: "Would you be open to a short conversation?",
    badges: ["Company · Temasek Holdings", "Industry · Fintech"],
  });
  const genericOnly = assessOutreachConfidence({
    subject: "A school connection",
    body: "I would love to connect about your company.",
    badges: ["School · Wharton", "Company · Temasek"],
  });

  assert.equal(shared.checks.sharedHook, true);
  assert.equal(genericOnly.checks.sharedHook, false);
});

test("flags long copy, missing shared context, and common spam-trigger phrases", () => {
  const result = assessOutreachConfidence({
    subject: "Urgent offer",
    body: `${"A thoughtful introduction. ".repeat(50)} Click here for a free offer.`,
    badges: ["Interest · fintech"],
  });

  assert.equal(result.score, 0);
  assert.equal(result.checks.concise, false);
  assert.equal(result.checks.sharedHook, false);
  assert.equal(result.checks.cleanLanguage, false);
  assert.deepEqual(result.spamWords, ["free", "click here", "urgent"]);
});