type ZonedParts = {
  year: number;
  month: number;
  day: number;
  hour: number;
  minute: number;
  weekday: number;
};

export type DraftScheduleOptions = {
  now: Date;
  activityTimes: Date[];
  allowedDays: number[];
  startHour: number;
  endHour: number;
  dailyCap: number;
  timeZone: string;
};

const weekdayNumbers: Record<string, number> = {
  Sun: 0,
  Mon: 1,
  Tue: 2,
  Wed: 3,
  Thu: 4,
  Fri: 5,
  Sat: 6,
};
const spacingMs = 5 * 60 * 1000;

function getZonedParts(date: Date, timeZone: string): ZonedParts {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
    weekday: "short",
  }).formatToParts(date);
  const values = Object.fromEntries(parts.map(({ type, value }) => [type, value]));

  return {
    year: Number(values.year),
    month: Number(values.month),
    day: Number(values.day),
    hour: Number(values.hour),
    minute: Number(values.minute),
    weekday: weekdayNumbers[values.weekday],
  };
}

function sameDay(left: ZonedParts, right: ZonedParts) {
  return left.year === right.year && left.month === right.month && left.day === right.day;
}

function localTimeToDate(parts: ZonedParts, hour: number, timeZone: string) {
  const desired = Date.UTC(parts.year, parts.month - 1, parts.day, hour);
  let timestamp = desired;

  for (let attempt = 0; attempt < 4; attempt += 1) {
    const actual = getZonedParts(new Date(timestamp), timeZone);
    const actualAsUtc = Date.UTC(actual.year, actual.month - 1, actual.day, actual.hour, actual.minute);
    const correction = desired - actualAsUtc;

    if (correction === 0) {
      break;
    }
    timestamp += correction;
  }

  const result = new Date(timestamp);
  const actual = getZonedParts(result, timeZone);

  return sameDay(actual, parts) && actual.hour === hour && actual.minute === 0 ? result : null;
}

export function getNextDraftSchedule(options: DraftScheduleOptions) {
  const { now, activityTimes, allowedDays, startHour, endHour, dailyCap, timeZone } = options;

  if (!Number.isFinite(now.getTime()) || allowedDays.length === 0 ||
    allowedDays.some((day) => !Number.isInteger(day) || day < 0 || day > 6) ||
    !Number.isInteger(startHour) || startHour < 0 || startHour > 23 ||
    !Number.isInteger(endHour) || endHour < 1 || endHour > 24 || startHour >= endHour ||
    !Number.isInteger(dailyCap) || dailyCap < 1 || dailyCap > 50) {
    throw new RangeError("The sending window settings are invalid.");
  }

  new Intl.DateTimeFormat("en-US", { timeZone }).format(now);

  const currentLocalDay = getZonedParts(now, timeZone);
  const allowed = new Set(allowedDays);

  for (let offset = 0; offset < 60; offset += 1) {
    const calendarDay = new Date(Date.UTC(
      currentLocalDay.year,
      currentLocalDay.month - 1,
      currentLocalDay.day + offset,
    ));
    const day = getZonedParts(calendarDay, "UTC");

    if (!allowed.has(day.weekday)) {
      continue;
    }

    const dayActivities = activityTimes.filter((activity) => sameDay(
      getZonedParts(activity, timeZone),
      day,
    ));

    if (dayActivities.length >= dailyCap) {
      continue;
    }

    const windowStart = localTimeToDate(day, startHour, timeZone);
    const windowEnd = endHour === 24
      ? localTimeToDate(getZonedParts(new Date(Date.UTC(day.year, day.month - 1, day.day + 1)), "UTC"), 0, timeZone)
      : localTimeToDate(day, endHour, timeZone);

    if (!windowStart || !windowEnd) {
      continue;
    }

    const lastActivity = dayActivities.reduce<Date | null>(
      (latest, activity) => !latest || activity > latest ? activity : latest,
      null,
    );
    const earliest = Math.max(
      windowStart.getTime(),
      now.getTime(),
      lastActivity ? lastActivity.getTime() + spacingMs : 0,
    );
    const candidate = new Date(Math.ceil(earliest / spacingMs) * spacingMs);
    const candidateLocal = getZonedParts(candidate, timeZone);

    if (candidate < windowEnd && sameDay(candidateLocal, day) &&
      candidateLocal.hour >= startHour && candidateLocal.hour < endHour) {
      return candidate;
    }
  }

  throw new Error("No sending slot is available in the next 60 days for those settings.");
}