export const DEFAULT_DAILY_LIVE_SEND_LIMIT = 25;
export const DEFAULT_LIVE_SEND_SPACING_MS = 2 * 60 * 1000;

export function startOfUtcDay(now: Date) {
  return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
}

export function nextUtcMidnight(now: Date) {
  return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() + 1));
}

export type LiveSendCapacityInput = {
  sentToday: number;
  lastSentAt: Date | null;
  now: Date;
  dailyLimit?: number;
  minSpacingMs?: number;
};

export type LiveSendCapacity =
  | { allowed: true }
  | { allowed: false; reason: string; retryAt: Date | null };

function positiveInteger(value: number | undefined, fallback: number) {
  if (typeof value !== "number" || !Number.isFinite(value) || value < 1) return fallback;
  return Math.floor(value);
}

export function checkLiveSendCapacity({
  sentToday,
  lastSentAt,
  now,
  dailyLimit = DEFAULT_DAILY_LIVE_SEND_LIMIT,
  minSpacingMs = DEFAULT_LIVE_SEND_SPACING_MS,
}: LiveSendCapacityInput): LiveSendCapacity {
  const limit = positiveInteger(dailyLimit, DEFAULT_DAILY_LIVE_SEND_LIMIT);
  const spacing = Math.max(0, minSpacingMs);

  if (sentToday >= limit) {
    return {
      allowed: false,
      reason: `You have reached the daily live-send limit of ${limit}. Test sends and scheduling still work.`,
      retryAt: nextUtcMidnight(now),
    };
  }

  if (lastSentAt && Number.isFinite(lastSentAt.getTime()) && spacing > 0) {
    const elapsed = now.getTime() - lastSentAt.getTime();
    if (elapsed < spacing) {
      return {
        allowed: false,
        reason: "Live emails need a short pause between sends to protect deliverability. Try again shortly.",
        retryAt: new Date(lastSentAt.getTime() + spacing),
      };
    }
  }

  return { allowed: true };
}
