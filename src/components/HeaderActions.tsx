"use client";

import Link from "next/link";
import { useState, type MouseEvent } from "react";
import { signOut } from "next-auth/react";
import { HelpCircle, LogOut, Mail, Settings, X } from "lucide-react";
import {
  DEFAULT_EMAIL_TEMPLATE_SETTINGS,
  EMAIL_TEMPLATE_STORAGE_KEY,
  EMAIL_TEMPLATE_STYLES,
  parseEmailTemplateSettings,
  type EmailTemplateSettings,
  type EmailTemplateStyle,
} from "@/lib/email-template";

const actionClassName = "inline-flex h-9 shrink-0 items-center justify-center gap-1.5 rounded-full border border-slate-200 bg-white px-1.5 text-xs font-semibold text-slate-700 transition hover:border-emerald-700 hover:bg-emerald-50 hover:text-emerald-950 sm:h-10 sm:px-3";

const styleNames: Record<EmailTemplateStyle, string> = {
  COFFEE_CHAT: "Coffee Chat",
  REFERRAL_ASK: "Referral Ask",
  DIRECT_INTRO: "Direct Intro",
};

export function HeaderActions() {
  const [dialog, setDialog] = useState<"template" | "help" | null>(null);
  const [settings, setSettings] = useState<EmailTemplateSettings>(DEFAULT_EMAIL_TEMPLATE_SETTINGS);
  const [saveMessage, setSaveMessage] = useState("");

  function openTemplate() {
    try {
      const saved = window.localStorage.getItem(EMAIL_TEMPLATE_STORAGE_KEY);
      setSettings(saved ? parseEmailTemplateSettings(JSON.parse(saved)) : DEFAULT_EMAIL_TEMPLATE_SETTINGS);
    } catch {
      setSettings(DEFAULT_EMAIL_TEMPLATE_SETTINGS);
    }

    setSaveMessage("");
    setDialog("template");
  }

  function saveTemplate() {
    const cleanSettings = parseEmailTemplateSettings(settings);

    try {
      window.localStorage.setItem(EMAIL_TEMPLATE_STORAGE_KEY, JSON.stringify(cleanSettings));
      setSettings(cleanSettings);
      setSaveMessage("Saved on this device. New drafts will use these preferences.");
      setDialog(null);
    } catch {
      setSaveMessage("Could not save your template preferences in this browser.");
    }
  }

  function closeOnBackdrop(event: MouseEvent<HTMLDivElement>) {
    if (event.target === event.currentTarget) {
      setDialog(null);
    }
  }

  return (
    <>
      <div className="flex shrink-0 items-center gap-1 sm:gap-2" aria-label="Account actions">
        <button type="button" onClick={openTemplate} className={actionClassName} title="Email Template" aria-label="Email Template">
          <Mail size={16} aria-hidden="true" />
          <span className="hidden xl:inline">Email Template</span>
        </button>
        <Link href="/onboarding" className={actionClassName} title="Settings" aria-label="Settings">
          <Settings size={16} aria-hidden="true" />
          <span className="hidden xl:inline">Settings</span>
        </Link>
        <button type="button" onClick={() => setDialog("help")} className={actionClassName} title="Help" aria-label="Help">
          <HelpCircle size={16} aria-hidden="true" />
          <span className="hidden xl:inline">Help</span>
        </button>
        <button type="button" onClick={() => void signOut({ callbackUrl: "/" })} className={actionClassName} title="Sign out" aria-label="Sign out">
          <LogOut size={16} aria-hidden="true" />
          <span className="hidden xl:inline">Sign out</span>
        </button>
      </div>

      {dialog && (
        <div
          className="fixed inset-0 z-50 grid place-items-center overflow-y-auto bg-slate-950/40 p-4"
          role="presentation"
          onMouseDown={closeOnBackdrop}
        >
          {dialog === "template" ? (
            <section role="dialog" aria-modal="true" aria-labelledby="email-template-title" className="my-6 w-full max-w-xl rounded-3xl bg-white p-6 shadow-2xl sm:p-8">
              <div className="flex items-start justify-between gap-4">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-[0.16em] text-emerald-800">Draft preferences</p>
                  <h2 id="email-template-title" className="mt-2 text-2xl font-semibold tracking-tight text-slate-950">Email Template</h2>
                  <p className="mt-2 text-sm leading-6 text-slate-600">Choose a tone and optional closing details for future AI drafts.</p>
                </div>
                <button type="button" onClick={() => setDialog(null)} aria-label="Close email template" className="grid h-9 w-9 shrink-0 place-items-center rounded-full text-slate-500 hover:bg-slate-100"><X size={18} /></button>
              </div>
              <fieldset className="mt-6">
                <legend className="text-sm font-semibold text-slate-800">Style</legend>
                <div className="mt-3 grid gap-2 sm:grid-cols-3">
                  {EMAIL_TEMPLATE_STYLES.map((style) => (
                    <button
                      key={style}
                      type="button"
                      aria-pressed={settings.style === style}
                      onClick={() => setSettings((current) => ({ ...current, style }))}
                      className={`rounded-2xl border px-3 py-3 text-sm font-semibold transition ${settings.style === style ? "border-emerald-800 bg-emerald-50 text-emerald-950" : "border-slate-200 text-slate-700 hover:border-slate-300"}`}
                    >
                      {styleNames[style]}
                    </button>
                  ))}
                </div>
              </fieldset>
              <label className="mt-5 block text-sm font-semibold text-slate-800" htmlFor="email-sign-off">
                Custom sign-off <span className="font-normal text-slate-500">(optional)</span>
                <input
                  id="email-sign-off"
                  value={settings.signOff}
                  maxLength={160}
                  onChange={(event) => setSettings((current) => ({ ...current, signOff: event.target.value }))}
                  placeholder="Best, [Your name]"
                  className="mt-2 h-11 w-full rounded-xl border border-slate-200 px-3 font-normal outline-none transition focus:border-emerald-700 focus:ring-2 focus:ring-emerald-900/10"
                />
              </label>
              <label className="mt-4 block text-sm font-semibold text-slate-800" htmlFor="email-cta">
                Custom call to action <span className="font-normal text-slate-500">(optional)</span>
                <input
                  id="email-cta"
                  value={settings.cta}
                  maxLength={160}
                  onChange={(event) => setSettings((current) => ({ ...current, cta: event.target.value }))}
                  placeholder="Would you be open to a short chat?"
                  className="mt-2 h-11 w-full rounded-xl border border-slate-200 px-3 font-normal outline-none transition focus:border-emerald-700 focus:ring-2 focus:ring-emerald-900/10"
                />
              </label>
              {saveMessage && <p role="status" className="mt-4 text-sm text-slate-600">{saveMessage}</p>}
              <div className="mt-6 flex justify-end gap-3">
                <button type="button" onClick={() => setDialog(null)} className="rounded-full border border-slate-200 px-5 py-2.5 text-sm font-semibold text-slate-700">Cancel</button>
                <button type="button" onClick={saveTemplate} className="rounded-full bg-emerald-900 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-emerald-800">Save template</button>
              </div>
            </section>
          ) : (
            <section role="dialog" aria-modal="true" aria-labelledby="help-title" className="my-6 w-full max-w-2xl rounded-3xl bg-white p-6 shadow-2xl sm:p-8">
              <div className="flex items-start justify-between gap-4">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-[0.16em] text-emerald-800">WarmPath guide</p>
                  <h2 id="help-title" className="mt-2 text-2xl font-semibold tracking-tight text-slate-950">A thoughtful introduction, in four steps</h2>
                </div>
                <button type="button" onClick={() => setDialog(null)} aria-label="Close help" className="grid h-9 w-9 shrink-0 place-items-center rounded-full text-slate-500 hover:bg-slate-100"><X size={18} /></button>
              </div>
              <ol className="mt-6 space-y-4 text-sm leading-6 text-slate-600">
                <li><strong className="text-slate-900">1. Build your profile.</strong> Add a resume and bio so WarmPath can find relevant shared signals.</li>
                <li><strong className="text-slate-900">2. Find connections.</strong> Add contacts or import a CSV, then select people with a meaningful match.</li>
                <li><strong className="text-slate-900">3. Generate and review.</strong> Create drafts, edit every message, and approve or send when you are ready.</li>
                <li><strong className="text-slate-900">4. Track follow-ups.</strong> Use the pipeline to record replies, meeting notes, and coffee chats.</li>
              </ol>
              <div className="mt-6 rounded-2xl bg-emerald-50 p-5">
                <h3 className="font-semibold text-emerald-950">Create a Gmail App Password for automated sending</h3>
                <ol className="mt-3 list-decimal space-y-1.5 pl-5 text-sm leading-6 text-emerald-950/80">
                  <li>Turn on 2-Step Verification for your Google Account.</li>
                  <li><a href="https://myaccount.google.com/apppasswords" target="_blank" rel="noreferrer" className="font-semibold text-emerald-950 underline">Open Google App Passwords</a> and create one for WarmPath.</li>
                  <li>Copy the generated 16-character password (Google may display it with spaces).</li>
                  <li>In Review drafts, open Sending Setup and save your Gmail address and App Password.</li>
                </ol>
                <p className="mt-3 text-xs leading-5 text-emerald-950/70">App passwords are available only for eligible accounts with 2-Step Verification. Keep this password private; do not use your regular Google password.</p>
              </div>
              <div className="mt-6 flex justify-end">
                <button type="button" onClick={() => setDialog(null)} className="rounded-full bg-emerald-900 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-emerald-800">Got it</button>
              </div>
            </section>
          )}
        </div>
      )}
    </>
  );
}