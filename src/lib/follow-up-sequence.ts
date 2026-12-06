export const followUpSteps = [
  { sequenceStep: 2, delayDays: 4, label: "Follow-up #1 · Day +4" },
  { sequenceStep: 3, delayDays: 9, label: "Follow-up #2 · Day +9" },
] as const;

export type FollowUpContent = {
  sequenceStep: 2 | 3;
  subject: string;
  body: string;
};

function wordCount(value: string) {
  return value.trim().split(/\s+/).filter(Boolean).length;
}

export function parseGeneratedFollowUps(value: unknown): FollowUpContent[] | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  const followUps = (value as Record<string, unknown>).followUps;
  if (!Array.isArray(followUps) || followUps.length !== followUpSteps.length) return null;

  const parsed: FollowUpContent[] = [];

  for (const [index, item] of followUps.entries()) {
    if (!item || typeof item !== "object" || Array.isArray(item)) return null;
    const record = item as Record<string, unknown>;
    const expectedStep = followUpSteps[index].sequenceStep;
    const subject = typeof record.subject === "string" ? record.subject.trim() : "";
    const body = typeof record.body === "string" ? record.body.trim() : "";

    if (record.sequenceStep !== expectedStep || !subject || subject.length > 200 || !body ||
      body.length > 20_000 || wordCount(subject) + wordCount(body) >= 60) {
      return null;
    }

    parsed.push({ sequenceStep: expectedStep, subject, body });
  }

  return parsed;
}

export function getFollowUpNotBefore(anchor: Date | null, delayDays: number | null) {
  if (!anchor || !Number.isFinite(anchor.getTime()) || !Number.isInteger(delayDays) || !delayDays || delayDays < 1) {
    return null;
  }

  return new Date(anchor.getTime() + delayDays * 24 * 60 * 60 * 1000);
}

export function isFollowUpParentDispatchable(parentStatus: string | null) {
  return parentStatus === "SENT";
}

export function getSequenceRootDraftId(draft: { id: string; sequenceStep: number; parentDraftId: string | null }) {
  return draft.sequenceStep > 1 && draft.parentDraftId ? draft.parentDraftId : draft.id;
}