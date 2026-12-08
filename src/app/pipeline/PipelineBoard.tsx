"use client";

import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { useRouter } from "next/navigation";
import { CalendarDays, Check, Clock3, Download, MessageCircle, RefreshCw, Save, X } from "lucide-react";
import { createGoogleCalendarUrl, createIcsCalendarEvent } from "@/lib/calendar-links";
import { deduplicatePipelineDrafts, type PipelineDraft, type PipelineDraftPatch, type PipelineStatus } from "@/lib/pipeline";
import {
  mergePipelineDrafts,
  parsePipelineSnapshotValue,
  readPipelineSnapshotValue,
  subscribeToPipelineSnapshot,
  updatePipelineSnapshot,
  writePipelineSnapshot,
} from "@/lib/pipeline-local-storage";

const stages: { status: PipelineStatus; title: string; description: string }[] = [
  { status: "SCHEDULED", title: "Scheduled", description: "Ready to go out" },
  { status: "SENT", title: "Sent", description: "Waiting for a reply" },
  { status: "REPLIED", title: "Replied", description: "A conversation has started" },
  { status: "MEETING_BOOKED", title: "Meeting Booked", description: "Make the most of your chat" },
];

const subscribeToMount = () => () => {};
const getMountedSnapshot = () => true;
const getServerMountedSnapshot = () => false;

function toLocalDateTimeValue(value: string | null) {
  const date = value ? new Date(value) : new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);
  const pad = (part: number) => String(part).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

function formatDate(value: string | null, mounted: boolean) {
  if (!value) return null;
  return new Intl.DateTimeFormat(mounted ? undefined : "en-US", {
    dateStyle: "medium",
    timeStyle: "short",
    ...(mounted ? {} : { timeZone: "UTC" }),
  }).format(new Date(value));
}

function PipelineCard({ draft, detailsOpen, onOpenDetails, onCloseDetails, calendarEnabled, onUpdatePipeline }: {
  draft: PipelineDraft;
  detailsOpen: boolean;
  onOpenDetails: (draftId: string) => void;
  onCloseDetails: () => void;
  calendarEnabled: boolean;
  onUpdatePipeline: (draftId: string, payload: Record<string, unknown>, patch: PipelineDraftPatch) => Promise<{ error?: string; savedLocally?: boolean }>;
}) {
  const mounted = useSyncExternalStore(subscribeToMount, getMountedSnapshot, getServerMountedSnapshot);
  const [title, setTitle] = useState(draft.meetingNote?.title ?? "");
  const [notes, setNotes] = useState(draft.meetingNote?.notes ?? "");
  const [meetingAt, setMeetingAt] = useState("");
  const [isSaving, setIsSaving] = useState(false);
  const [isUpdating, setIsUpdating] = useState(false);
  const [pendingStatus, setPendingStatus] = useState<PipelineStatus | null>(null);
  const [message, setMessage] = useState("");

  const calendarEvent = () => {
    const dateTimeValue = meetingAt || toLocalDateTimeValue(draft.meetingNote?.meetingAt ?? null);
    const start = new Date(dateTimeValue);
    if (!Number.isFinite(start.getTime())) {
      return null;
    }

    return {
      id: draft.id,
      title: title.trim() || `Coffee chat with ${draft.contact.name}`,
      details: [
        `WarmPath India coffee chat with ${draft.contact.name} (${draft.contact.role} at ${draft.contact.company}).`,
        `Contact: ${draft.contact.email}`,
        `Shared context: ${draft.matchReason}`,
        notes.trim() ? `Meeting notes: ${notes.trim()}` : "",
      ].filter(Boolean).join("\n"),
      startAt: start.toISOString(),
    };
  };

  const updatePipeline = async (status?: PipelineStatus) => {
    const event = status ? null : calendarEvent();
    if (!status && !event) {
      setMessage("Choose a valid date and time for your coffee chat.");
      return;
    }

    setIsUpdating(true);
    setPendingStatus(status ?? null);
    setMessage(status
      ? `Moving to ${stages.find((stage) => stage.status === status)?.title ?? "updated stage"}…`
      : "Saving meeting note…");
    try {
      const patch: PipelineDraftPatch = status ? {
        status,
        scheduledAt: status === "SCHEDULED" ? draft.scheduledAt : null,
        sentAt: status === "SCHEDULED" ? null : draft.sentAt ?? new Date().toISOString(),
      } : {
        meetingNote: { title: title.trim() || null, notes, meetingAt: event?.startAt ?? "" },
      };
      const result = await onUpdatePipeline(draft.id, status ? { status } : { meetingNote: patch.meetingNote }, patch);
      if (result.error) {
        setMessage(result.error);
      } else {
        const action = status
          ? `Moved to ${stages.find((stage) => stage.status === status)?.title ?? "updated stage"}.`
          : "Meeting note saved.";
        setMessage(result.savedLocally ? `${action} Saved on this device; it will sync when the database is available.` : action);
      }
    } catch {
      setMessage("The pipeline update could not be saved. Please try again.");
    } finally {
      setIsUpdating(false);
      setPendingStatus(null);
    }
  };

  const saveMeetingNote = async () => {
    setIsSaving(true);
    await updatePipeline();
    setIsSaving(false);
  };

  const downloadCalendarEvent = () => {
    const event = calendarEvent();
    if (!event) {
      setMessage("Choose a valid date and time for your coffee chat.");
      return;
    }

    const file = new Blob([createIcsCalendarEvent(event)], { type: "text/calendar;charset=utf-8" });
    const objectUrl = URL.createObjectURL(file);
    const link = document.createElement("a");
    link.href = objectUrl;
    link.download = `warmpath-coffee-chat-${draft.id}.ics`;
    link.click();
    window.setTimeout(() => URL.revokeObjectURL(objectUrl), 1000);
  };

  const openGoogleCalendar = () => {
    const event = calendarEvent();
    if (!event) {
      setMessage("Choose a valid date and time for your coffee chat.");
      return;
    }

    window.open(createGoogleCalendarUrl(event), "_blank", "noopener,noreferrer");
  };
  const activityDate = draft.status === "SCHEDULED" ? draft.scheduledAt : draft.sentAt;
  const activeStage = stages.findIndex((stage) => stage.status === draft.status);

  return (
    <article className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
      <div className="flex items-start justify-between gap-3">
        <button type="button" onClick={() => onOpenDetails(draft.id)} className="min-w-0 text-left">
          <span className="block truncate text-lg font-semibold text-slate-950 transition hover:text-emerald-900">{draft.contact.name}</span>
          <span className="mt-1 block text-sm text-slate-600">{draft.contact.role} · {draft.contact.company}</span>
          <span className="mt-1 block truncate text-xs text-slate-500">{draft.contact.email} · {draft.contact.location}</span>
        </button>
        {activityDate && <time dateTime={activityDate} suppressHydrationWarning className="inline-flex shrink-0 items-center gap-1 text-xs text-slate-500"><Clock3 size={13} />{formatDate(activityDate, mounted)}</time>}
      </div>

      <div className="mt-5 grid grid-cols-2 gap-1 lg:grid-cols-4" role="group" aria-label={`${draft.contact.name} relationship journey`} aria-busy={isUpdating}>
        {stages.map((stage, index) => {
          const current = index === activeStage;
          const completed = index < activeStage;
          return (
            <button key={stage.status} type="button" onClick={() => void updatePipeline(stage.status)} disabled={isUpdating || isSaving} aria-current={current ? "step" : undefined} aria-busy={pendingStatus === stage.status} aria-label={`Move ${draft.contact.name} to ${stage.title}`} className="group flex min-w-0 flex-col items-center gap-2 rounded-xl px-1 py-2 text-center disabled:cursor-wait disabled:opacity-60">
              <span className={`grid h-8 w-8 place-items-center rounded-full border-2 text-xs font-bold transition ${current ? "border-emerald-800 bg-emerald-900 text-white shadow-md shadow-emerald-900/15" : completed ? "border-emerald-800 bg-emerald-100 text-emerald-900" : "border-slate-200 bg-white text-slate-400 group-hover:border-emerald-700"}`}>
                {completed ? <Check size={14} /> : index + 1}
              </span>
              <span className={`text-[10px] font-semibold leading-tight sm:text-xs ${current ? "text-emerald-900" : "text-slate-500"}`}>{pendingStatus === stage.status ? "Updating…" : stage.title}</span>
            </button>
          );
        })}
      </div>

      <div className="mt-3 flex flex-col items-start gap-3 border-t border-slate-100 pt-3 sm:flex-row sm:items-center sm:justify-between">
        <p className="line-clamp-2 text-xs leading-5 text-slate-500">{draft.matchReason}</p>
        <button type="button" onClick={() => onOpenDetails(draft.id)} className="shrink-0 rounded-full bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-700 transition hover:bg-emerald-50 hover:text-emerald-900">Details & notes</button>
      </div>
      {message && <p role="status" aria-live="polite" className="mt-3 text-xs text-slate-600">{message}</p>}

      {detailsOpen && (
        <div className="fixed inset-0 z-50 grid place-items-center overflow-y-auto bg-slate-950/45 p-4" role="presentation" onMouseDown={(event) => { event.stopPropagation(); if (event.target === event.currentTarget) onCloseDetails(); }}>
          <section role="dialog" aria-modal="true" aria-labelledby={`pipeline-details-${draft.id}`} onMouseDown={(event) => event.stopPropagation()} onClick={(event) => event.stopPropagation()} className="my-6 w-full max-w-xl rounded-3xl border border-slate-200 bg-white p-6 shadow-2xl sm:p-8">
            <div className="flex items-start justify-between gap-4">
              <div className="min-w-0">
                <p className="text-xs font-semibold uppercase tracking-[0.16em] text-emerald-800">Relationship notes</p>
                <h3 id={`pipeline-details-${draft.id}`} className="mt-2 text-xl font-semibold text-slate-950">{draft.contact.name}</h3>
                <p className="mt-1 text-sm text-slate-500">{draft.contact.role} · {draft.contact.company}</p>
              </div>
              <button type="button" onClick={onCloseDetails} aria-label="Close contact details" className="grid h-9 w-9 shrink-0 place-items-center rounded-full text-slate-500 transition hover:bg-slate-100"><X size={18} /></button>
            </div>
            <div className="mt-5 rounded-xl bg-slate-50 p-4">
              <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Shared context · {draft.subject}</p>
              <p className="mt-2 text-sm leading-6 text-slate-700">{draft.matchReason}</p>
            </div>
            <div className="mt-5 border-t border-slate-100 pt-5">
              <div className="flex items-center gap-2 text-sm font-semibold text-slate-900"><MessageCircle size={16} className="text-emerald-800" />Meeting notes</div>
              <label className="mt-3 block text-xs font-medium text-slate-600">
                Meeting title
                <input value={title} onChange={(event) => setTitle(event.target.value)} maxLength={160} placeholder={`Coffee chat with ${draft.contact.name}`} className="mt-1.5 w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm text-slate-900 outline-none transition focus:border-emerald-700 focus:ring-2 focus:ring-emerald-100" />
              </label>
              <label className="mt-3 block text-xs font-medium text-slate-600">
                Date and time
                <input type="datetime-local" value={meetingAt} onFocus={() => { if (!meetingAt) setMeetingAt(toLocalDateTimeValue(draft.meetingNote?.meetingAt ?? null)); }} onChange={(event) => setMeetingAt(event.target.value)} className="mt-1.5 w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm text-slate-900 outline-none transition focus:border-emerald-700 focus:ring-2 focus:ring-emerald-100" />
              </label>
              <label className="mt-3 block text-xs font-medium text-slate-600">
                Notes for this contact
                <textarea value={notes} onChange={(event) => setNotes(event.target.value)} maxLength={10_000} rows={3} placeholder="What would you like to discuss or remember?" className="mt-1.5 w-full resize-y rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm leading-6 text-slate-900 outline-none transition focus:border-emerald-700 focus:ring-2 focus:ring-emerald-100" />
              </label>
              <button type="button" onClick={() => void saveMeetingNote()} disabled={isSaving || isUpdating} className="mt-3 inline-flex items-center gap-2 rounded-full border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-700 transition hover:border-emerald-800 hover:text-emerald-900 disabled:cursor-not-allowed disabled:opacity-60">
                {isSaving ? <Clock3 size={14} /> : <Save size={14} />} {isSaving ? "Saving…" : "Save meeting notes"}
              </button>
            </div>
            <div className="mt-5 flex flex-wrap gap-2 border-t border-slate-100 pt-5">
              {calendarEnabled ? <>
                <button type="button" onClick={openGoogleCalendar} className="inline-flex items-center gap-2 rounded-full border border-slate-200 px-4 py-2.5 text-xs font-semibold text-slate-700 transition hover:border-emerald-800 hover:text-emerald-900">
                  <CalendarDays size={14} /> Add to Google Calendar
                </button>
                <button type="button" onClick={downloadCalendarEvent} className="inline-flex items-center gap-2 rounded-full border border-slate-200 px-4 py-2.5 text-xs font-semibold text-slate-700 transition hover:border-emerald-800 hover:text-emerald-900">
                  <Download size={14} /> Download .ics
                </button>
              </> : <p className="text-xs text-slate-500">Calendar actions are disabled in Settings.</p>}
            </div>
            {message && <p role="status" aria-live="polite" className="mt-3 text-xs text-slate-600">{message}</p>}
          </section>
        </div>
      )}
    </article>
  );
}

function toPipelineApiPayload(patch: PipelineDraftPatch) {
  return {
    ...(patch.status ? { status: patch.status } : {}),
    ...(patch.meetingNote !== undefined ? { meetingNote: patch.meetingNote } : {}),
  };
}

export function PipelineBoard({ drafts, calendarEnabled = true, databaseAvailable = true, storageKey }: {
  drafts: PipelineDraft[];
  calendarEnabled?: boolean;
  databaseAvailable?: boolean;
  storageKey: string;
}) {
  const router = useRouter();
  const subscribeToPipeline = useCallback((callback: () => void) => subscribeToPipelineSnapshot(storageKey, callback), [storageKey]);
  const getPipelineSnapshot = useCallback(() => readPipelineSnapshotValue(storageKey), [storageKey]);
  const pipelineSnapshotValue = useSyncExternalStore(subscribeToPipeline, getPipelineSnapshot, () => null);
  const localSnapshot = useMemo(() => parsePipelineSnapshotValue(pipelineSnapshotValue), [pipelineSnapshotValue]);
  const uniqueDrafts = useMemo(
    () => deduplicatePipelineDrafts(mergePipelineDrafts(drafts, localSnapshot, databaseAvailable)),
    [databaseAvailable, drafts, localSnapshot],
  );
  const [activeDraftId, setActiveDraftId] = useState<string | null>(null);
  const [isSyncingReplies, setIsSyncingReplies] = useState(false);
  const [replySyncMessage, setReplySyncMessage] = useState("");
  const didRetryPendingUpdates = useRef(false);

  useEffect(() => {
    if (!databaseAvailable) return;
    const currentSnapshot = parsePipelineSnapshotValue(readPipelineSnapshotValue(storageKey));
    writePipelineSnapshot(storageKey, {
      drafts,
      pendingUpdates: currentSnapshot?.pendingUpdates ?? {},
    });
  }, [databaseAvailable, drafts, storageKey]);

  useEffect(() => {
    if (!databaseAvailable || !localSnapshot || didRetryPendingUpdates.current) return;
    didRetryPendingUpdates.current = true;
    for (const [draftId, patch] of Object.entries(localSnapshot.pendingUpdates)) {
      void fetch(`/api/pipeline/${draftId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(toPipelineApiPayload(patch)),
      }).then((response) => {
        if (!response.ok) return;
        const latestSnapshot = parsePipelineSnapshotValue(readPipelineSnapshotValue(storageKey)) ?? localSnapshot;
        writePipelineSnapshot(storageKey, updatePipelineSnapshot(latestSnapshot, drafts, draftId, patch, false));
        router.refresh();
      }).catch(() => undefined);
    }
  }, [databaseAvailable, drafts, localSnapshot, router, storageKey]);

  const updatePipeline = useCallback(async (
    draftId: string,
    payload: Record<string, unknown>,
    patch: PipelineDraftPatch,
  ): Promise<{ error?: string; savedLocally?: boolean }> => {
    const previousSnapshot = parsePipelineSnapshotValue(readPipelineSnapshotValue(storageKey));
    const optimisticSnapshot = updatePipelineSnapshot(previousSnapshot, drafts, draftId, patch, true);
    const localSaved = writePipelineSnapshot(storageKey, optimisticSnapshot);
    const pendingPatch = optimisticSnapshot.pendingUpdates[draftId] ?? patch;

    try {
      const response = await fetch(`/api/pipeline/${draftId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...toPipelineApiPayload(pendingPatch), ...payload }),
      });
      const result = await response.json().catch(() => null) as { error?: string } | null;
      if (response.ok) {
        const latestSnapshot = parsePipelineSnapshotValue(readPipelineSnapshotValue(storageKey)) ?? optimisticSnapshot;
        writePipelineSnapshot(storageKey, updatePipelineSnapshot(latestSnapshot, drafts, draftId, pendingPatch, false));
        router.refresh();
        return {};
      }
      if (response.status === 429 || response.status >= 500) {
        return localSaved
          ? { savedLocally: true }
          : { error: result?.error ?? "The database is unavailable and this browser could not save a local copy." };
      }

      writePipelineSnapshot(storageKey, previousSnapshot ?? { drafts, pendingUpdates: {} });
      return { error: result?.error ?? "The pipeline update could not be saved." };
    } catch {
      return localSaved
        ? { savedLocally: true }
        : { error: "The network is unavailable and this browser could not save a local copy." };
    }
  }, [drafts, router, storageKey]);

  async function checkForReplies() {
    setIsSyncingReplies(true);
    setReplySyncMessage("");
    try {
      const response = await fetch("/api/inbox/sync", { method: "POST", signal: AbortSignal.timeout(30_000) });
      const result = await response.json().catch(() => null) as
        { error?: string; checked?: number; replied?: number; cancelledFollowUps?: number; failed?: number } | null;
      if (!response.ok) {
        setReplySyncMessage(result?.error ?? "Replies could not be checked right now.");
        return;
      }
      const checked = result?.checked ?? 0;
      const replied = result?.replied ?? 0;
      const cancelled = result?.cancelledFollowUps ?? 0;
      const failed = result?.failed ?? 0;
      if (!checked) {
        setReplySyncMessage("No sent Gmail threads to check yet.");
      } else {
        setReplySyncMessage(
          `Checked ${checked} thread${checked === 1 ? "" : "s"}: ${replied} new repl${replied === 1 ? "y" : "ies"}` +
          `${cancelled ? `, ${cancelled} follow-up${cancelled === 1 ? "" : "s"} cancelled` : ""}.` +
          `${failed ? ` ${failed} thread${failed === 1 ? "" : "s"} could not be read; reconnect Google if this repeats.` : ""}`,
        );
      }
      if (replied || cancelled) router.refresh();
    } catch {
      setReplySyncMessage("Replies could not be checked. Try again later.");
    } finally {
      setIsSyncingReplies(false);
    }
  }

  useEffect(() => {
    if (!activeDraftId) return;

    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        event.stopPropagation();
        setActiveDraftId(null);
      }
    };

    window.addEventListener("keydown", closeOnEscape);
    return () => window.removeEventListener("keydown", closeOnEscape);
  }, [activeDraftId]);

  return (
    <div className="mt-9">
      <div className="mb-5 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <p className="max-w-xl text-sm leading-6 text-slate-500">Replies in Gmail threads are recorded here, and pending follow-ups stop automatically.</p>
        <button
          type="button"
          onClick={() => void checkForReplies()}
          disabled={isSyncingReplies}
          className="inline-flex h-10 shrink-0 items-center justify-center gap-2 rounded-full border border-slate-200 bg-white px-4 text-sm font-semibold text-slate-700 transition hover:border-emerald-700 hover:text-emerald-900 disabled:cursor-wait disabled:opacity-60"
        >
          <RefreshCw size={15} className={isSyncingReplies ? "animate-spin" : undefined} />
          {isSyncingReplies ? "Checking…" : "Check for replies"}
        </button>
      </div>
      {replySyncMessage && <p role="status" className="mb-5 rounded-2xl border border-slate-200 bg-white px-4 py-3 text-sm text-slate-600">{replySyncMessage}</p>}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {stages.map((stage) => {
          const count = uniqueDrafts.filter((draft) => draft.status === stage.status).length;
          return (
            <div key={stage.status} className="rounded-2xl border border-slate-200 bg-white px-4 py-4 sm:px-5">
              <p className="tabular-nums text-2xl font-semibold text-slate-950">{count}</p>
              <p className="mt-1 text-sm font-medium text-slate-700">{stage.title}</p>
            </div>
          );
        })}
      </div>

      <div className="mt-9 space-y-10">
        {stages.map((stage) => {
          const stageDrafts = uniqueDrafts.filter((draft) => draft.status === stage.status);
          return (
            <section key={stage.status} aria-labelledby={`pipeline-${stage.status}`}>
              <div className="mb-4 flex items-end justify-between gap-4">
                <div>
                  <h2 id={`pipeline-${stage.status}`} className="text-xl font-semibold text-slate-950">{stage.title}</h2>
                  <p className="mt-1 text-sm text-slate-500">{stage.description}</p>
                </div>
                <span className="tabular-nums rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold text-slate-600">{stageDrafts.length}</span>
              </div>
              {stageDrafts.length ? (
                <div className="grid gap-4 xl:grid-cols-2">
                  {stageDrafts.map((draft) => (
                    <PipelineCard
                      key={draft.id}
                      draft={draft}
                      detailsOpen={activeDraftId === draft.id}
                      onOpenDetails={setActiveDraftId}
                      onCloseDetails={() => setActiveDraftId(null)}
                      calendarEnabled={calendarEnabled}
                      onUpdatePipeline={updatePipeline}
                    />
                  ))}
                </div>
              ) : (
                <div className="rounded-2xl border border-dashed border-slate-300 bg-white/60 px-5 py-7 text-sm text-slate-500">No outreach in this stage yet.</div>
              )}
            </section>
          );
        })}
      </div>
    </div>
  );
}