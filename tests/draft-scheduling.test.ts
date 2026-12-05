import assert from "node:assert/strict";
import test from "node:test";
import { getNextDraftSchedule } from "../src/lib/draft-scheduling";

const weekdayWindow = {
  allowedDays: [1, 2, 3, 4, 5],
  startHour: 9,
  endHour: 17,
  dailyCap: 20,
  timeZone: "UTC",
};

test("chooses a slot inside the next allowed local-time window", () => {
  const scheduledAt = getNextDraftSchedule({
    ...weekdayWindow,
    now: new Date("2026-12-05T12:00:00.000Z"),
    activityTimes: [],
  });

  assert.equal(scheduledAt.toISOString(), "2026-12-07T09:00:00.000Z");
});

test("spaces drafts by five minutes and respects the daily send cap", () => {
  const nextAfterOne = getNextDraftSchedule({
    ...weekdayWindow,
    now: new Date("2026-12-07T09:00:00.000Z"),
    activityTimes: [new Date("2026-12-07T09:00:00.000Z")],
  });
  const nextDayAtCap = getNextDraftSchedule({
    ...weekdayWindow,
    dailyCap: 1,
    now: new Date("2026-12-07T09:00:00.000Z"),
    activityTimes: [new Date("2026-12-07T09:00:00.000Z")],
  });

  assert.equal(nextAfterOne.toISOString(), "2026-12-07T09:05:00.000Z");
  assert.equal(nextDayAtCap.toISOString(), "2026-12-08T09:00:00.000Z");
});

test("uses the requested timezone when calculating the sending window", () => {
  const scheduledAt = getNextDraftSchedule({
    ...weekdayWindow,
    timeZone: "Asia/Kolkata",
    now: new Date("2026-12-07T03:30:00.000Z"),
    activityTimes: [],
  });

  assert.equal(scheduledAt.toISOString(), "2026-12-07T03:30:00.000Z");
});