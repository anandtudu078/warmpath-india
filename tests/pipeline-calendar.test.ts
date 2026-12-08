import assert from "node:assert/strict";
import test from "node:test";
import { createGoogleCalendarUrl, createIcsCalendarEvent } from "../src/lib/calendar-links";
import { deduplicatePipelineDrafts } from "../src/lib/pipeline";
import { mergePipelineDrafts, parsePipelineSnapshot, updatePipelineSnapshot } from "../src/lib/pipeline-local-storage";

const event = {
  id: "draft-123",
  title: "Coffee chat with Asha Rao",
  details: "Discuss shared interests, including fintech & investing.",
  startAt: "2026-12-10T09:00:00.000Z",
};

test("creates an encoded Google Calendar template link with a 30-minute event", () => {
  const url = new URL(createGoogleCalendarUrl(event));

  assert.equal(url.origin + url.pathname, "https://calendar.google.com/calendar/render");
  assert.equal(url.searchParams.get("action"), "TEMPLATE");
  assert.equal(url.searchParams.get("text"), event.title);
  assert.equal(url.searchParams.get("details"), event.details);
  assert.equal(url.searchParams.get("dates"), "20261210T090000Z/20261210T093000Z");
});

test("creates a valid ICS event and escapes text fields", () => {
  const ics = createIcsCalendarEvent({
    ...event,
    title: "Coffee; chat, with Asha",
    details: "Line one\nLine two\\final",
  }, new Date("2026-12-06T00:00:00.000Z"));

  assert.match(ics, /BEGIN:VCALENDAR\r\n/);
  assert.match(ics, /DTSTART:20261210T090000Z\r\n/);
  assert.match(ics, /DTEND:20261210T093000Z\r\n/);
  assert.match(ics, /SUMMARY:Coffee\\; chat\\, with Asha\r\n/);
  assert.match(ics, /DESCRIPTION:Line one\\nLine two\\\\final\r\n/);
  assert.match(ics, /END:VCALENDAR\r\n$/);
});

test("rejects invalid event dates or durations", () => {
  assert.throws(() => createGoogleCalendarUrl({ ...event, startAt: "not-a-date" }), RangeError);
  assert.throws(() => createIcsCalendarEvent({ ...event, durationMinutes: 0 }), RangeError);
});

test("pipeline cards deduplicate by contact ID or normalized email and retain the newest draft", () => {
  const drafts = [
    { id: "latest", status: "REPLIED", contact: { id: "contact-1", email: "Aditi@Example.com " } },
    { id: "same-email", status: "SENT", contact: { id: "contact-2", email: "aditi@example.com" } },
    { id: "same-id", status: "SCHEDULED", contact: { id: "contact-1", email: "other@example.com" } },
    { id: "other", status: "SENT", contact: { id: "contact-3", email: "other@example.com" } },
  ];

  assert.deepEqual(deduplicatePipelineDrafts(drafts).map(({ id }) => id), ["latest"]);
});

test("pipeline snapshots preserve offline status and meeting-note updates across reloads", () => {
  const draft = {
    id: "draft-1",
    subject: "A short introduction",
    matchReason: "Shared fintech interests",
    status: "SENT" as const,
    scheduledAt: null,
    sentAt: event.startAt,
    contact: { id: "contact-1", email: "builder@example.org", name: "Asha Rao", role: "Founder", company: "Example", location: "Bengaluru" },
    meetingNote: null,
  };
  const initial = parsePipelineSnapshot({ drafts: [draft], pendingUpdates: {} });
  const pending = updatePipelineSnapshot(initial, [], "draft-1", {
    status: "REPLIED",
    meetingNote: { title: "First chat", notes: "Discuss product focus", meetingAt: event.startAt },
  }, true);
  const afterReload = parsePipelineSnapshot(JSON.parse(JSON.stringify(pending)));
  assert.ok(afterReload);
  const offline = mergePipelineDrafts([], afterReload, false);
  assert.equal(offline[0].status, "REPLIED");
  assert.equal(offline[0].meetingNote?.title, "First chat");
});

test("fresh server pipeline data remains authoritative except for pending local changes", () => {
  const cached = {
    id: "draft-1",
    subject: "Old subject",
    matchReason: "Shared fintech interests",
    status: "SENT" as const,
    scheduledAt: null,
    sentAt: event.startAt,
    contact: { id: "contact-1", email: "builder@example.org", name: "Asha Rao", role: "Founder", company: "Example", location: "Bengaluru" },
    meetingNote: null,
  };
  const fresh = { ...cached, subject: "Fresh subject" };
  const snapshot = updatePipelineSnapshot(parsePipelineSnapshot({ drafts: [cached], pendingUpdates: {} }), [], "draft-1", { status: "REPLIED" }, true);
  const merged = mergePipelineDrafts([fresh], snapshot, true);
  assert.equal(merged[0].subject, "Fresh subject");
  assert.equal(merged[0].status, "REPLIED");
});