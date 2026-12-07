"use client";

import { createPortal } from "react-dom";
import { X } from "lucide-react";

export default function HelpGuideDialog({ onClose }: { onClose: () => void }) {
  const portalTarget = typeof document === "undefined" ? null : document.body;
  if (!portalTarget) return null;

  return createPortal(
    <div className="fixed inset-0 z-[100] grid place-items-center overflow-y-auto bg-slate-950/40 p-4" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose(); }}>
      <section role="dialog" aria-modal="true" aria-labelledby="help-title" className="my-6 w-full max-w-2xl rounded-3xl bg-white p-6 shadow-2xl sm:p-8">
        <div className="flex items-start justify-between gap-4">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.16em] text-emerald-800">WarmPath guide</p>
            <h2 id="help-title" className="mt-2 text-2xl font-semibold tracking-tight text-slate-950">A thoughtful introduction, in four steps</h2>
          </div>
          <button type="button" onClick={onClose} aria-label="Close help" className="grid h-9 w-9 shrink-0 place-items-center rounded-full text-slate-500 hover:bg-slate-100"><X size={18} /></button>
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
          <button type="button" onClick={onClose} className="rounded-full bg-emerald-900 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-emerald-800">Got it</button>
        </div>
      </section>
    </div>,
    portalTarget,
  );
}