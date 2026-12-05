export type CalendarEventInput = {
  id: string;
  title: string;
  details: string;
  startAt: string;
  durationMinutes?: number;
};

function getEventTimes(input: CalendarEventInput) {
  const start = new Date(input.startAt);
  const durationMinutes = input.durationMinutes ?? 30;

  if (!Number.isFinite(start.getTime()) || !Number.isInteger(durationMinutes) || durationMinutes < 1) {
    throw new RangeError("A valid start time and positive whole-minute duration are required.");
  }

  const end = new Date(start.getTime() + durationMinutes * 60_000);
  const formatUtc = (date: Date) => date.toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");

  return { start, end, startUtc: formatUtc(start), endUtc: formatUtc(end) };
}

export function createGoogleCalendarUrl(input: CalendarEventInput) {
  const { startUtc, endUtc } = getEventTimes(input);
  const parameters = new URLSearchParams({
    action: "TEMPLATE",
    text: input.title,
    details: input.details,
    dates: `${startUtc}/${endUtc}`,
  });

  return `https://calendar.google.com/calendar/render?${parameters.toString()}`;
}

function escapeIcsText(value: string) {
  return value
    .replace(/\\/g, "\\\\")
    .replace(/;/g, "\\;")
    .replace(/,/g, "\\,")
    .replace(/\r\n|\r|\n/g, "\\n");
}

export function createIcsCalendarEvent(input: CalendarEventInput, now = new Date()) {
  const { startUtc, endUtc } = getEventTimes(input);
  const stamp = now.toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");
  const lines = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//WarmPath India//Coffee Chat//EN",
    "CALSCALE:GREGORIAN",
    "BEGIN:VEVENT",
    `UID:${input.id}@warmpath-india`,
    `DTSTAMP:${stamp}`,
    `DTSTART:${startUtc}`,
    `DTEND:${endUtc}`,
    `SUMMARY:${escapeIcsText(input.title)}`,
    `DESCRIPTION:${escapeIcsText(input.details)}`,
    "END:VEVENT",
    "END:VCALENDAR",
  ];

  return `${lines.join("\r\n")}\r\n`;
}