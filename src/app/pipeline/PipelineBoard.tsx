"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { CalendarDays, Check, Clock3, Download, Mail, MessageCircle, Save } from "lucide-react";
import { createGoogleCalendarUrl, createIcsCalendarEvent } from "@/lib/calendar-links";

type PipelineStatus = "SCHEDULED" | "SENT" | "REPLIED" | "MEETING_BOOKED";
type PipelineDraft = {
  id: string;
  subject: string;
  matchReason: string;
  status: PipelineStatus;
  scheduledAt: string | null;
  sentAt: string | null;
  contact: {
    id: string;
    name: string;
    email: string;
    role: string;
    company: string;
    location: string;
  };
  meetingNote: { title: string | null; notes: string; meetingAt: string } | null;
};

const stages: { status: PipelineStatus; title: string; description: string }[] = [
  { status: "SCHEDULED", title: "Scheduled", description: "Ready to go out" },
  { status: "SENT", title: "Sent", description: "Waiting for a reply" },
  { status: "REPLIED", title: "Replied", description: "A conversation has started" },
  { status: "MEETING_BOOKED", title: "Meeting Booked", description: "Make the most of your chat" },
];

function toLocalDateTimeValue(value: string | null) {
  const date = value ? new Date(value) : new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);
  const pad = (part: number) => String(part).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

function formatDate(value: string | null) {
  if (!value) return null;
  return new Intl.DateTimeFormat(undefined, { dateStyle: "medium", timeStyle: "short" }).format(new Date(value));
}

function PipelineCard({ draft }: { draft: PipelineDraft }) {
  const router = useRouter();
  const [title, setTitle] = useState(draft.meetingNote?.title ?? "");
  const [notes, setNotes] = useState(draft.meetingNote?.notes ?? "");
  const [meetingAt, setMeetingAt] = useState("");
  const [isSaving, setIsSaving] = useState(false);
  const [isUpdating, setIsUpdating] = useState(false);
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

  const updatePipeline = async (status?: "REPLIED" | "MEETING_BOOKED") => {
    const event = calendarEvent();
    if (!event) {
      setMessage("Choose a valid date and time for your coffee chat.");
      return;
    }

    setIsUpdating(true);
    setMessage("");
    try {
      const response = await fetch(`/api/pipeline/${draft.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          status,
          meetingNote: {
            title,
            notes,
            meetingAt: event.startAt,
          },
        }),
      });
      const result = await response.json() as { error?: string };
      if (!response.ok) throw new Error(result.error || "The pipeline update could not be saved.");
      setMessage(status === "MEETING_BOOKED" ? "Meeting marked as booked." : status === "REPLIED" ? "Marked as replied." : "Meeting note saved.");
      router.refresh();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "The pipeline update could not be saved.");
    } finally {
      setIsUpdating(false);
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

  return (
    <article className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h3 className="truncate text-lg font-semibold text-slate-950">{draft.contact.name}</h3>
          <p className="mt-1 text-sm text-slate-600">{draft.contact.role} · {draft.contact.company}</p>
          <p className="mt-1 truncate text-xs text-slate-500">{draft.contact.email} · {draft.contact.location}</p>
        </div>
        {activityDate && <span className="inline-flex shrink-0 items-center gap-1 text-xs text-slate-500"><Clock3 size={13} />{formatDate(activityDate)}</span>}
      </div>

      <div className="mt-4 rounded-xl bg-slate-50 p-4">
        <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">{draft.subject}</p>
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
          {isSaving ? <Check size={14} /> : <Save size={14} />} {isSaving ? "Saving…" : "Save meeting notes"}
        </button>
      </div>

      <div className="mt-5 flex flex-wrap gap-2 border-t border-slate-100 pt-5">
        {draft.status !== "REPLIED" && (
          <button type="button" onClick={() => void updatePipeline("REPLIED")} disabled={isUpdating || isSaving} className="inline-flex items-center gap-2 rounded-full bg-emerald-900 px-4 py-2.5 text-xs font-semibold text-white transition hover:bg-emerald-800 disabled:cursor-not-allowed disabled:opacity-60">
            <Mail size={14} /> Mark Replied
          </button>
        )}
        {draft.status !== "MEETING_BOOKED" && (
          <button type="button" onClick={() => void updatePipeline("MEETING_BOOKED")} disabled={isUpdating || isSaving} className="inline-flex items-center gap-2 rounded-full bg-emerald-50 px-4 py-2.5 text-xs font-semibold text-emerald-900 transition hover:bg-emerald-100 disabled:cursor-not-allowed disabled:opacity-60">
            <CalendarDays size={14} /> Mark Meeting Booked
          </button>
        )}
        <button type="button" onClick={openGoogleCalendar} className="inline-flex items-center gap-2 rounded-full border border-slate-200 px-4 py-2.5 text-xs font-semibold text-slate-700 transition hover:border-emerald-800 hover:text-emerald-900">
          <CalendarDays size={14} /> Add to Google Calendar
        </button>
        <button type="button" onClick={downloadCalendarEvent} className="inline-flex items-center gap-2 rounded-full border border-slate-200 px-4 py-2.5 text-xs font-semibold text-slate-700 transition hover:border-emerald-800 hover:text-emerald-900">
          <Download size={14} /> Download .ics
        </button>
      </div>
      {message && <p role="status" aria-live="polite" className="mt-3 text-xs text-slate-600">{message}</p>}
    </article>
  );
}

export function PipelineBoard({ drafts }: { drafts: PipelineDraft[] }) {
  return (
    <div className="mt-9">
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {stages.map((stage) => {
          const count = drafts.filter((draft) => draft.status === stage.status).length;
          return (
            <div key={stage.status} className="rounded-2xl border border-slate-200 bg-white px-4 py-4 sm:px-5">
              <p className="text-2xl font-semibold text-slate-950">{count}</p>
              <p className="mt-1 text-sm font-medium text-slate-700">{stage.title}</p>
            </div>
          );
        })}
      </div>

      <div className="mt-9 space-y-10">
        {stages.map((stage) => {
          const stageDrafts = drafts.filter((draft) => draft.status === stage.status);
          return (
            <section key={stage.status} aria-labelledby={`pipeline-${stage.status}`}>
              <div className="mb-4 flex items-end justify-between gap-4">
                <div>
                  <h2 id={`pipeline-${stage.status}`} className="text-xl font-semibold text-slate-950">{stage.title}</h2>
                  <p className="mt-1 text-sm text-slate-500">{stage.description}</p>
                </div>
                <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold text-slate-600">{stageDrafts.length}</span>
              </div>
              {stageDrafts.length ? (
                <div className="grid gap-4 xl:grid-cols-2">
                  {stageDrafts.map((draft) => <PipelineCard key={draft.id} draft={draft} />)}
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