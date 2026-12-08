import assert from "node:assert/strict";
import test from "node:test";
import { shouldCancelPendingFollowUp, threadHasReply } from "../src/lib/reply-detection";

test("does not treat the sent message as a reply", () => {
  assert.equal(threadHasReply([{ labelIds: ["SENT"] }]), false);
});

test("detects an inbound message in the thread", () => {
  assert.equal(threadHasReply([
    { labelIds: ["SENT"] },
    { labelIds: ["INBOX", "UNREAD", "CATEGORY_PERSONAL"] },
  ]), true);
});

test("ignores drafts that were never sent", () => {
  assert.equal(threadHasReply([{ labelIds: ["SENT"] }, { labelIds: ["DRAFT"] }]), false);
});

test("handles empty and missing threads", () => {
  assert.equal(threadHasReply([]), false);
  assert.equal(threadHasReply(null), false);
  assert.equal(threadHasReply(undefined), false);
});

test("only pending follow-ups are cancelled", () => {
  assert.equal(shouldCancelPendingFollowUp("PENDING_REVIEW"), true);
  assert.equal(shouldCancelPendingFollowUp("SCHEDULED"), true);
  assert.equal(shouldCancelPendingFollowUp("SENT"), false);
  assert.equal(shouldCancelPendingFollowUp("CANCELLED"), false);
});
