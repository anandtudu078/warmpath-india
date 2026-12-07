"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import type { ProfileTraits } from "@/lib/profile-traits";

export function ResumeProfileForm({ initialBio }: { initialBio: string }) {
  const [bio, setBio] = useState(initialBio);
  const [traits, setTraits] = useState<ProfileTraits | null>(null);
  const [error, setError] = useState("");
  const [persistenceMessage, setPersistenceMessage] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setPersistenceMessage("");
    setTraits(null);
    setIsSubmitting(true);

    try {
      const formData = new FormData(event.currentTarget);
      const response = await fetch("/api/profile/parse", {
        method: "POST",
        body: formData,
      });
      const result = (await response.json()) as { error?: string; message?: string; saved?: boolean; traits?: ProfileTraits };

      if (!response.ok || !result.traits) {
        setError(result.error ?? "We could not save your profile. Please try again.");
        return;
      }

      setTraits(result.traits);
      setPersistenceMessage(result.saved === false ? result.message ?? "Your profile was parsed but could not be saved." : "");
    } catch {
      setError("A network issue interrupted the upload. Please try again.");
    } finally {
      setIsSubmitting(false);
    }
  }

  const traitRows: Array<{ label: string; values: string[] }> = traits
    ? [
        { label: "Schools", values: traits.schools },
        { label: "Companies", values: traits.companies },
        { label: "Communities", values: traits.clubs },
        { label: "Interests", values: traits.interests },
        { label: "Roles", values: traits.targetRoles },
        { label: "Skills", values: traits.skills },
        { label: "Industries", values: traits.industries },
        { label: "Highlights", values: traits.highlights },
      ].filter(({ values }) => values.length > 0)
    : [];

  return (
    <div className="grid gap-8 lg:grid-cols-[1.05fr_0.95fr]">
      <form onSubmit={handleSubmit} className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
        <label htmlFor="resume" className="block text-sm font-semibold text-slate-800">
          Resume PDF
        </label>
        <p className="mt-1 text-sm leading-6 text-slate-500">
          We use the text to identify schools, teams, and experiences. Your resume is kept private to your account.
        </p>
        <input
          id="resume"
          name="resume"
          type="file"
          accept="application/pdf,.pdf"
          required
          className="mt-4 block w-full cursor-pointer rounded-2xl border border-dashed border-slate-300 bg-slate-50 px-4 py-5 text-sm text-slate-600 file:mr-4 file:rounded-full file:border-0 file:bg-emerald-900 file:px-4 file:py-2 file:text-sm file:font-semibold file:text-white hover:border-emerald-700"
        />
        <p className="mt-2 text-xs text-slate-400">PDF only · Up to 10 MB</p>

        <label htmlFor="bio" className="mt-8 block text-sm font-semibold text-slate-800">
          A little about you <span className="font-normal text-slate-400">(optional)</span>
        </label>
        <p className="mt-1 text-sm leading-6 text-slate-500">
          Share what you are working toward or the kinds of people you hope to meet.
        </p>
        <textarea
          id="bio"
          name="bio"
          rows={5}
          maxLength={4000}
          value={bio}
          onChange={(event) => setBio(event.target.value)}
          placeholder="I’m exploring roles in early-stage fintech and enjoy helping first-time founders…"
          className="mt-4 w-full resize-y rounded-2xl border border-slate-200 bg-white px-4 py-3 text-sm leading-6 text-slate-800 outline-none transition placeholder:text-slate-400 focus:border-emerald-700 focus:ring-4 focus:ring-emerald-900/5"
        />

        {error && (
          <p role="alert" className="mt-4 rounded-xl bg-rose-50 px-4 py-3 text-sm text-rose-800">
            {error}
          </p>
        )}

        <button
          type="submit"
          disabled={isSubmitting}
          className="mt-6 inline-flex h-12 items-center justify-center rounded-full bg-emerald-900 px-6 text-sm font-semibold text-white transition hover:bg-emerald-800 disabled:cursor-wait disabled:opacity-60"
        >
          {isSubmitting ? "Reading your story…" : "Extract my profile"}
        </button>
      </form>

      <aside className="rounded-3xl border border-emerald-900/10 bg-[#e8efe8] p-6 sm:p-8">
        {traits ? (
          <>
            <p className="text-sm font-semibold uppercase tracking-[0.16em] text-emerald-900">Your story is ready</p>
            <h2 className="mt-3 text-2xl font-semibold tracking-tight text-slate-950">Here are the threads we found.</h2>
            {persistenceMessage && <p role="status" className="mt-3 rounded-xl bg-amber-50 px-4 py-3 text-sm leading-6 text-amber-900">{persistenceMessage}</p>}
            <div className="mt-6 space-y-4">
              {traits.city && <TraitRow label="City" values={[traits.city]} />}
              {traitRows.map(({ label, values }) => (
                <TraitRow key={label} label={label} values={values} />
              ))}
              {!traits.city && traitRows.length === 0 && (
                <p className="text-sm text-slate-600">No clear profile traits were detected. You can still browse all available connections.</p>
              )}
            </div>
            <Link
              href="/contacts"
              className="mt-8 inline-flex h-11 items-center justify-center rounded-full bg-white px-5 text-sm font-semibold text-emerald-950 shadow-sm transition hover:bg-emerald-50"
            >
              Explore your connections
            </Link>
          </>
        ) : (
          <>
            <p className="text-sm font-semibold uppercase tracking-[0.16em] text-emerald-900">Your information stays yours</p>
            <h2 className="mt-3 text-2xl font-semibold tracking-tight text-slate-950">A thoughtful match starts with your context.</h2>
            <p className="mt-4 text-sm leading-7 text-slate-600">
              WarmPath looks for useful overlap in your education, work, community, location, and interests. Your resume is processed securely and is never shown to contacts.
            </p>
            <div className="mt-7 rounded-2xl bg-white/80 p-5">
              <p className="text-sm font-semibold text-slate-800">What we look for</p>
              <div className="mt-4 flex flex-wrap gap-2">
                {["Schools", "Companies", "Communities", "City", "Interests", "Roles", "Skills", "Industries", "Highlights"].map((item) => (
                  <span key={item} className="rounded-full bg-emerald-50 px-3 py-1.5 text-xs font-medium text-emerald-900">
                    {item}
                  </span>
                ))}
              </div>
            </div>
          </>
        )}
      </aside>
    </div>
  );
}

function TraitRow({ label, values }: { label: string; values: string[] }) {
  return (
    <div>
      <p className="text-xs font-semibold uppercase tracking-[0.12em] text-slate-500">{label}</p>
      <p className="mt-1 text-sm leading-6 text-slate-800">{values.join(" · ")}</p>
    </div>
  );
}