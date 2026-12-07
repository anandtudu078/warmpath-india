"use client";

import { useRef, useState, type MouseEvent } from "react";
import { createPortal } from "react-dom";
import { X } from "lucide-react";
import {
  EMAIL_TEMPLATE_STORAGE_KEY,
  EMAIL_TEMPLATE_STYLES,
  EMAIL_TEMPLATE_VARIABLES,
  emailWordCount,
  parseEmailTemplateSettings,
  renderEmailTemplate,
  type EmailTemplateKind,
  type EmailTemplateSettings,
  type EmailTemplateStyle,
} from "@/lib/email-template";

export type TemplatePreviewContact = {
  id: string;
  name: string;
  role: string;
  company: string;
  email: string;
  matchReason: string;
  badges: string[];
};

const styleNames: Record<EmailTemplateStyle, string> = {
  COFFEE_CHAT: "Coffee Chat",
  REFERRAL_ASK: "Referral Ask",
  DIRECT_INTRO: "Direct Intro",
};

const samplePreviewContact: TemplatePreviewContact = {
  id: "sample",
  name: "Priya Nair",
  role: "VP Engineering",
  company: "Razorpay",
  email: "",
  matchReason: "Shared signals: Fintech; Next.js.",
  badges: ["Industry · Fintech", "Skill · Next.js"],
};

function readTemplateSettings() {
  try {
    const saved = window.localStorage.getItem(EMAIL_TEMPLATE_STORAGE_KEY);
    return parseEmailTemplateSettings(saved ? JSON.parse(saved) : null);
  } catch {
    return parseEmailTemplateSettings(null);
  }
}

export default function EmailTemplateDialog({
  contacts,
  senderName,
  senderEmail,
  unsentDraftCount,
  onClose,
  onSaved,
}: {
  contacts: TemplatePreviewContact[];
  senderName: string;
  senderEmail: string;
  unsentDraftCount: number;
  onClose: () => void;
  onSaved: (message: string) => void;
}) {
  const [settings, setSettings] = useState<EmailTemplateSettings>(readTemplateSettings);
  const [activeTemplateKind, setActiveTemplateKind] = useState<EmailTemplateKind>(() => readTemplateSettings().style);
  const [previewContactId, setPreviewContactId] = useState(contacts[0]?.id ?? "");
  const [previewFollowUpStep, setPreviewFollowUpStep] = useState<2 | 3>(2);
  const [applyToExisting, setApplyToExisting] = useState(false);
  const [templateBusy, setTemplateBusy] = useState(false);
  const [templateError, setTemplateError] = useState("");
  const subjectEditorRef = useRef<HTMLInputElement>(null);
  const bodyEditorRef = useRef<HTMLTextAreaElement>(null);
  const activeEditorRef = useRef<"subject" | "body">("body");

  function updateActiveTemplate(field: "subject" | "body", value: string) {
    setSettings((current) => ({
      ...current,
      templates: {
        ...current.templates,
        [activeTemplateKind]: { ...current.templates[activeTemplateKind], [field]: value },
      },
    }));
  }

  function insertTemplateVariable(variable: string) {
    const field = activeEditorRef.current;
    const editor = field === "subject" ? subjectEditorRef.current : bodyEditorRef.current;
    const content = settings.templates[activeTemplateKind][field];
    const start = editor?.selectionStart ?? content.length;
    const end = editor?.selectionEnd ?? content.length;
    const next = `${content.slice(0, start)}${variable}${content.slice(end)}`;
    updateActiveTemplate(field, next);
    window.requestAnimationFrame(() => {
      const updatedEditor = field === "subject" ? subjectEditorRef.current : bodyEditorRef.current;
      updatedEditor?.focus();
      updatedEditor?.setSelectionRange(start + variable.length, start + variable.length);
    });
  }

  async function saveTemplate() {
    const cleanSettings = parseEmailTemplateSettings(settings);

    try {
      window.localStorage.setItem(EMAIL_TEMPLATE_STORAGE_KEY, JSON.stringify(cleanSettings));
      setSettings(cleanSettings);
    } catch {
      setTemplateError("Could not save your template preferences in this browser.");
      return;
    }

    setTemplateBusy(true);
    setTemplateError("");
    let updatedCount = 0;
    if (applyToExisting) {
      try {
        const response = await fetch("/api/drafts/templates/apply", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ emailTemplate: cleanSettings }),
        });
        const result = await response.json() as { error?: string; updated?: number };
        if (!response.ok || typeof result.updated !== "number") {
          setTemplateError(result.error ?? "Existing unsent drafts could not be updated. Your template was saved for future drafts.");
          return;
        }
        updatedCount = result.updated;
      } catch {
        setTemplateError("A network issue interrupted the update. Your template was saved for future drafts; existing drafts were not changed.");
        return;
      } finally {
        setTemplateBusy(false);
      }
    } else {
      setTemplateBusy(false);
    }

    onSaved(applyToExisting
      ? `Saved for future drafts and updated ${updatedCount} unsent draft${updatedCount === 1 ? "" : "s"}. Sent messages were left unchanged.`
      : "Saved on this device. Future drafts will use these templates.");
  }

  const previewContact = contacts.find(({ id }) => id === previewContactId) ?? contacts[0] ?? samplePreviewContact;
  const preview = renderEmailTemplate({
    settings,
    contactName: previewContact.name,
    company: previewContact.company,
    sharedSignals: previewContact.badges,
    matchReason: previewContact.matchReason,
    senderName,
    senderEmail,
    kind: activeTemplateKind,
    followUpStep: previewFollowUpStep,
  });
  const previewWordCount = emailWordCount(`${preview.subject} ${preview.body}`);

  function closeOnBackdrop(event: MouseEvent<HTMLDivElement>) {
    if (event.target === event.currentTarget) onClose();
  }

  const portalTarget = typeof document === "undefined" ? null : document.body;
  if (!portalTarget) return null;

  return createPortal(
    <div
      className="fixed inset-0 z-[100] grid place-items-center overflow-y-auto bg-slate-950/40 p-4"
      role="presentation"
      onMouseDown={closeOnBackdrop}
    >
      <section role="dialog" aria-modal="true" aria-labelledby="email-template-title" className="my-6 max-h-[90vh] w-full max-w-4xl overflow-y-auto rounded-3xl bg-white p-6 shadow-2xl sm:p-8">
        <div className="flex items-start justify-between gap-4">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.16em] text-emerald-800">Draft preferences</p>
            <h2 id="email-template-title" className="mt-2 text-2xl font-semibold tracking-tight text-slate-950">Email Template</h2>
            <p className="mt-2 text-sm leading-6 text-slate-600">Edit each style, then preview the result before using it. Switching styles preserves your edits to the other templates.</p>
          </div>
          <button type="button" onClick={onClose} aria-label="Close email template" className="grid h-9 w-9 shrink-0 place-items-center rounded-full text-slate-500 hover:bg-slate-100"><X size={18} /></button>
        </div>
        <fieldset className="mt-6">
          <legend className="text-sm font-semibold text-slate-800">Template style</legend>
          <div className="mt-3 grid gap-2 sm:grid-cols-4">
            {EMAIL_TEMPLATE_STYLES.map((style) => (
              <button
                key={style}
                type="button"
                aria-pressed={activeTemplateKind === style}
                onClick={() => {
                  setSettings((current) => ({ ...current, style }));
                  setActiveTemplateKind(style);
                  setTemplateError("");
                }}
                className={`rounded-2xl border px-3 py-3 text-sm font-semibold transition ${activeTemplateKind === style ? "border-emerald-800 bg-emerald-50 text-emerald-950" : "border-slate-200 text-slate-700 hover:border-slate-300"}`}
              >
                {styleNames[style]}
              </button>
            ))}
            <button
              type="button"
              aria-pressed={activeTemplateKind === "FOLLOW_UP"}
              onClick={() => { setActiveTemplateKind("FOLLOW_UP"); setTemplateError(""); }}
              className={`rounded-2xl border px-3 py-3 text-sm font-semibold transition ${activeTemplateKind === "FOLLOW_UP" ? "border-emerald-800 bg-emerald-50 text-emerald-950" : "border-slate-200 text-slate-700 hover:border-slate-300"}`}
            >
              Follow-Up
            </button>
          </div>
        </fieldset>

        {activeTemplateKind === "FOLLOW_UP" && (
          <div className="mt-4 flex flex-wrap items-center gap-2" aria-label="Follow-up preview timing">
            <span className="text-xs font-semibold uppercase tracking-wide text-slate-500">Preview step</span>
            {([2, 3] as const).map((step) => (
              <button key={step} type="button" aria-pressed={previewFollowUpStep === step} onClick={() => setPreviewFollowUpStep(step)} className={`rounded-full border px-3 py-1.5 text-xs font-semibold ${previewFollowUpStep === step ? "border-emerald-800 bg-emerald-50 text-emerald-950" : "border-slate-200 text-slate-600"}`}>
                Day +{step === 2 ? 4 : 9}
              </button>
            ))}
          </div>
        )}

        <div className="mt-5 grid gap-5 lg:grid-cols-[1fr_0.9fr]">
          <div className="min-w-0 space-y-4">
            <label className="block text-sm font-semibold text-slate-800" htmlFor="email-template-subject">Subject template
              <input
                ref={subjectEditorRef}
                id="email-template-subject"
                value={settings.templates[activeTemplateKind].subject}
                maxLength={200}
                onFocus={() => { activeEditorRef.current = "subject"; }}
                onSelect={() => { activeEditorRef.current = "subject"; }}
                onChange={(event) => updateActiveTemplate("subject", event.target.value)}
                className="mt-2 h-11 w-full rounded-xl border border-slate-200 px-3 font-normal outline-none transition focus:border-emerald-700 focus:ring-2 focus:ring-emerald-900/10"
              />
            </label>
            <label className="block text-sm font-semibold text-slate-800" htmlFor="email-template-body">Body template
              <textarea
                ref={bodyEditorRef}
                id="email-template-body"
                value={settings.templates[activeTemplateKind].body}
                maxLength={4_000}
                rows={9}
                onFocus={() => { activeEditorRef.current = "body"; }}
                onSelect={() => { activeEditorRef.current = "body"; }}
                onChange={(event) => updateActiveTemplate("body", event.target.value)}
                className="mt-2 w-full resize-y rounded-xl border border-slate-200 px-3 py-3 font-normal leading-6 outline-none transition focus:border-emerald-700 focus:ring-2 focus:ring-emerald-900/10"
              />
            </label>
            <div>
              <p className="text-xs font-semibold text-slate-600">Insert merge variable into the active field</p>
              <div className="mt-2 flex flex-wrap gap-2">
                {EMAIL_TEMPLATE_VARIABLES.map((variable) => (
                  <button key={variable} type="button" onMouseDown={(event) => event.preventDefault()} onClick={() => insertTemplateVariable(variable)} className="rounded-full border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-medium text-slate-700 hover:border-emerald-700 hover:text-emerald-900">
                    {variable}
                  </button>
                ))}
              </div>
              {activeTemplateKind === "FOLLOW_UP" && <p className="mt-2 text-xs text-slate-500">Use <code>{"{{followUpContext}}"}</code> to adapt copy for Day +4 and Day +9.</p>}
            </div>
          </div>

          <div className="min-w-0 space-y-4">
            <label className="block text-sm font-semibold text-slate-800" htmlFor="template-preview-contact">Live contact preview
              <select id="template-preview-contact" value={contacts.length ? previewContact.id : "sample"} onChange={(event) => setPreviewContactId(event.target.value)} className="mt-2 h-11 w-full rounded-xl border border-slate-200 bg-white px-3 font-normal outline-none focus:border-emerald-700 focus:ring-2 focus:ring-emerald-900/10">
                {contacts.length > 0
                  ? contacts.map((contact) => <option key={contact.id} value={contact.id}>{contact.name} · {contact.company}</option>)
                  : <option value="sample">Sample contact · Priya Nair</option>}
              </select>
            </label>
            <section className="rounded-2xl border border-slate-200 bg-slate-50 p-4" aria-live="polite" aria-label="Rendered email preview">
              <p className="text-xs text-slate-500">{previewContact.name} · {previewContact.role} at {previewContact.company}</p>
              <p className="mt-3 text-xs font-semibold uppercase tracking-wide text-slate-500">Subject</p>
              <p className="mt-1 text-sm font-semibold text-slate-900">{preview.subject || "Your subject preview"}</p>
              <p className="mt-4 text-xs font-semibold uppercase tracking-wide text-slate-500">Message</p>
              <p className="mt-1 whitespace-pre-line text-sm leading-6 text-slate-700">{preview.body || "Your message preview"}</p>
              <p className={`mt-4 text-xs font-semibold ${previewWordCount >= (activeTemplateKind === "FOLLOW_UP" ? 60 : 100) ? "text-amber-700" : "text-emerald-800"}`}>
                {previewWordCount} words · {activeTemplateKind === "FOLLOW_UP" ? "keep follow-ups under 60" : "keep the email under 100"}
              </p>
            </section>
            <label className="flex cursor-pointer items-start gap-3 rounded-2xl border border-slate-200 p-4 text-sm text-slate-700">
              <input type="checkbox" checked={applyToExisting} onChange={(event) => setApplyToExisting(event.target.checked)} className="mt-1 h-4 w-4 accent-emerald-900" />
              <span><span className="font-semibold text-slate-900">Also update existing unsent drafts</span><span className="mt-1 block text-xs leading-5 text-slate-500">Applies to drafts awaiting review or scheduled, including Day +4 / Day +9 follow-ups. Sent messages are never changed{unsentDraftCount > 0 ? ` (${unsentDraftCount} in this review queue)` : ""}.</span></span>
            </label>
          </div>
        </div>

        <div className="mt-5 grid gap-4 sm:grid-cols-2">
          <label className="block text-sm font-semibold text-slate-800" htmlFor="email-sign-off">Custom sign-off <span className="font-normal text-slate-500">(optional)</span>
            <textarea id="email-sign-off" value={settings.signOff} maxLength={160} rows={2} onChange={(event) => setSettings((current) => ({ ...current, signOff: event.target.value }))} placeholder="Best,\n{{senderName}}" className="mt-2 w-full rounded-xl border border-slate-200 px-3 py-2 font-normal outline-none transition focus:border-emerald-700 focus:ring-2 focus:ring-emerald-900/10" />
          </label>
          <label className="block text-sm font-semibold text-slate-800" htmlFor="email-cta">Custom call to action <span className="font-normal text-slate-500">(optional)</span>
            <input id="email-cta" value={settings.cta} maxLength={160} onChange={(event) => setSettings((current) => ({ ...current, cta: event.target.value }))} placeholder="Would you be open to a short chat?" className="mt-2 h-11 w-full rounded-xl border border-slate-200 px-3 font-normal outline-none transition focus:border-emerald-700 focus:ring-2 focus:ring-emerald-900/10" />
          </label>
        </div>
        {templateError && <p role="alert" className="mt-4 rounded-xl bg-rose-50 px-3 py-2 text-sm text-rose-800">{templateError}</p>}
        <div className="mt-6 flex flex-wrap justify-end gap-3">
          <button type="button" onClick={onClose} disabled={templateBusy} className="rounded-full border border-slate-200 px-5 py-2.5 text-sm font-semibold text-slate-700 disabled:opacity-50">Cancel</button>
          <button type="button" onClick={() => void saveTemplate()} disabled={templateBusy} className="rounded-full bg-emerald-900 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-emerald-800 disabled:cursor-wait disabled:opacity-60">{templateBusy ? "Saving…" : applyToExisting ? "Save & update unsent drafts" : "Save templates"}</button>
        </div>
      </section>
    </div>,
    portalTarget,
  );
}