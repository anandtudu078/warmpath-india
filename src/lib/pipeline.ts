export type PipelineContactIdentity = {
  id: string;
  email: string;
};

export type PipelineStatus = "SCHEDULED" | "SENT" | "REPLIED" | "MEETING_BOOKED";

export type PipelineMeetingNote = {
  title: string | null;
  notes: string;
  meetingAt: string;
};

export type PipelineDraft = {
  id: string;
  subject: string;
  matchReason: string;
  status: PipelineStatus;
  scheduledAt: string | null;
  sentAt: string | null;
  contact: PipelineContactIdentity & {
    name: string;
    role: string;
    company: string;
    location: string;
  };
  meetingNote: PipelineMeetingNote | null;
};

export type PipelineDraftPatch = {
  status?: PipelineStatus;
  scheduledAt?: string | null;
  sentAt?: string | null;
  meetingNote?: PipelineMeetingNote | null;
};

export function deduplicatePipelineDrafts<T extends { contact: PipelineContactIdentity }>(drafts: T[]): T[] {
  const seen = new Set<string>();

  return drafts.filter((draft) => {
    const contactId = draft.contact.id.trim();
    const email = draft.contact.email.trim().toLowerCase();
    const keys = [contactId ? `id:${contactId}` : "", email ? `email:${email}` : ""].filter(Boolean);
    const duplicate = keys.some((key) => seen.has(key));
    keys.forEach((key) => seen.add(key));
    return !duplicate;
  });
}