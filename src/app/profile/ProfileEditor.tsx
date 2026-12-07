"use client";

import { useState, type FormEvent } from "react";
import { BadgeCheck, FileText, Lightbulb, Save, Sparkles, Upload } from "lucide-react";
import type { ProfileTraits } from "@/lib/profile-traits";

type ProfileSnapshot = {
  bio: string;
  resumeFileName: string | null;
  resumeText: string | null;
  traits: ProfileTraits;
};

type Optimization = {
  improvements: string[];
  missingKeywords: string[];
  positioningTips: string[];
};

type TraitListKey = "schools" | "companies" | "clubs" | "interests" | "targetRoles" | "skills" | "industries" | "highlights";

const traitFields: Array<{ key: TraitListKey; label: string }> = [
  { key: "schools", label: "Schools" },
  { key: "companies", label: "Companies" },
  { key: "clubs", label: "Communities" },
  { key: "interests", label: "Interests" },
  { key: "targetRoles", label: "Target roles" },
  { key: "skills", label: "Skills" },
  { key: "industries", label: "Industries / domains" },
  { key: "highlights", label: "Projects & highlights" },
];

export function ProfileEditor({ initialProfile }: { initialProfile: ProfileSnapshot | null }) {
  const [bio, setBio] = useState(initialProfile?.bio ?? "");
  const [traits, setTraits] = useState<ProfileTraits>(initialProfile?.traits ?? emptyTraits());
  const [resumeFileName, setResumeFileName] = useState(initialProfile?.resumeFileName ?? null);
  const [resumeText, setResumeText] = useState(initialProfile?.resumeText ?? null);
  const [isSaving, setIsSaving] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const [isOptimizing, setIsOptimizing] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [localOnly, setLocalOnly] = useState(false);
  const [optimization, setOptimization] = useState<Optimization | null>(null);

  function updateList(key: TraitListKey, value: string) {
    setTraits((current) => ({
      ...current,
      [key]: value.split(/\r?\n/).map((item) => item.trim()).filter(Boolean),
    }));
  }

  async function saveProfile(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setIsSaving(true);
    setError("");
    setMessage("");

    try {
      const response = await fetch("/api/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ bio, traits }),
      });
      const result = await response.json() as { error?: string; saved?: boolean; bio?: string; traits?: ProfileTraits };

      if (!response.ok || !result.saved || !result.traits) {
        setError(result.error ?? "Your profile could not be saved.");
        return;
      }

      setBio(result.bio ?? "");
      setTraits(result.traits);
      setLocalOnly(false);
      setMessage("Profile saved. Connection matching will use these updates now.");
    } catch {
      setError("A network issue interrupted saving. Please try again.");
    } finally {
      setIsSaving(false);
    }
  }

  async function replaceResume(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const formData = new FormData(form);
    const resume = formData.get("resume");
    if (!(resume instanceof File) || resume.size === 0) {
      setError("Choose a PDF resume to upload.");
      return;
    }

    formData.set("bio", bio);
    setIsUploading(true);
    setError("");
    setMessage("");
    setLocalOnly(false);

    try {
      const response = await fetch("/api/profile/parse", { method: "POST", body: formData });
      const result = await response.json() as { error?: string; message?: string; saved?: boolean; traits?: ProfileTraits; resumeFileName?: string; resumeText?: string };

      if (!response.ok || !result.traits) {
        setError(result.error ?? "The new resume could not be parsed.");
        return;
      }

      setTraits(result.traits);
      setResumeFileName(result.resumeFileName ?? resume.name);
      setResumeText(result.resumeText ?? null);
      setOptimization(null);
      setLocalOnly(result.saved === false);
      setMessage(result.saved === false ? result.message ?? "Resume parsed, but the profile could not be saved." : "Resume replaced and profile traits refreshed.");
      form.reset();
    } catch {
      setError("A network issue interrupted the upload. Please try again.");
    } finally {
      setIsUploading(false);
    }
  }

  async function optimizeResume() {
    setIsOptimizing(true);
    setError("");
    setMessage("");
    setOptimization(null);

    try {
      const response = await fetch("/api/profile/optimize", { method: "POST" });
      const result = await response.json() as Partial<Optimization> & { error?: string };

      if (!response.ok || !result.improvements || !result.missingKeywords || !result.positioningTips) {
        setError(result.error ?? "Resume suggestions could not be generated.");
        return;
      }

      setOptimization({
        improvements: result.improvements,
        missingKeywords: result.missingKeywords,
        positioningTips: result.positioningTips,
      });
    } catch {
      setError("A network issue interrupted resume optimization.");
    } finally {
      setIsOptimizing(false);
    }
  }

  return (
    <div className="grid items-start gap-8 xl:grid-cols-[1.1fr_0.9fr]">
      <div className="space-y-6">
        <form onSubmit={saveProfile} className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
          <div className="flex items-start gap-3">
            <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-emerald-50 text-emerald-900"><BadgeCheck size={20} /></span>
            <div>
              <h2 className="font-semibold text-slate-950">Profile details</h2>
              <p className="mt-1 text-sm leading-6 text-slate-500">Edit each list with one item per line. These signals influence contact matching.</p>
            </div>
          </div>

          <label htmlFor="profile-bio" className="mt-6 block text-sm font-semibold text-slate-800">Bio</label>
          <textarea id="profile-bio" maxLength={4000} rows={4} value={bio} onChange={(event) => setBio(event.target.value)} placeholder="What are you working toward, and who would you like to meet?" className="mt-2 w-full resize-y rounded-2xl border border-slate-200 px-4 py-3 text-sm leading-6 outline-none transition focus:border-emerald-700 focus:ring-4 focus:ring-emerald-900/5" />

          <label htmlFor="profile-city" className="mt-5 block text-sm font-semibold text-slate-800">City</label>
          <input id="profile-city" maxLength={120} value={traits.city ?? ""} onChange={(event) => setTraits((current) => ({ ...current, city: event.target.value || null }))} placeholder="e.g. Bengaluru" className="mt-2 h-11 w-full rounded-xl border border-slate-200 px-3 text-sm outline-none transition focus:border-emerald-700 focus:ring-4 focus:ring-emerald-900/5" />

          <div className="mt-5 grid gap-4 sm:grid-cols-2">
            {traitFields.map(({ key, label }) => (
              <label key={key} htmlFor={`profile-${key}`} className="block text-sm font-semibold text-slate-800">
                {label}
                <textarea id={`profile-${key}`} rows={3} maxLength={2500} value={traits[key].join("\n")} onChange={(event) => updateList(key, event.target.value)} placeholder="One item per line" className="mt-2 w-full resize-y rounded-xl border border-slate-200 px-3 py-2.5 text-sm font-normal leading-5 outline-none transition focus:border-emerald-700 focus:ring-4 focus:ring-emerald-900/5" />
              </label>
            ))}
          </div>

          {error && <p role="alert" className="mt-5 rounded-xl bg-rose-50 px-4 py-3 text-sm text-rose-800">{error}</p>}
          {message && <p role="status" className={`mt-5 rounded-xl px-4 py-3 text-sm ${localOnly ? "bg-amber-50 text-amber-900" : "bg-emerald-50 text-emerald-900"}`}>{message}</p>}
          <button type="submit" disabled={isSaving} className="mt-6 inline-flex h-11 items-center gap-2 rounded-full bg-emerald-900 px-5 text-sm font-semibold text-white transition hover:bg-emerald-800 disabled:cursor-wait disabled:opacity-60">
            <Save size={16} />{isSaving ? "Saving…" : "Save Changes"}
          </button>
        </form>

        <section className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
          <div className="flex items-start gap-3">
            <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-emerald-50 text-emerald-900"><Upload size={19} /></span>
            <div>
              <h2 className="font-semibold text-slate-950">Resume PDF</h2>
              <p className="mt-1 text-sm leading-6 text-slate-500">{resumeFileName ? `Current file: ${resumeFileName}` : "No resume uploaded yet."} Uploading a new PDF replaces the saved resume and refreshes extracted traits.</p>
            </div>
          </div>
          <form onSubmit={replaceResume} className="mt-5 flex flex-col gap-3 sm:flex-row sm:items-end">
            <label htmlFor="replacement-resume" className="min-w-0 flex-1 text-sm font-semibold text-slate-800">
              Upload New Resume PDF
              <input id="replacement-resume" name="resume" type="file" accept="application/pdf,.pdf" required className="mt-2 block w-full cursor-pointer rounded-xl border border-dashed border-slate-300 bg-slate-50 px-3 py-3 text-xs text-slate-600 file:mr-3 file:rounded-full file:border-0 file:bg-emerald-900 file:px-3 file:py-2 file:text-xs file:font-semibold file:text-white" />
            </label>
            <button type="submit" disabled={isUploading} className="inline-flex h-11 shrink-0 items-center justify-center gap-2 rounded-full border border-emerald-900 px-5 text-sm font-semibold text-emerald-950 transition hover:bg-emerald-50 disabled:opacity-60">
              <Upload size={15} />{isUploading ? "Reading PDF…" : "Replace resume"}
            </button>
          </form>
          {resumeText && (
            <details className="mt-5 rounded-2xl bg-slate-50 p-4">
              <summary className="flex cursor-pointer list-none items-center gap-2 text-sm font-semibold text-slate-700"><FileText size={16} /> View extracted resume text</summary>
              <pre className="mt-3 max-h-72 overflow-auto whitespace-pre-wrap text-xs leading-5 text-slate-600">{resumeText}</pre>
            </details>
          )}
        </section>
      </div>

      <aside className="space-y-6">
        <section className="rounded-3xl border border-emerald-900/10 bg-[#e8efe8] p-6 sm:p-8">
          <span className="grid h-10 w-10 place-items-center rounded-xl bg-white text-emerald-900"><Sparkles size={20} /></span>
          <h2 className="mt-4 text-xl font-semibold tracking-tight text-slate-950">Optimize Resume with AI</h2>
          <p className="mt-2 text-sm leading-6 text-slate-600">Get practical improvements, relevant missing keywords, and outreach positioning tips based on your saved resume and target roles.</p>
          <button type="button" onClick={optimizeResume} disabled={!resumeText || isOptimizing} className="mt-5 inline-flex h-11 items-center gap-2 rounded-full bg-emerald-900 px-5 text-sm font-semibold text-white transition hover:bg-emerald-800 disabled:cursor-not-allowed disabled:opacity-50">
            <Lightbulb size={16} />{isOptimizing ? "Reviewing resume…" : "Get AI suggestions"}
          </button>
          {!resumeText && <p className="mt-3 text-xs leading-5 text-slate-500">Upload a text-based PDF resume to enable optimization.</p>}
        </section>

        {optimization && (
          <section className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
            <p className="text-xs font-semibold uppercase tracking-[0.14em] text-emerald-800">Your review</p>
            <h2 className="mt-2 text-xl font-semibold text-slate-950">Ideas to strengthen your story</h2>
            <SuggestionList title="Improvements" suggestions={optimization.improvements} />
            <SuggestionList title="Keywords to consider" suggestions={optimization.missingKeywords} />
            <SuggestionList title="Outreach positioning" suggestions={optimization.positioningTips} />
            <p className="mt-5 text-xs leading-5 text-slate-500">Suggestions are AI-generated; verify accuracy and only use changes that reflect your experience.</p>
          </section>
        )}
      </aside>
    </div>
  );
}

function emptyTraits(): ProfileTraits {
  return {
    schools: [],
    companies: [],
    clubs: [],
    city: null,
    interests: [],
    targetRoles: [],
    skills: [],
    industries: [],
    highlights: [],
  };
}

function SuggestionList({ title, suggestions }: { title: string; suggestions: string[] }) {
  return (
    <div className="mt-5">
      <h3 className="text-sm font-semibold text-slate-800">{title}</h3>
      {suggestions.length > 0 ? (
        <ul className="mt-2 list-disc space-y-2 pl-5 text-sm leading-6 text-slate-600">
          {suggestions.map((suggestion, index) => <li key={`${title}-${index}`}>{suggestion}</li>)}
        </ul>
      ) : <p className="mt-2 text-sm text-slate-500">No suggestions for this category.</p>}
    </div>
  );
}