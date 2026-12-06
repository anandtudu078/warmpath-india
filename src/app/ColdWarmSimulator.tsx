"use client";

import { useState } from "react";
import { ArrowDown, ArrowRight, Check, Mail, Sparkles } from "lucide-react";

const traits = ["BIT Sindri", "Fintech", "Next.js"];
type IntroMode = "cold" | "warm";

const warmOpenings: Record<string, string> = {
  "BIT Sindri": "I noticed BIT Sindri is part of your story too. I’d love to hear what your path after campus has looked like.",
  Fintech: "I’ve been exploring fintech too, and your perspective on the space caught my eye. Would you be open to a short chat?",
  "Next.js": "I’m building with Next.js as well, and it’s always nice to meet someone who enjoys the same tools. Could I ask you a couple of questions?",
};

export function ColdWarmSimulator() {
  const [mode, setMode] = useState<IntroMode>("warm");
  const [trait, setTrait] = useState(traits[0]);
  const isWarm = mode === "warm";

  return (
    <div className="relative mx-auto w-full max-w-xl">
      <div className="simulator-glow simulator-glow-warm absolute -left-7 top-10 h-40 w-40 rounded-full" />
      <div className="simulator-glow simulator-glow-cool absolute -right-4 bottom-0 h-48 w-48 rounded-full" />
      <section className="relative overflow-hidden rounded-[2rem] border border-slate-200 bg-white p-5 shadow-[0_30px_90px_-40px_rgba(27,54,41,0.35)] sm:p-7" aria-label="Cold versus warm introduction simulator">
        <div className="flex items-start justify-between gap-4">
          <div>
            <p className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-[0.18em] text-emerald-800">
              <Sparkles size={14} /> Try the difference
            </p>
            <h2 className="mt-2 text-2xl font-semibold tracking-tight text-slate-950">Cold vs. warm</h2>
          </div>
          <span className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl bg-emerald-50 text-emerald-900"><Mail size={20} /></span>
        </div>

        <div className="mt-5 grid grid-cols-2 rounded-2xl bg-slate-100 p-1" role="group" aria-label="Choose an intro style">
          <button
            type="button"
            onClick={() => setMode("cold")}
            aria-pressed={!isWarm}
            className={`rounded-xl px-3 py-3 text-left text-xs font-semibold transition sm:text-sm ${!isWarm ? "bg-white text-slate-900 shadow-sm" : "text-slate-500 hover:text-slate-800"}`}
          >
            Generic Cold Blast <span className="mt-1 block text-[11px] font-medium text-slate-400">Ignored</span>
          </button>
          <button
            type="button"
            onClick={() => setMode("warm")}
            aria-pressed={isWarm}
            className={`rounded-xl px-3 py-3 text-left text-xs font-semibold transition sm:text-sm ${isWarm ? "bg-emerald-900 text-white shadow-sm" : "text-slate-500 hover:text-slate-800"}`}
          >
            WarmPath Intro <span className={`mt-1 block text-[11px] font-medium ${isWarm ? "text-emerald-100" : "text-slate-400"}`}>Replied</span>
          </button>
        </div>

        <div className="mt-5">
          <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Choose a shared thread</p>
          <div className="mt-2 flex flex-wrap gap-2">
            {traits.map((value) => (
              <button
                key={value}
                type="button"
                onClick={() => setTrait(value)}
                aria-pressed={trait === value}
                className={`inline-flex items-center gap-1.5 rounded-full border px-3.5 py-2 text-xs font-semibold transition ${trait === value ? "border-emerald-800 bg-emerald-50 text-emerald-950" : "border-slate-200 bg-white text-slate-600 hover:border-emerald-700"}`}
              >
                {trait === value && <Check size={13} aria-hidden="true" />}{value}
              </button>
            ))}
          </div>
        </div>

        <div className="mt-5 flex items-center gap-2 px-1 text-[11px] font-semibold uppercase tracking-wide text-slate-400" aria-hidden="true">
          <span>You</span><ArrowRight size={13} /><span className={isWarm ? "text-emerald-800" : ""}>{isWarm ? trait : "No shared thread"}</span><ArrowRight size={13} /><span>Contact</span>
        </div>

        <article className={`mt-3 rounded-2xl border p-5 transition-colors ${isWarm ? "border-emerald-100 bg-[#f7faf7]" : "border-slate-200 bg-slate-50"}`} aria-live="polite">
          <div className="flex items-center justify-between gap-3">
            <span className="text-xs font-semibold text-slate-500">Subject</span>
            <span className={`rounded-full px-2.5 py-1 text-[10px] font-bold uppercase tracking-wide ${isWarm ? "bg-emerald-100 text-emerald-900" : "bg-slate-200 text-slate-600"}`}>
              {isWarm ? "A reason to connect" : "Mass email"}
            </span>
          </div>
          <p className="mt-1 font-semibold text-slate-900">{isWarm ? `A quick ${trait} connection` : "Exploring opportunities"}</p>
          <div className="my-4 h-px bg-slate-200" />
          <p className="text-sm font-medium text-slate-700">Hi there,</p>
          <p className="mt-2 min-h-[4.5rem] text-sm leading-6 text-slate-600">
            {isWarm
              ? warmOpenings[trait]
              : "I’m reaching out to lots of people in the industry. I’m exploring opportunities and would love to connect if you have time."}
          </p>
          {!isWarm && <p className="mt-2 text-xs text-slate-400">The selected “{trait}” thread is not used in this generic message.</p>}
          <p className="mt-4 text-sm text-slate-500">Best,<br />Your name</p>
        </article>
        <p className="mt-4 flex items-center gap-2 text-xs leading-5 text-slate-500"><ArrowDown size={14} className="shrink-0 text-emerald-800" />Illustrative preview—your real intros are grounded in the profile you choose to share.</p>
      </section>
    </div>
  );
}