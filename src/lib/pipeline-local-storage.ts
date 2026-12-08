import type { PipelineDraft, PipelineDraftPatch, PipelineStatus } from "@/lib/pipeline";

const PIPELINE_STORAGE_PREFIX = "warmpath-pipeline:";
const pipelineStatuses: PipelineStatus[] = ["SCHEDULED", "SENT", "REPLIED", "MEETING_BOOKED"];

export type PipelineLocalSnapshot = {
  drafts: PipelineDraft[];
  pendingUpdates: Record<string, PipelineDraftPatch>;
};

export function pipelineStorageKey(userId: string) {
  return `${PIPELINE_STORAGE_PREFIX}${userId}`;
}

function parseMeetingNote(value: unknown): PipelineDraft["meetingNote"] | undefined {
  if (value === null) return null;
  if (!value || typeof value !== "object" || Array.isArray(value)) return undefined;
  const record = value as Record<string, unknown>;
  if (!(record.title === null || typeof record.title === "string") || typeof record.notes !== "string" || typeof record.meetingAt !== "string") {
    return undefined;
  }
  return { title: record.title as string | null, notes: record.notes, meetingAt: record.meetingAt };
}

function parsePipelineDraft(value: unknown): PipelineDraft | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  const record = value as Record<string, unknown>;
  const contactValue = record.contact;
  if (!contactValue || typeof contactValue !== "object" || Array.isArray(contactValue)) return null;
  const contact = contactValue as Record<string, unknown>;
  const note = record.meetingNote === null ? null : parseMeetingNote(record.meetingNote);
  if (typeof record.id !== "string" || typeof record.subject !== "string" || typeof record.matchReason !== "string" ||
    typeof record.status !== "string" || !pipelineStatuses.includes(record.status as PipelineStatus) ||
    !(record.scheduledAt === null || typeof record.scheduledAt === "string") ||
    !(record.sentAt === null || typeof record.sentAt === "string") ||
    typeof contact.id !== "string" || typeof contact.name !== "string" || typeof contact.email !== "string" ||
    typeof contact.role !== "string" || typeof contact.company !== "string" || typeof contact.location !== "string" ||
    (record.meetingNote !== null && note === undefined)) {
    return null;
  }

  return {
    id: record.id,
    subject: record.subject,
    matchReason: record.matchReason,
    status: record.status as PipelineStatus,
    scheduledAt: record.scheduledAt as string | null,
    sentAt: record.sentAt as string | null,
    contact: {
      id: contact.id,
      name: contact.name,
      email: contact.email,
      role: contact.role,
      company: contact.company,
      location: contact.location,
    },
    meetingNote: note ?? null,
  };
}

function parsePipelinePatch(value: unknown): PipelineDraftPatch | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  const record = value as Record<string, unknown>;
  const patch: PipelineDraftPatch = {};
  if (typeof record.status === "string" && pipelineStatuses.includes(record.status as PipelineStatus)) {
    patch.status = record.status as PipelineStatus;
  }
  if (record.scheduledAt === null || typeof record.scheduledAt === "string") patch.scheduledAt = record.scheduledAt;
  if (record.sentAt === null || typeof record.sentAt === "string") patch.sentAt = record.sentAt;
  if (record.meetingNote === null) patch.meetingNote = null;
  else if (record.meetingNote !== undefined) {
    const note = parseMeetingNote(record.meetingNote);
    if (note) patch.meetingNote = note;
  }
  return Object.keys(patch).length ? patch : null;
}

export function parsePipelineSnapshot(value: unknown): PipelineLocalSnapshot | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  const record = value as Record<string, unknown>;
  if (!Array.isArray(record.drafts) || !record.pendingUpdates || typeof record.pendingUpdates !== "object" || Array.isArray(record.pendingUpdates)) {
    return null;
  }
  const drafts = record.drafts.slice(0, 1_000).map(parsePipelineDraft).filter((draft): draft is PipelineDraft => Boolean(draft));
  const pendingUpdates: Record<string, PipelineDraftPatch> = {};
  for (const [id, value] of Object.entries(record.pendingUpdates as Record<string, unknown>).slice(0, 1_000)) {
    const patch = parsePipelinePatch(value);
    if (patch) pendingUpdates[id] = patch;
  }
  return { drafts, pendingUpdates };
}

export function parsePipelineSnapshotValue(value: string | null) {
  if (!value) return null;
  try {
    return parsePipelineSnapshot(JSON.parse(value));
  } catch {
    return null;
  }
}

export function mergePipelineDraftPatch(draft: PipelineDraft, patch?: PipelineDraftPatch): PipelineDraft {
  if (!patch) return draft;
  return {
    ...draft,
    ...patch,
    meetingNote: patch.meetingNote === undefined ? draft.meetingNote : patch.meetingNote,
  };
}

export function mergePipelineDrafts(
  serverDrafts: PipelineDraft[],
  snapshot: PipelineLocalSnapshot | null,
  databaseAvailable: boolean,
): PipelineDraft[] {
  const baseDrafts = databaseAvailable || !snapshot?.drafts.length ? serverDrafts : snapshot.drafts;
  return baseDrafts.map((draft) => mergePipelineDraftPatch(draft, snapshot?.pendingUpdates[draft.id]));
}

export function updatePipelineSnapshot(
  snapshot: PipelineLocalSnapshot | null,
  fallbackDrafts: PipelineDraft[],
  draftId: string,
  patch: PipelineDraftPatch,
  pending: boolean,
): PipelineLocalSnapshot {
  const current = snapshot ?? { drafts: fallbackDrafts, pendingUpdates: {} };
  const drafts = current.drafts.length ? current.drafts : fallbackDrafts;
  const updatedDrafts = drafts.map((draft) => draft.id === draftId ? mergePipelineDraftPatch(draft, patch) : draft);
  const pendingUpdates = { ...current.pendingUpdates };
  if (pending) {
    pendingUpdates[draftId] = { ...pendingUpdates[draftId], ...patch };
  } else {
    delete pendingUpdates[draftId];
  }
  return { drafts: updatedDrafts, pendingUpdates };
}

export function readPipelineSnapshotValue(key: string) {
  if (typeof window === "undefined") return null;
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
}

export function subscribeToPipelineSnapshot(key: string, callback: () => void) {
  if (typeof window === "undefined") return () => {};
  const onStorage = (event: StorageEvent) => {
    if (event.key === key || event.key === null) callback();
  };
  const onLocalUpdate = (event: Event) => {
    if ((event as CustomEvent<{ key?: string }>).detail?.key === key) callback();
  };
  window.addEventListener("storage", onStorage);
  window.addEventListener("warmpath-pipeline-updated", onLocalUpdate);
  return () => {
    window.removeEventListener("storage", onStorage);
    window.removeEventListener("warmpath-pipeline-updated", onLocalUpdate);
  };
}

export function writePipelineSnapshot(key: string, snapshot: PipelineLocalSnapshot) {
  if (typeof window === "undefined") return false;
  try {
    window.localStorage.setItem(key, JSON.stringify(snapshot));
    window.dispatchEvent(new CustomEvent("warmpath-pipeline-updated", { detail: { key } }));
    return true;
  } catch {
    return false;
  }
}