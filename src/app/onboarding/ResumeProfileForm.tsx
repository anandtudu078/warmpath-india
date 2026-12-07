"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { Code2, ExternalLink, Star } from "lucide-react";
import type { ProfileTraits, ProofArtifact } from "@/lib/profile-traits";

export function ResumeProfileForm({
  initialBio,
  initialGithubUsername,
  initialProofArtifacts,
}: {
  initialBio: string;
  initialGithubUsername: string;
  initialProofArtifacts: ProofArtifact[];
}) {
  const [bio, setBio] = useState(initialBio);
  const [traits, setTraits] = useState<ProfileTraits | null>(null);
  const [githubUsername, setGithubUsername] = useState(initialGithubUsername);
  const [proofArtifacts, setProofArtifacts] = useState(initialProofArtifacts);
  const [error, setError] = useState("");
  const [persistenceMessage, setPersistenceMessage] = useState("");
  const [githubError, setGithubError] = useState("");
  const [githubMessage, setGithubMessage] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isSyncingGithub, setIsSyncingGithub] = useState(false);

  async function syncGithub() {
    setGithubError("");
    setGithubMessage("");
    setIsSyncingGithub(true);

    try {
      const response = await fetch("/api/profile/github", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username: githubUsername }),
      });
      const result = await response.json() as {
        error?: string;
        message?: string;
        notice?: string;
        saved?: boolean;
        githubUsername?: string;
        proofArtifacts?: ProofArtifact[];
      };

      if (!response.ok) {
        setGithubError(result.error ?? "GitHub repositories could not be loaded. Please try again.");
        return;
      }

      setGithubUsername(result.githubUsername ?? githubUsername);
      setProofArtifacts(result.proofArtifacts ?? []);
      setGithubMessage(result.saved === false
        ? result.message ?? "Repositories loaded, but could not be saved to your profile."
        : result.notice ?? `Synced ${result.proofArtifacts?.length ?? 0} public repositories as matching signals.`);
    } catch {
      setGithubError("A network issue interrupted GitHub sync. Please try again.");
    } finally {
      setIsSyncingGithub(false);
    }
  }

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
      setGithubUsername(result.traits.githubUsername ?? githubUsername);
      setProofArtifacts(result.traits.proofArtifacts ?? proofArtifacts);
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

        <section className="mt-8 rounded-2xl border border-slate-200 bg-slate-50 p-4 sm:col-span-2 sm:p-5" aria-labelledby="github-proof-title">
          <div className="flex items-start gap-3">
            <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-white text-slate-800 shadow-sm"><Code2 size={19} aria-hidden="true" /></span>
            <div className="min-w-0 flex-1">
              <label id="github-proof-title" htmlFor="github-username" className="block text-sm font-semibold text-slate-800">GitHub Username (for Proof-of-Work matching)</label>
              <p className="mt-1 text-xs leading-5 text-slate-500">We read public, non-fork repositories only. Repository languages and topics help identify relevant startup matches.</p>
            </div>
          </div>
          <div className="mt-4 flex flex-col gap-2 sm:flex-row">
            <input
              id="github-username"
              type="text"
              autoComplete="off"
              maxLength={200}
              value={githubUsername}
              onChange={(event) => setGithubUsername(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === "Enter") {
                  event.preventDefault();
                  void syncGithub();
                }
              }}
              placeholder="octocat or https://github.com/octocat"
              className="h-11 min-w-0 flex-1 rounded-xl border border-slate-200 bg-white px-3 text-sm text-slate-800 outline-none focus:border-emerald-700 focus:ring-4 focus:ring-emerald-900/5"
            />
            <button
              type="button"
              onClick={() => void syncGithub()}
              disabled={isSyncingGithub || !githubUsername.trim()}
              className="inline-flex h-11 shrink-0 items-center justify-center gap-2 rounded-full bg-emerald-900 px-5 text-sm font-semibold text-white transition hover:bg-emerald-800 disabled:cursor-wait disabled:opacity-60"
            >
              <Code2 size={16} aria-hidden="true" />{isSyncingGithub ? "Syncing…" : "Sync Repos"}
            </button>
          </div>
          {githubError && <p role="alert" className="mt-3 rounded-xl bg-rose-50 px-3 py-2 text-sm text-rose-800">{githubError}</p>}
          {githubMessage && <p role="status" className="mt-3 rounded-xl bg-emerald-50 px-3 py-2 text-sm leading-5 text-emerald-900">{githubMessage}</p>}
          {proofArtifacts.length > 0 && (
            <ul className="mt-4 grid gap-2 sm:grid-cols-2" aria-label="Synced GitHub repositories">
              {proofArtifacts.map((artifact) => (
                <li key={artifact.url} className="min-w-0 rounded-xl border border-slate-200 bg-white p-3">
                  <div className="flex min-w-0 items-start justify-between gap-3">
                    <a href={artifact.url} target="_blank" rel="noreferrer" className="inline-flex min-w-0 items-center gap-1.5 truncate text-sm font-semibold text-emerald-900 underline-offset-2 hover:underline">
                      <span className="truncate">{artifact.name}</span><ExternalLink size={13} className="shrink-0" aria-hidden="true" />
                    </a>
                    <span className="inline-flex shrink-0 items-center gap-1 text-xs tabular-nums text-slate-500"><Star size={12} aria-hidden="true" />{artifact.stars}</span>
                  </div>
                  <p className="mt-1 line-clamp-2 text-xs leading-5 text-slate-600">{artifact.description || "Public GitHub repository"}</p>
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {artifact.language && <span className="rounded-full bg-emerald-50 px-2 py-1 text-[10px] font-medium text-emerald-900">{artifact.language}</span>}
                    {artifact.topics.slice(0, 3).map((topic) => <span key={topic} className="rounded-full bg-slate-100 px-2 py-1 text-[10px] font-medium text-slate-600">{topic}</span>)}
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>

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