"use client";

import { useCallback, useMemo, useState, useSyncExternalStore, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { CalendarClock, Check, Clock3, ExternalLink, Send, Settings2, Sparkles, X } from "lucide-react";
import { getContactMonogram } from "@/lib/contact-preview";
import { refineDraftLocally } from "@/lib/draft-tone";
import { assessOutreachConfidence } from "@/lib/outreach-confidence";
import type { ProofArtifact } from "@/lib/profile-traits";
import { parseLocalProfileSnapshotValue, readLocalProfileSnapshotValue, subscribeToLocalProfileSnapshot } from "@/lib/profile-local-storage";
import { appendProofLine, assessReviewSignals, createMobilePreviewSnippet, createProofLine, findBestProofMatch } from "@/lib/review-proof";
import { followUpSteps } from "@/lib/follow-up-sequence";
import { DEFAULT_EMAIL_TEMPLATE_SETTINGS, EMAIL_TEMPLATE_STORAGE_KEY, parseEmailTemplateSettings } from "@/lib/email-template";
import { groupReviewDrafts } from "@/lib/review-queue";
import type { OutreachMode } from "@/lib/outreach-mode";

type ReviewDraft = {
  id: string;
  sequenceStep: number;
  followUpDelayDays: number | null;
  hasFollowUps: boolean;
  deliveryMode: OutreachMode;
  subject: string;
  body: string;
  matchReason: string;
  status: "PENDING_REVIEW" | "SCHEDULED";
  scheduledAt: string | null;
  attachResume: boolean;
  contact: {
    id: string;
    name: string;
    email: string;
    role: string;
    company: string;
    location: string;
    school: string;
    interests: string[];
    tags: string[];
    skills: string[];
    industry: string | null;
    mxValid: boolean | null;
  };
  badges: string[];
};

const weekdays = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const hours = Array.from({ length: 24 }, (_, hour) => hour);
const toneOptions = [
  { tone: "warmer", label: "Warmer" },
  { tone: "shorter", label: "Shorter" },
  { tone: "builder", label: "Builder-to-Builder" },
] as const;

const subscribeToMount = () => () => {};
const getMountedSnapshot = () => true;
const getServerMountedSnapshot = () => false;

function getSavedEmailTemplate() {
  try {
    const saved = window.localStorage.getItem(EMAIL_TEMPLATE_STORAGE_KEY);
    return saved ? parseEmailTemplateSettings(JSON.parse(saved)) : parseEmailTemplateSettings(DEFAULT_EMAIL_TEMPLATE_SETTINGS);
  } catch {
    return parseEmailTemplateSettings(DEFAULT_EMAIL_TEMPLATE_SETTINGS);
  }
}

export function ReviewQueue({ drafts, accountEmail, hasResume, proofArtifacts, profileAvailable, profileStorageKey, smtpEmail: initialSmtpEmail, hasSmtpPassword: initialHasSmtpPassword, initialSendingSetupOpen }: {
  drafts: ReviewDraft[];
  accountEmail: string;
  hasResume: boolean;
  proofArtifacts: ProofArtifact[];
  profileAvailable: boolean;
  profileStorageKey: string;
  smtpEmail: string;
  hasSmtpPassword: boolean;
  initialSendingSetupOpen: boolean;
}) {
  const [allowedDays, setAllowedDays] = useState<number[]>([1, 2, 3, 4, 5]);
  const [startHour, setStartHour] = useState(9);
  const [endHour, setEndHour] = useState(17);
  const [dailyCap, setDailyCap] = useState(20);
  const [setupOpen, setSetupOpen] = useState(initialSendingSetupOpen);
  const [advancedOpen, setAdvancedOpen] = useState(initialHasSmtpPassword || initialSendingSetupOpen);
  const [selectedDraftId, setSelectedDraftId] = useState(drafts[0]?.id ?? "");
  const [mode, setMode] = useState<OutreachMode>(drafts[0]?.deliveryMode ?? "test");
  const [smtpEmail, setSmtpEmail] = useState(initialSmtpEmail);
  const [hasSmtpPassword, setHasSmtpPassword] = useState(initialHasSmtpPassword);
  const [setupAddress, setSetupAddress] = useState(initialSmtpEmail);
  const [appPassword, setAppPassword] = useState("");
  const [setupError, setSetupError] = useState("");
  const [setupBusy, setSetupBusy] = useState(false);
  const router = useRouter();
  const subscribeToProfile = useCallback((callback: () => void) => subscribeToLocalProfileSnapshot(profileStorageKey, callback), [profileStorageKey]);
  const getProfileSnapshot = useCallback(() => readLocalProfileSnapshotValue(profileStorageKey), [profileStorageKey]);
  const localSnapshotValue = useSyncExternalStore(subscribeToProfile, getProfileSnapshot, () => null);
  const localSnapshot = parseLocalProfileSnapshotValue(localSnapshotValue);
  const usingLocalProfile = Boolean(localSnapshot && (!profileAvailable || !localSnapshot.savedToDatabase));
  const activeProofArtifacts = usingLocalProfile && localSnapshot ? localSnapshot.traits.proofArtifacts ?? [] : proofArtifacts;
  const contactGroups = useMemo(() => groupReviewDrafts(drafts), [drafts]);
  const visibleDrafts = useMemo(() => contactGroups.flatMap(({ drafts: groupDrafts }) => groupDrafts), [contactGroups]);
  const selectedDraft = visibleDrafts.find(({ id }) => id === selectedDraftId) ?? visibleDrafts[0];
  const liveRecipient = selectedDraft?.contact.email ?? "";
  const liveEligible = selectedDraft?.contact.mxValid === true;


  function toggleDay(day: number) {
    setAllowedDays((current) => current.includes(day)
      ? current.filter((value) => value !== day)
      : [...current, day].sort((left, right) => left - right));
  }

  function openSendingSetup() {
    setAdvancedOpen(true);
    setSetupError("");
    setSetupOpen(true);
  }

  async function saveSendingSetup(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSetupBusy(true);
    setSetupError("");

    try {
      const response = await fetch("/api/settings/sending", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: setupAddress, appPassword }),
      });
      const result = await response.json() as { error?: string; configured?: boolean; email?: string };

      if (!response.ok || !result.configured || !result.email) {
        setSetupError(result.error ?? "Sending setup could not be saved.");
        return;
      }

      setSmtpEmail(result.email);
      setSetupAddress(result.email);
      setHasSmtpPassword(true);
      setAppPassword("");
      setSetupOpen(false);
    } catch {
      setSetupError("A network issue interrupted saving.");
    } finally {
      setSetupBusy(false);
    }
  }

  async function disconnectSendingSetup() {
    setSetupBusy(true);
    setSetupError("");

    try {
      const response = await fetch("/api/settings/sending", { method: "DELETE" });
      const result = await response.json() as { error?: string };

      if (!response.ok) {
        setSetupError(result.error ?? "Sending setup could not be removed.");
        return;
      }

      setSmtpEmail("");
      setSetupAddress("");
      setHasSmtpPassword(false);
      setAppPassword("");
      setSetupOpen(false);
    } catch {
      setSetupError("A network issue interrupted disconnecting.");
    } finally {
      setSetupBusy(false);
    }
  }

  return (
    <div className="mt-9 space-y-7">
      {usingLocalProfile && <p role="status" className="rounded-2xl border border-emerald-100 bg-emerald-50 px-4 py-3 text-sm text-emerald-900">Saved locally for this session. Your profile and any GitHub proof signals are available in this browser.</p>}
      <details
        open={advancedOpen}
        onToggle={(event) => setAdvancedOpen(event.currentTarget.open)}
        className="review-advanced-settings rounded-3xl border border-slate-200 bg-white"
      >
        <summary className="flex min-h-16 cursor-pointer list-none items-center justify-between gap-4 px-5 py-4 sm:px-7">
          <span>
            <span className="block font-semibold text-slate-950">Automated Sending &amp; Schedule (Optional)</span>
            <span className="mt-1 block text-sm text-slate-500">Send automatically with Gmail SMTP or customize your sending window.</span>
          </span>
          <CalendarClock size={19} className="shrink-0 text-emerald-800" aria-hidden="true" />
        </summary>
      <section id="sending-setup" className="review-sending-panel scroll-mt-24 flex flex-wrap items-center justify-between gap-4 rounded-3xl border border-slate-200 bg-white p-5 sm:p-7">
        <div className="flex items-start gap-3">
          <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-emerald-50 text-emerald-900"><Settings2 size={20} /></span>
          <div>
            <h2 className="font-semibold text-slate-950">Sending Setup</h2>
            <p className="mt-1 text-sm leading-6 text-slate-500">
              {hasSmtpPassword && smtpEmail ? `SMTP connected as ${smtpEmail}.` : "Connect a Gmail App Password; previously granted Gmail OAuth access can be used as a fallback."}
            </p>
          </div>
        </div>
        <button type="button" onClick={openSendingSetup} className="inline-flex h-10 items-center gap-2 rounded-full border border-slate-200 px-4 text-sm font-semibold text-slate-700 transition hover:border-emerald-800 hover:text-emerald-900">
          <Settings2 size={15} />{hasSmtpPassword ? "Manage setup" : "Connect Gmail"}
        </button>
      </section>

      {setupOpen && (
        <div className="fixed inset-0 z-50 grid place-items-center bg-slate-950/40 p-4" role="presentation">
          <section role="dialog" aria-modal="true" aria-labelledby="sending-setup-title" className="w-full max-w-lg rounded-3xl bg-white p-6 shadow-2xl sm:p-8">
            <div className="flex items-start justify-between gap-4">
              <div>
                <h2 id="sending-setup-title" className="text-xl font-semibold text-slate-950">Sending Setup</h2>
                <p className="mt-2 text-sm leading-6 text-slate-600">Use a Gmail App Password to send securely over SMTP. Your password is encrypted before it is saved.</p>
              </div>
              <button type="button" aria-label="Close sending setup" onClick={() => setSetupOpen(false)} className="grid h-9 w-9 shrink-0 place-items-center rounded-full text-slate-500 hover:bg-slate-100"><X size={18} /></button>
            </div>
            <form onSubmit={saveSendingSetup} className="mt-6 space-y-4">
              <label className="block text-sm font-medium text-slate-700">Gmail address
                <input type="email" required maxLength={254} value={setupAddress} onChange={(event) => setSetupAddress(event.target.value)} className="mt-1.5 h-11 w-full rounded-xl border border-slate-200 px-3 text-sm outline-none focus:border-emerald-700 focus:ring-4 focus:ring-emerald-900/5" />
              </label>
              <label className="block text-sm font-medium text-slate-700">16-character App Password
                <input type="password" required={!hasSmtpPassword || setupAddress.trim().toLowerCase() !== smtpEmail.toLowerCase()} maxLength={31} autoComplete="new-password" value={appPassword} onChange={(event) => setAppPassword(event.target.value)} placeholder="xxxx xxxx xxxx xxxx" className="mt-1.5 h-11 w-full rounded-xl border border-slate-200 px-3 text-sm outline-none focus:border-emerald-700 focus:ring-4 focus:ring-emerald-900/5" />
              </label>
              {hasSmtpPassword && <p className="-mt-2 text-xs text-slate-500">The saved password is never shown. Leave this blank to keep it.</p>}
              {setupError && <p role="alert" className="rounded-xl bg-rose-50 px-4 py-3 text-sm text-rose-800">{setupError}</p>}
              <div className="flex flex-wrap justify-between gap-3 pt-2">
                {hasSmtpPassword && <button type="button" onClick={disconnectSendingSetup} disabled={setupBusy} className="h-10 rounded-full px-4 text-sm font-semibold text-rose-700 hover:bg-rose-50 disabled:opacity-50">Disconnect</button>}
                <div className="ml-auto flex gap-3">
                  <button type="button" onClick={() => setSetupOpen(false)} className="h-10 rounded-full px-4 text-sm font-semibold text-slate-600 hover:bg-slate-100">Cancel</button>
                  <button type="submit" disabled={setupBusy} className="h-10 rounded-full bg-emerald-900 px-5 text-sm font-semibold text-white transition hover:bg-emerald-800 disabled:opacity-50">{setupBusy ? "Saving…" : "Save setup"}</button>
                </div>
              </div>
            </form>
          </section>
        </div>
      )}

      <section className="review-sending-panel rounded-3xl border border-slate-200 bg-white p-5 sm:p-7">
        <div className="flex items-start gap-3">
          <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-emerald-50 text-emerald-900"><CalendarClock size={20} /></span>
          <div>
            <h2 className="font-semibold text-slate-950">Sending window</h2>
            <p className="mt-1 text-sm leading-6 text-slate-500">Scheduled times use your browser’s local timezone; messages are spaced at least five minutes apart.</p>
          </div>
        </div>
        <div className="mt-5 grid gap-5 md:grid-cols-[1.4fr_1fr_0.7fr]">
          <fieldset>
            <legend className="text-sm font-medium text-slate-700">Allowed days</legend>
            <div className="mt-2 flex flex-wrap gap-2">
              {weekdays.map((day, index) => (
                <label key={day} className={`grid h-10 min-w-10 cursor-pointer place-items-center rounded-full border px-3 text-xs font-semibold transition ${allowedDays.includes(index) ? "border-emerald-900 bg-emerald-900 text-white" : "border-slate-200 text-slate-600 hover:bg-slate-50"}`}>
                  <input type="checkbox" checked={allowedDays.includes(index)} onChange={() => toggleDay(index)} className="sr-only" />
                  {day}
                </label>
              ))}
            </div>
          </fieldset>
          <div className="grid grid-cols-2 gap-3">
            <label className="text-sm font-medium text-slate-700">Start hour
              <select value={startHour} onChange={(event) => setStartHour(Number(event.target.value))} className="mt-2 h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm">
                {hours.map((hour) => <option key={hour} value={hour}>{formatHour(hour)}</option>)}
              </select>
            </label>
            <label className="text-sm font-medium text-slate-700">End hour
              <select value={endHour} onChange={(event) => setEndHour(Number(event.target.value))} className="mt-2 h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm">
                {Array.from({ length: 24 }, (_, index) => index + 1).map((hour) => <option key={hour} value={hour}>{formatHour(hour % 24, hour === 24)}</option>)}
              </select>
            </label>
          </div>
          <label className="text-sm font-medium text-slate-700">Daily send cap
            <input type="number" min={1} max={50} value={dailyCap} onChange={(event) => setDailyCap(Number(event.target.value))} className="mt-2 h-10 w-full rounded-xl border border-slate-200 px-3 text-sm" />
          </label>
        </div>
      </section>
      </details>

      {visibleDrafts.length === 0 ? (
        <section className="rounded-3xl border border-dashed border-slate-300 bg-white p-10 text-center">
          <span className="mx-auto grid h-14 w-14 place-items-center rounded-2xl bg-emerald-50 text-emerald-900"><Check size={25} /></span>
          <h2 className="mt-5 text-xl font-semibold text-slate-950">Nothing needs your review.</h2>
          <p className="mt-2 text-sm text-slate-500">Choose contacts and generate drafts to see them here.</p>
        </section>
      ) : <>
      <fieldset className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-5">
        <legend className="px-1 text-sm font-semibold text-slate-800">Outreach mode</legend>
        <div className="grid gap-3 sm:grid-cols-2">
          <label className={`flex cursor-pointer items-start gap-3 rounded-xl border p-3 transition ${mode === "test" ? "border-emerald-800 bg-emerald-50" : "border-slate-200"}`}>
            <input type="radio" name="outreach-mode" value="test" checked={mode === "test"} onChange={() => setMode("test")} className="mt-1 accent-emerald-900" />
            <span><span className="block text-sm font-semibold text-slate-900">Test Mode</span><span className="mt-1 block text-xs leading-5 text-slate-600">Send or schedule only to your signed-in address ({accountEmail || "email unavailable"}).</span></span>
          </label>
          <label className={`flex cursor-pointer items-start gap-3 rounded-xl border p-3 transition ${mode === "live" ? "border-emerald-800 bg-emerald-50" : "border-slate-200"}`}>
            <input type="radio" name="outreach-mode" value="live" checked={mode === "live"} onChange={() => setMode("live")} className="mt-1 accent-emerald-900" />
            <span><span className="block text-sm font-semibold text-slate-900">Live Outreach</span><span className="mt-1 block text-xs leading-5 text-slate-600">Use the selected contact’s MX-verified address, with confirmation before Gmail, send, or schedule actions.</span></span>
          </label>
        </div>
        {mode === "live" && selectedDraft && <p role={liveEligible ? "status" : "alert"} className={`mt-3 rounded-xl px-3 py-2 text-xs leading-5 ${liveEligible ? "bg-emerald-50 text-emerald-900" : "bg-amber-50 text-amber-900"}`}>
          {liveEligible ? `Selected recipient: ${liveRecipient}. MX verifies the domain only, not individual mailbox ownership.` : `${selectedDraft.contact.name} has no MX-verified email. Live actions are disabled; use Test Mode or verify this contact first.`}
        </p>}
      </fieldset>
      <section className="review-studio" aria-label="Draft writing studio">
        <aside className="review-queue-column min-w-0 overflow-hidden lg:w-[320px] shrink-0" aria-label="Draft queue">
          <div className="review-queue-heading">
            <div>
              <p className="review-queue-kicker">Your letters</p>
              <h2>Review queue <span className="tabular-nums">{contactGroups.length}</span></h2>
            </div>
            <span className="review-queue-count" aria-hidden="true">{contactGroups.length}</span>
          </div>
          <div className="review-queue-list">
            {contactGroups.map(({ key, drafts: groupDrafts }) => {
              const draft = groupDrafts[0];
              const activeDraft = groupDrafts.find(({ id }) => id === selectedDraft?.id) ?? draft;
              return <div key={key} className="overflow-hidden rounded-xl border border-slate-200">
                <button
                  type="button"
                  className={`review-queue-item${groupDrafts.some(({ id }) => id === selectedDraft?.id) ? " is-selected" : ""}`}
                  aria-current={groupDrafts.some(({ id }) => id === selectedDraft?.id) ? "true" : undefined}
                  onClick={() => setSelectedDraftId(draft.id)}
                >
                  <span className="review-queue-avatar" aria-hidden="true">{getContactMonogram(draft.contact.name)}</span>
                  <span className="review-queue-copy">
                    <span className="review-queue-person truncate max-w-full">{draft.contact.name}</span>
                    <span className="review-queue-role truncate max-w-full">{draft.contact.role} · {draft.contact.company}</span>
                    <span className="review-queue-snippet">{activeDraft.subject || activeDraft.body}</span>
                    <span className="review-queue-meta">
                      <span className={`review-queue-status${activeDraft.status === "SCHEDULED" ? " is-scheduled" : ""}`}>{activeDraft.status === "SCHEDULED" ? "Scheduled" : "Needs review"}</span>
                      {draft.badges[0] && <span className="review-queue-match truncate max-w-full">{draft.badges[0]}</span>}
                    </span>
                  </span>
                </button>
                {groupDrafts.length > 1 && <div className="flex flex-wrap gap-1.5 border-t border-slate-100 px-3 pb-3 pt-2" aria-label={`${draft.contact.name} draft sequence`}>
                  {groupDrafts.map((item) => <button key={item.id} type="button" onClick={() => setSelectedDraftId(item.id)} aria-pressed={selectedDraft?.id === item.id} className={`rounded-full px-2.5 py-1 text-[11px] font-semibold ${selectedDraft?.id === item.id ? "bg-emerald-900 text-white" : "bg-slate-100 text-slate-600 hover:bg-emerald-50"}`}>
                    {item.sequenceStep === 1 ? "Initial" : `Day +${item.followUpDelayDays ?? (item.sequenceStep === 2 ? 4 : 9)}`}
                  </button>)}
                </div>}
              </div>;
            })}
          </div>
        </aside>
        <div className="review-editor-column">
          {visibleDrafts.map((draft) => (
            <div key={draft.id} hidden={draft.id !== selectedDraft?.id}>
              <DraftCard
                draft={draft}
                accountEmail={accountEmail}
                mode={mode}
                hasResume={hasResume}
                proofArtifacts={activeProofArtifacts}
                hasSmtpPassword={hasSmtpPassword}
                scheduleSettings={{ allowedDays, startHour, endHour, dailyCap }}
                onOpenSendingSetup={openSendingSetup}
                onChanged={() => router.refresh()}
              />
            </div>
          ))}
        </div>
      </section>
      </>}
    </div>
  );
}

function formatHour(hour: number, nextDay = false) {
  const displayHour = hour % 12 || 12;
  const suffix = hour < 12 ? "AM" : "PM";
  return `${displayHour}:00 ${suffix}${nextDay ? " (next day)" : ""}`;
}

function formatTimestamp(value: string, mounted: boolean) {
  return new Intl.DateTimeFormat(mounted ? undefined : "en-US", {
    dateStyle: "medium",
    timeStyle: "short",
    ...(mounted ? {} : { timeZone: "UTC" }),
  }).format(new Date(value));
}

function ConfidenceRing({ score }: { score: number }) {
  const radius = 23;
  const circumference = 2 * Math.PI * radius;

  return (
    <span className="relative grid h-16 w-16 shrink-0 place-items-center" role="img" aria-label={`Outreach confidence ${score} percent`}>
      <svg viewBox="0 0 56 56" className="absolute inset-0 h-full w-full -rotate-90" aria-hidden="true">
        <circle cx="28" cy="28" r={radius} fill="none" stroke="currentColor" strokeWidth="4" className="text-slate-200" />
        <circle cx="28" cy="28" r={radius} fill="none" stroke="currentColor" strokeWidth="4" strokeLinecap="round" strokeDasharray={circumference} strokeDashoffset={circumference * (1 - score / 100)} className="text-emerald-800 transition-all duration-300" />
      </svg>
      <span className="tabular-nums text-sm font-bold text-slate-900">{score}%</span>
    </span>
  );
}

function DraftCard({
  draft,
  accountEmail,
  mode,
  hasResume,
  proofArtifacts,
  hasSmtpPassword,
  scheduleSettings,
  onOpenSendingSetup,
  onChanged,
}: {
  draft: ReviewDraft;
  accountEmail: string;
  mode: OutreachMode;
  hasResume: boolean;
  proofArtifacts: ProofArtifact[];
  hasSmtpPassword: boolean;
  scheduleSettings: { allowedDays: number[]; startHour: number; endHour: number; dailyCap: number };
  onOpenSendingSetup: () => void;
  onChanged: () => void;
}) {
  const mounted = useSyncExternalStore(subscribeToMount, getMountedSnapshot, getServerMountedSnapshot);
  const recipientEmail = mode === "test" ? accountEmail : draft.contact.email;
  const recipientAllowed = mode === "test" ? Boolean(accountEmail) : draft.contact.mxValid === true;
  const [subject, setSubject] = useState(draft.subject);
  const [body, setBody] = useState(draft.body);
  const [attachResume, setAttachResume] = useState(draft.attachResume);
  const [busyAction, setBusyAction] = useState<"schedule" | "send" | "gmail" | "followups" | null>(null);
  const [toneBusy, setToneBusy] = useState<"warmer" | "shorter" | "builder" | null>(null);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [testComposeUrl, setTestComposeUrl] = useState("");
  const [composeMode, setComposeMode] = useState<OutreachMode | null>(null);

  const editedDraft = { recipientEmail, subject, body, attachResume, mode };
  const confidence = assessOutreachConfidence({ subject, body, badges: draft.badges, matchReason: draft.matchReason });
  const proofMatch = findBestProofMatch(proofArtifacts, draft.contact);
  const proofAttached = Boolean(proofMatch && body.toLowerCase().includes(proofMatch.artifact.url.toLowerCase()));
  const signalCheck = assessReviewSignals({
    subject,
    body,
    badges: draft.badges,
    matchReason: draft.matchReason,
    proofUrl: proofMatch?.artifact.url,
  });
  const mobileSnippet = createMobilePreviewSnippet(body);

  function attachLiveProof() {
    if (!proofMatch) return;
    setBody((current) => appendProofLine(current, createProofLine(proofMatch.artifact), proofMatch.artifact.url));
    setNotice(`Attached ${proofMatch.artifact.name} as live proof. Review the sentence before sending.`);
  }

  function refineDraft(tone: "warmer" | "shorter" | "builder") {
    setToneBusy(tone);
    setError("");
    setNotice("");
    const sharedSignals = [
      ...draft.badges,
      ...draft.matchReason.replace(/^Shared signals:\s*/i, "").replace(/\.$/, "").split(";"),
    ].filter(Boolean);
    const refined = refineDraftLocally({ tone, subject, body, sharedSignals });
    setSubject(refined.subject);
    setBody(refined.body);
    setNotice("Tone applied locally; no AI service was needed. Review the wording before sending a test.");
    setToneBusy(null);
  }

  async function generateFollowUps() {
    setBusyAction("followups");
    setError("");
    setNotice("");

    try {
      const response = await fetch(`/api/drafts/${draft.id}/follow-ups`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...editedDraft, emailTemplate: getSavedEmailTemplate() }),
      });
      const result = await response.json() as { error?: string; draftIds?: string[] };

      if (!response.ok || result.draftIds?.length !== 2) {
        setError(result.error ?? "The follow-up drafts could not be generated.");
        return;
      }

      setNotice("Day 4 and Day 9 follow-ups are ready for your review.");
      onChanged();
    } catch {
      setError("A network issue interrupted follow-up generation.");
    } finally {
      setBusyAction(null);
    }
  }

  async function scheduleDraft() {
    if (!hasSmtpPassword) {
      onOpenSendingSetup();
      return;
    }

    if (!recipientAllowed) {
      setError("Live Outreach requires this contact to have an MX-verified email address.");
      return;
    }

    const deliveryLabel = mode === "live" ? "LIVE outreach" : "a test email";
    if (!window.confirm(`Schedule ${deliveryLabel} to ${recipientEmail}? The message will be sent automatically in your selected sending window. Review the recipient and edited message before continuing.`)) {
      return;
    }

    setBusyAction("schedule");
    setError("");
    setNotice("");

    try {
      const response = await fetch(`/api/drafts/${draft.id}/schedule`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...editedDraft,
          ...scheduleSettings,
          timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC",
        }),
      });
      const result = await response.json() as { error?: string; scheduledAt?: string };

      if (!response.ok || !result.scheduledAt) {
        setError(result.error ?? "This draft could not be scheduled.");
        return;
      }

      setNotice(`Scheduled for ${formatTimestamp(result.scheduledAt, true)}.`);
      onChanged();
    } catch {
      setError("A network issue interrupted scheduling.");
    } finally {
      setBusyAction(null);
    }
  }

  async function sendNow() {
    if (!hasSmtpPassword) {
      onOpenSendingSetup();
      return;
    }

    if (!recipientAllowed) {
      setError("Live Outreach requires this contact to have an MX-verified email address.");
      return;
    }

    const deliveryLabel = mode === "live" ? "LIVE outreach" : "a test email";
    if (!window.confirm(`Send ${deliveryLabel} to ${recipientEmail} now? This sends the edited subject and message outside WarmPath. Confirm the recipient and content carefully.`)) {
      return;
    }

    setBusyAction("send");
    setError("");
    setNotice("");

    try {
      const response = await fetch(`/api/drafts/${draft.id}/send-now`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(editedDraft),
      });
      const result = await response.json().catch(() => null) as {
        error?: string;
        sent?: boolean;
        recovery?: { openInGmail?: boolean; simulateTest?: boolean };
      } | null;

      if (!response.ok || !result?.sent) {
        const recoveryGuidance = result?.recovery?.openInGmail
          ? result.recovery.simulateTest
            ? " Use Open Test in Gmail to review and send it yourself, or Simulate Test Send to record no delivery."
            : " Use Open Contact in Gmail to review and send it manually."
          : response.status >= 500
            ? " Use Open in Gmail to send manually, or Simulate Test Send in Test Mode."
            : "";
        setError(`${result?.error ?? "This email could not be sent."}${recoveryGuidance}`);
        return;
      }

      setNotice(mode === "live" ? `Live outreach sent to ${recipientEmail}.` : "Test email sent to your signed-in address only.");
      onChanged();
    } catch {
      setError("A network issue interrupted sending.");
    } finally {
      setBusyAction(null);
    }
  }

  async function openInGmail() {
    if (!recipientAllowed) {
      setError("Live Outreach requires this contact to have an MX-verified email address.");
      return;
    }

    const deliveryLabel = mode === "live" ? "LIVE compose for this contact" : "test compose to your own inbox";
    if (!window.confirm(`Open a ${deliveryLabel} addressed to ${recipientEmail}? Gmail will not send until you review the message and click Send.`)) {
      return;
    }

    const testWindow = window.open("about:blank", "_blank");
    if (testWindow) testWindow.opener = null;
    setBusyAction("gmail");
    setError("");
    setNotice("");

    try {
      const response = await fetch(`/api/drafts/${draft.id}/open-in-gmail`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(editedDraft),
      });
      const result = await response.json() as { error?: string; opened?: boolean; composeUrl?: string };

      if (!response.ok || !result.opened || !result.composeUrl) {
        testWindow?.close();
        setError(result.error ?? "A test compose could not be opened.");
        return;
      }

      if (testWindow) {
        testWindow.location.assign(result.composeUrl);
        setTestComposeUrl("");
        setComposeMode(null);
      } else {
        setTestComposeUrl(result.composeUrl);
        setComposeMode(mode);
      }
      setNotice(mode === "live"
        ? `Gmail compose is addressed to ${recipientEmail}. It stays in review here and is not marked sent; click Send in Gmail only after reviewing it.`
        : "Test compose is addressed to your own inbox. Gmail will not send until you click Send; this draft stays in review.");
    } catch {
      setError("The Gmail test compose could not be prepared. No email was sent.");
    } finally {
      setBusyAction(null);
    }
  }

  return (
    <article className="review-letter rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-7">
      <div className="review-letter-header">
        <div className="flex min-w-0 items-center gap-3">
          <span className="review-letter-avatar" aria-hidden="true">{getContactMonogram(draft.contact.name)}</span>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-xl font-semibold tracking-tight text-slate-950">{draft.contact.name}</h2>
              <span className="rounded-full bg-emerald-50 px-3 py-1 text-[11px] font-semibold text-emerald-900">
              {draft.sequenceStep === 1
                ? "Initial Email"
                : followUpSteps.find(({ sequenceStep }) => sequenceStep === draft.sequenceStep)?.label ?? `Follow-up #${draft.sequenceStep - 1}`}
              </span>
              <span className={`rounded-full px-3 py-1 text-[11px] font-semibold uppercase tracking-wide ${draft.status === "SCHEDULED" ? "bg-sky-50 text-sky-800" : "bg-amber-50 text-amber-900"}`}>
                {draft.status === "SCHEDULED" ? "Scheduled" : "Needs review"}
              </span>
            </div>
            <p className="mt-1 text-sm text-slate-600">{draft.contact.role} at {draft.contact.company}</p>
            <p className="mt-1 text-xs text-slate-400">{draft.contact.location} · {draft.contact.school}</p>
          </div>
        </div>
        {draft.scheduledAt && <time dateTime={draft.scheduledAt} suppressHydrationWarning className="inline-flex items-center gap-1.5 text-xs font-medium text-sky-800"><Clock3 size={14} />{formatTimestamp(draft.scheduledAt, mounted)}</time>}
      </div>

      <p className="review-match-reason mt-4 rounded-2xl bg-emerald-50/80 px-4 py-3 text-sm leading-6 text-emerald-950">{draft.matchReason}</p>
      {draft.badges.length > 0 && (
        <div className="mt-3 flex flex-wrap gap-2">
          {draft.badges.map((badge) => <span key={badge} className="inline-flex items-center gap-1 rounded-full bg-slate-50 px-3 py-1.5 text-xs font-medium text-slate-700"><Check size={12} />{badge}</span>)}
        </div>
      )}
      {proofMatch && (
        <section className="review-proof-panel mt-4" aria-label="Matched live proof">
          <div className="min-w-0">
            <p className="text-[11px] font-semibold uppercase tracking-wide text-emerald-800">Live proof match</p>
            <p className="mt-1 truncate text-sm font-semibold text-slate-900">{proofMatch.artifact.name}</p>
            <p className="mt-1 text-xs leading-5 text-slate-600">Matched on {proofMatch.signals.join(" · ")}</p>
            <a href={proofMatch.artifact.url} target="_blank" rel="noreferrer" className="mt-1 inline-flex max-w-full items-center gap-1 break-all text-xs font-medium text-emerald-800 underline underline-offset-2">
              {proofMatch.artifact.url}<ExternalLink size={12} className="shrink-0" aria-hidden="true" />
            </a>
          </div>
          <button type="button" onClick={attachLiveProof} disabled={proofAttached || busyAction !== null} className="review-proof-button inline-flex h-9 min-w-0 shrink-0 items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-3 text-xs font-semibold text-emerald-900 transition hover:border-emerald-700 disabled:cursor-default disabled:opacity-70">
            <Sparkles size={13} className="shrink-0" aria-hidden="true" /><span className="truncate">{proofAttached ? "Proof attached" : `Attach Live Proof · ${proofMatch.artifact.name}`}</span>
          </button>
        </section>
      )}

      <div className="review-editor-grid mt-5 grid items-start gap-5">
        <div className="grid gap-4">
          <label className="review-field-label text-sm font-medium text-slate-700">{mode === "live" ? "Live recipient" : "Test recipient"}
            <input type="email" required maxLength={254} value={recipientEmail} readOnly className="review-input mt-1.5 h-11 w-full rounded-xl border border-slate-200 px-3 text-sm outline-none" />
            <span className="mt-1 block text-xs text-slate-500">{mode === "live" ? "This is the selected contact’s saved email. Live delivery is blocked unless its domain has valid MX records." : "Test delivery is restricted to your signed-in address; contact emails are not used in Test Mode."}</span>
          </label>
          <label className="review-field-label text-sm font-medium text-slate-700">Subject
            <input type="text" required maxLength={200} value={subject} onChange={(event) => setSubject(event.target.value)} className="review-input review-subject-input mt-1.5 h-11 w-full rounded-xl border border-slate-200 px-3 text-sm outline-none focus:border-emerald-700 focus:ring-4 focus:ring-emerald-900/5" />
          </label>
          <label className="review-field-label text-sm font-medium text-slate-700">Message
            <textarea required maxLength={20_000} rows={12} value={body} onChange={(event) => setBody(event.target.value)} className="review-input review-body-input mt-1.5 w-full resize-y rounded-xl border border-slate-200 px-4 py-4 text-sm leading-7 outline-none focus:border-emerald-700 focus:ring-4 focus:ring-emerald-900/5" />
          </label>
          <section className="review-confidence-strip" aria-live="polite">
            <div className="review-confidence-overview">
              <ConfidenceRing score={confidence.score} />
              <div className="min-w-0">
                <h3 className="font-semibold text-slate-950">Outreach confidence</h3>
                <p className="mt-1 text-xs leading-5 text-slate-500">Quality check, not a guarantee of delivery.</p>
              </div>
            </div>
            <div className="review-confidence-pills">
              <span className={`review-metric-pill${confidence.checks.concise ? " is-good" : " is-warning"}`}><span className="tabular-nums">{confidence.wordCount}/95</span> words</span>
              <span className={`review-metric-pill${confidence.checks.cleanLanguage ? " is-good" : " is-warning"}`}>{confidence.spamWords.length} spam triggers</span>
              <span className={`review-metric-pill${confidence.checks.sharedHook ? " is-good" : " is-warning"}`}>{confidence.checks.sharedHook ? "Shared connection found" : "Add a shared connection"}</span>
            </div>
            <div className="review-confidence-checks">
              <ConfidenceCheck passed={confidence.checks.concise} label="Concise email" />
              <ConfidenceCheck passed={confidence.checks.sharedHook} label="Includes a shared connection" />
              <ConfidenceCheck passed={confidence.checks.cleanLanguage} label="No common spam-trigger words" />
            </div>
            {confidence.spamWords.length > 0 && <p className="text-xs text-rose-700">Review: {confidence.spamWords.join(", ")}</p>}
          </section>

          <section className="review-signal-check" aria-live="polite" aria-label="Local signal check">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-sm font-semibold text-slate-900">Signal Check</h3>
              <span className="text-[11px] font-medium text-slate-500">Runs in this browser</span>
            </div>
            <div className="review-signal-items mt-3">
              <ConfidenceCheck passed={signalCheck.concise} label={`${signalCheck.wordCount}/95 words`} />
              <ConfidenceCheck passed={signalCheck.clicheFree} label={signalCheck.clicheFree ? "No common clichés" : "Review cliché phrasing"} />
              <ConfidenceCheck passed={signalCheck.relevantContext} label={signalCheck.relevantContext ? "Shared signal or proof included" : "Add a shared signal or proof"} />
            </div>
          </section>

          <section className="review-mobile-inbox mx-auto w-full max-w-sm lg:hidden" aria-label="Founder Inbox Simulator">
            <div className="flex items-center justify-between gap-3">
              <h3 className="text-xs font-semibold uppercase tracking-wide text-slate-500">Founder Inbox Simulator</h3>
              <span className="text-[10px] font-medium text-emerald-800">Mobile preview</span>
            </div>
            <div className="review-mobile-message mt-3">
              <p className="truncate text-xs text-slate-500">You · to {draft.contact.name}</p>
              <p className="mt-2 line-clamp-2 text-sm font-semibold text-slate-900">{subject || "Your subject line"}</p>
              <p className="mt-1 text-xs leading-5 text-slate-600">{mobileSnippet || "Your message preview appears here as you write."}</p>
            </div>
          </section>

          <details className="review-preview-accordion">
            <summary>
              <span>Gmail · Mobile preview</span>
              <span className="review-preview-live">Live preview</span>
            </summary>
            <section className="review-preview-card" aria-label="Live Gmail mobile preview">
              <div className="space-y-2 p-4">
                <p className="truncate text-xs text-slate-500">To: {recipientEmail || "recipient@example.com"}</p>
                <p className="line-clamp-2 text-sm font-semibold text-slate-900">{subject || "Your subject line"}</p>
                <p className="line-clamp-5 whitespace-pre-line text-xs leading-5 text-slate-600">{body || "Your message will appear here as you write."}</p>
                <p className="pt-1 text-[10px] text-slate-400">Preview updates as you edit</p>
              </div>
            </section>
          </details>

          <div>
            <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Quick tone</p>
            <div className="mt-2 flex flex-wrap gap-2">
              {toneOptions.map(({ tone, label }) => (
                <button key={tone} type="button" onClick={() => void refineDraft(tone)} disabled={toneBusy !== null || busyAction !== null} className="review-tone-chip inline-flex h-9 items-center gap-1.5 rounded-full border border-slate-200 bg-white px-3.5 text-xs font-semibold text-slate-700 transition hover:border-emerald-800 hover:text-emerald-900 disabled:cursor-wait disabled:opacity-50">
                  <Sparkles size={13} />{toneBusy === tone ? "Refining…" : label}
                </button>
              ))}
            </div>
            <p className="mt-2 text-xs text-slate-500">Local tone edits use the current copy and confirmed shared signals—no paid API key required.</p>
          </div>
          <label className={`inline-flex w-fit items-center gap-2 text-sm font-medium ${hasResume ? "cursor-pointer text-slate-700" : "cursor-not-allowed text-slate-400"}`}>
            <input type="checkbox" checked={attachResume} disabled={!hasResume} onChange={(event) => setAttachResume(event.target.checked)} className="h-4 w-4 accent-emerald-900" />
            Attach resume PDF
          </label>
          {!hasResume && <p className="-mt-3 text-xs text-slate-400">Add a PDF in Your story before attaching your resume.</p>}
        </div>
      </div>

      {(error || notice) && <p role={error ? "alert" : "status"} className={`mt-4 rounded-xl px-4 py-3 text-sm ${error ? "bg-rose-50 text-rose-800" : "bg-emerald-50 text-emerald-900"}`}>{error || notice}</p>}

      <div className="mt-5 flex flex-wrap justify-end gap-3">
        {draft.sequenceStep === 1 && !draft.hasFollowUps && (
          <button type="button" onClick={generateFollowUps} disabled={busyAction !== null || toneBusy !== null || !recipientAllowed} className="inline-flex h-11 items-center gap-2 rounded-full border border-emerald-200 bg-emerald-50 px-5 text-sm font-semibold text-emerald-900 transition hover:border-emerald-700 hover:bg-emerald-100 disabled:opacity-50">
            <Sparkles size={15} />{busyAction === "followups" ? "Generating follow-ups…" : "+ Generate Day 4 & Day 9 Follow-Ups"}
          </button>
        )}
        {!hasSmtpPassword ? (
          <>
            <button type="button" onClick={openInGmail} disabled={busyAction !== null || toneBusy !== null || !recipientAllowed} className="inline-flex h-11 items-center gap-2 rounded-full bg-emerald-900 px-5 text-sm font-semibold text-white transition hover:bg-emerald-800 disabled:opacity-50">
              <ExternalLink size={15} />{busyAction === "gmail" ? "Preparing Gmail…" : mode === "live" ? "Open Contact in Gmail →" : "Open Test in Gmail →"}
            </button>
            <button type="button" onClick={onOpenSendingSetup} disabled={busyAction !== null || toneBusy !== null} className="inline-flex h-11 items-center gap-2 rounded-full border border-slate-200 px-5 text-sm font-semibold text-slate-700 transition hover:border-emerald-800 hover:text-emerald-900 disabled:opacity-50">
              <Settings2 size={15} />Auto-Send (SMTP)
            </button>
            <button type="button" onClick={() => setNotice("Simulated test complete. Nothing was sent, and no contact was contacted.")} className="inline-flex h-11 items-center gap-2 rounded-full border border-slate-200 px-5 text-sm font-semibold text-slate-700 transition hover:border-emerald-800 hover:text-emerald-900">Simulate Test Send</button>
            <p className="w-full text-right text-xs text-slate-500">{mode === "live" ? "Gmail compose will use the selected contact’s verified address; review and send from Gmail." : "Test emails go only to your signed-in inbox. SMTP setup is optional."}</p>
          </>
        ) : (
          <>
            <button type="button" onClick={openInGmail} disabled={busyAction !== null || toneBusy !== null || !recipientAllowed} className="inline-flex h-11 items-center gap-2 rounded-full border border-slate-200 px-5 text-sm font-semibold text-slate-700 transition hover:border-emerald-800 hover:text-emerald-900 disabled:opacity-50">
              <ExternalLink size={15} />{busyAction === "gmail" ? "Preparing Gmail…" : mode === "live" ? "Open Contact in Gmail" : "Open Test in Gmail"}
            </button>
            <button type="button" onClick={() => setNotice("Simulated test complete. Nothing was sent, and no contact was contacted.")} disabled={busyAction !== null || toneBusy !== null} className="inline-flex h-11 items-center gap-2 rounded-full border border-slate-200 px-5 text-sm font-semibold text-slate-700 transition hover:border-emerald-800 hover:text-emerald-900 disabled:opacity-50">Simulate Test Send</button>
            <button type="button" onClick={sendNow} disabled={busyAction !== null || toneBusy !== null || !recipientAllowed} className="inline-flex h-11 items-center gap-2 rounded-full bg-emerald-900 px-5 text-sm font-semibold text-white transition hover:bg-emerald-800 disabled:opacity-50">
              <Send size={15} />{busyAction === "send" ? "Sending…" : mode === "live" ? "Send Live Outreach" : "Send Test to Me"}
            </button>
            <button type="button" onClick={scheduleDraft} disabled={busyAction !== null || toneBusy !== null || !recipientAllowed} className="inline-flex h-11 items-center gap-2 rounded-full bg-emerald-900 px-5 text-sm font-semibold text-white transition hover:bg-emerald-800 disabled:opacity-50">
              <CalendarClock size={16} />{busyAction === "schedule" ? "Scheduling…" : mode === "live" ? "Approve & Schedule Live" : "Schedule Test to Me"}
            </button>
          </>
        )}
      </div>
      {testComposeUrl && composeMode === mode && <a href={testComposeUrl} target="_blank" rel="noreferrer" className="mt-3 inline-flex text-sm font-semibold text-emerald-800 underline">Open the prepared Gmail compose</a>}
      <p className="mt-3 text-right text-xs text-slate-500">{mode === "live" ? "Live mode can reach the selected MX-verified contact address. The confirmation prompt is shown before each external action." : "Test mode restricts sending and scheduling to your own signed-in address."}</p>
    </article>
  );
}

function ConfidenceCheck({ passed, label }: { passed: boolean; label: string }) {
  return (
    <p className={`flex items-center gap-2 ${passed ? "text-emerald-900" : "text-slate-500"}`}>
      <span className={`grid h-4 w-4 place-items-center rounded-full ${passed ? "bg-emerald-100" : "bg-slate-200"}`} aria-hidden="true">{passed ? <Check size={11} /> : <X size={10} />}</span>
      {label}
    </p>
  );
}