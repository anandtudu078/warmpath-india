import assert from "node:assert/strict";
import test from "node:test";
import { getNextDraftSchedule } from "../src/lib/draft-scheduling";
import {
  getFollowUpNotBefore,
  getSequenceRootDraftId,
  isFollowUpParentDispatchable,
  parseGeneratedFollowUps,
} from "../src/lib/follow-up-sequence";

test("accepts two correctly ordered follow-ups under the 60-word limit", () => {
  const result = parseGeneratedFollowUps({
    followUps: [
      { sequenceStep: 2, subject: "Following up", body: "A brief note with one new angle." },
      { sequenceStep: 3, subject: "Closing the loop", body: "No worries if now is not the right time." },
    ],
  });

  assert.equal(result?.length, 2);
  assert.equal(result?.[0].sequenceStep, 2);
  assert.equal(result?.[1].sequenceStep, 3);
});

test("rejects malformed, unordered, or overlong generated follow-ups", () => {
  assert.equal(parseGeneratedFollowUps({ followUps: [] }), null);
  assert.equal(parseGeneratedFollowUps({ followUps: [
    { sequenceStep: 3, subject: "Wrong step", body: "Text" },
    { sequenceStep: 2, subject: "Wrong step", body: "Text" },
  ] }), null);
  assert.equal(parseGeneratedFollowUps({ followUps: [
    { sequenceStep: 2, subject: "Long", body: Array.from({ length: 60 }, () => "word").join(" ") },
    { sequenceStep: 3, subject: "Short", body: "Text" },
  ] }), null);
});

test("computes the follow-up anchor delay and rejects missing anchors", () => {
  assert.equal(
    getFollowUpNotBefore(new Date("2026-12-01T10:00:00.000Z"), 4)?.toISOString(),
    "2026-12-05T10:00:00.000Z",
  );
  assert.equal(getFollowUpNotBefore(null, 9), null);
});

test("keeps a follow-up at or after its delayed anchor while honoring the send window", () => {
  const notBefore = getFollowUpNotBefore(new Date("2026-12-07T10:17:00.000Z"), 4);
  assert.ok(notBefore);
  const scheduledAt = getNextDraftSchedule({
    now: notBefore,
    activityTimes: [],
    allowedDays: [1, 2, 3, 4, 5],
    startHour: 9,
    endHour: 17,
    dailyCap: 20,
    timeZone: "UTC",
  });

  assert.ok(scheduledAt >= notBefore);
  assert.equal(scheduledAt.toISOString(), "2026-12-11T10:20:00.000Z");
});

test("dispatch requires the parent email to be sent and resolves a sequence root", () => {
  assert.equal(isFollowUpParentDispatchable("SENT"), true);
  assert.equal(isFollowUpParentDispatchable("REPLIED"), false);
  assert.equal(isFollowUpParentDispatchable("CANCELLED"), false);
  assert.equal(getSequenceRootDraftId({ id: "root", sequenceStep: 1, parentDraftId: null }), "root");
  assert.equal(getSequenceRootDraftId({ id: "followup", sequenceStep: 2, parentDraftId: "root" }), "root");
});