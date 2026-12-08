"use client";

import { useCallback, useRef, useState, useSyncExternalStore, type FormEvent } from "react";
import Link from "next/link";
import { Code2, ExternalLink, Star } from "lucide-react";
import { sanitizeGithubUsername } from "@/lib/github-proof";
import { parseProfileTraits, type ProfileTraits, type ProofArtifact } from "@/lib/profile-traits";
import { createSampleBuilderProfile, parseLocalProfileSnapshotValue, readLocalProfileSnapshotValue, subscribeToLocalProfileSnapshot, writeLocalProfileSnapshot } from "@/lib/profile-local-storage";
import { getResumeUploadError } from "@/lib/resume-upload";

export function ResumeProfileForm({
  initialBio,
  initialGithubUsername,
  initialProofArtifacts,
  initialTraits,
  initialResumeFileName,
  profileStorageKey,
}: {
  initialBio: string;
  initialGithubUsername: string;
  initialProofArtifacts: ProofArtifact[];
  initialTraits: ProfileTraits | null;
  initialResumeFileName: string | null;
  profileStorageKey: string;
}) {
  const [bio, setBio] = useState(initialBio);
  const [bioEdited, setBioEdited] = useState(false);
  const [traits, setTraits] = useState<ProfileTraits | null>(initialTraits);
  const [githubUsername, setGithubUsername] = useState(initialGithubUsername);
  const [githubUsernameEdited, setGithubUsernameEdited] = useState(false);
  const [proofArtifacts, setProofArtifacts] = useState(initialProofArtifacts);
  const [resumeFileName, setResumeFileName] = useState<string | null>(initialResumeFileName);
  const [error, setError] = useState("");
  const [resumeError, setResumeError] = useState("");
  const [persistenceMessage, setPersistenceMessage] = useState("");
  const [githubError, setGithubError] = useState("");
  const [githubMessage, setGithubMessage] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isSyncingGithub, setIsSyncingGithub] = useState(false);
  const resumeInputRef = useRef<HTMLInputElement>(null);
  const subscribeToProfile = useCallback((callback: () => void) => subscribeToLocalProfileSnapshot(profileStorageKey, callback), [profileStorageKey]);
  const getProfileSnapshot = useCallback(() => readLocalProfileSnapshotValue(profileStorageKey), [profileStorageKey]);
  const localSnapshotValue = useSyncExternalStore(subscribeToProfile, getProfileSnapshot, () => null);
  const localSnapshot = parseLocalProfileSnapshotValue(localSnapshotValue);
  const useLocalProfile = Boolean(localSnapshot && (!localSnapshot.savedToDatabase || !initialTraits));
  const activeBio = useLocalProfile && localSnapshot && !bioEdited ? localSnapshot.bio : bio;
  const activeTraits = useLocalProfile && localSnapshot ? localSnapshot.traits : traits;
  const activeGithubUsername = githubUsernameEdited
    ? githubUsername
    : useLocalProfile && localSnapshot
      ? localSnapshot.traits.githubUsername ?? githubUsername
      : githubUsername;
  const activeProofArtifacts = activeTraits?.proofArtifacts ?? proofArtifacts;
  const activeResumeFileName = useLocalProfile && localSnapshot ? localSnapshot.resumeFileName : resumeFileName;

  async function syncGithub() {
    setGithubError("");
    setGithubMessage("");
    const username = sanitizeGithubUsername(activeGithubUsername);
    if (!username) {
      setGithubError("Enter a GitHub username or a single-profile github.com URL.");
      return;
    }
    setIsSyncingGithub(true);

    try {
      const response = await fetch("/api/profile/github", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username, profileTraits: activeTraits }),
      });
      const result = await response.json() as {
        error?: string;
        message?: string;
        notice?: string;
        saved?: boolean;
        githubUsername?: string;
        proofArtifacts?: ProofArtifact[];
        traits?: ProfileTraits;
      };

      if (!response.ok) {
        setGithubError(result.error ?? "GitHub repositories could not be loaded. Please try again.");
        return;
      }

      const updatedTraits = parseProfileTraits(result.traits ?? {
        ...activeTraits,
        githubUsername: result.githubUsername ?? activeGithubUsername,
        proofArtifacts: result.proofArtifacts ?? [],
      });
      setTraits(updatedTraits);
      setGithubUsername(updatedTraits.githubUsername ?? activeGithubUsername);
      setGithubUsernameEdited(false);
      setProofArtifacts(updatedTraits.proofArtifacts ?? []);
      const locallySaved = writeLocalProfileSnapshot(profileStorageKey, {
        bio: activeBio,
        resumeFileName: activeResumeFileName,
        traits: updatedTraits,
        savedToDatabase: result.saved === true,
      });
      setGithubMessage(result.saved === false
        ? locallySaved ? "Saved locally for this session." : "GitHub repositories synced, but browser storage is unavailable."
        : result.notice ?? `Synced ${result.proofArtifacts?.length ?? 0} public repositories as matching signals.`);
    } catch {
      setGithubError("A network issue interrupted GitHub sync. Please try again.");
    } finally {
      setIsSyncingGithub(false);
    }
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const selectedResume = new FormData(event.currentTarget).get("resume");
    const uploadError = selectedResume instanceof File
      ? getResumeUploadError(selectedResume.name, selectedResume.size)
      : "Choose a PDF resume to continue.";
    if (uploadError) {
      setResumeError(uploadError);
      return;
    }
    setError("");
    setResumeError("");
    setPersistenceMessage("");
    setTraits(null);
    setIsSubmitting(true);

    try {
      const formData = new FormData(event.currentTarget);
      formData.set("bio", activeBio);
      formData.set("preservedProofTraits", JSON.stringify({
        githubUsername: sanitizeGithubUsername(activeGithubUsername),
        proofArtifacts: activeProofArtifacts,
      }));
      const response = await fetch("/api/profile/parse", {
        method: "POST",
        body: formData,
      });
      const result = (await response.json()) as { error?: string; message?: string; saved?: boolean; resumeFileName?: string; traits?: ProfileTraits };

      if (!response.ok || !result.traits) {
        setError(result.error ?? "We could not save your profile. Please try again.");
        return;
      }

      setTraits(result.traits);
      setGithubUsername(result.traits.githubUsername ?? activeGithubUsername);
      setGithubUsernameEdited(false);
      setProofArtifacts(result.traits.proofArtifacts ?? activeProofArtifacts);
      setResumeFileName(result.resumeFileName ?? null);
      const locallySaved = writeLocalProfileSnapshot(profileStorageKey, {
        bio: activeBio,
        resumeFileName: result.resumeFileName ?? null,
        traits: result.traits,
        savedToDatabase: result.saved === true,
      });
      setPersistenceMessage(result.saved === false
        ? locallySaved ? "Saved locally for this session." : "Your profile was parsed, but browser storage is unavailable."
        : "");
    } catch {
      setError("A network issue interrupted the upload. Please try again.");
    } finally {
      setIsSubmitting(false);
    }
  }

  function trySampleBuilderProfile() {
    const sample = createSampleBuilderProfile();
    setError("");
    setResumeError("");
    setGithubError("");
    setGithubMessage("");
    setBio(sample.bio);
    setBioEdited(true);
    setTraits(sample.traits);
    setGithubUsername("");
    setGithubUsernameEdited(false);
    setProofArtifacts([]);
    setResumeFileName(null);
    if (resumeInputRef.current) resumeInputRef.current.value = "";
    const stored = writeLocalProfileSnapshot(profileStorageKey, sample);
    setPersistenceMessage(stored ? "Sample signals are ready and saved locally in this browser." : "Sample signals are ready in this tab; browser storage is unavailable.");
  }

  const traitRows: Array<{ label: string; values: string[] }> = activeTraits
    ? [
        { label: "Schools", values: activeTraits.schools },
        { label: "Companies", values: activeTraits.companies },
        { label: "Communities", values: activeTraits.clubs },
        { label: "Interests", values: activeTraits.interests },
        { label: "Roles", values: activeTraits.targetRoles },
        { label: "Skills", values: activeTraits.skills },
        { label: "Industries", values: activeTraits.industries },
        { label: "Highlights", values: activeTraits.highlights },
      ].filter(({ values }) => values.length > 0)
    : [];

  return (
    <div className="grid gap-8 lg:grid-cols-[1.05fr_0.95fr]">
      <form onSubmit={handleSubmit} className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
        <div className="mb-6 flex flex-col gap-3 rounded-2xl border border-emerald-900/10 bg-emerald-50/60 p-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="text-sm font-semibold text-slate-900">Want to explore first?</p>
            <p className="mt-1 text-xs leading-5 text-slate-600">Try sample signals without uploading a resume or saving anything to the database.</p>
          </div>
          <button type="button" onClick={trySampleBuilderProfile} disabled={isSubmitting || isSyncingGithub} className="inline-flex h-10 shrink-0 items-center justify-center rounded-full border border-emerald-900/20 bg-white px-4 text-xs font-semibold text-emerald-950 transition hover:bg-emerald-50 disabled:opacity-60">
            Try with Sample Builder Profile
          </button>
        </div>
        <label htmlFor="resume" className="block text-sm font-semibold text-slate-800">
          Resume PDF
        </label>
        <p className="mt-1 text-sm leading-6 text-slate-500">
          We use the text to identify schools, teams, and experiences. Your resume is kept private to your account.
        </p>
        <input
          ref={resumeInputRef}
          id="resume"
          name="resume"
          type="file"
          accept="application/pdf,.pdf"
          required
          disabled={isSubmitting}
          onChange={(event) => {
            const file = event.currentTarget.files?.[0];
            const validationError = file ? getResumeUploadError(file.name, file.size) : "";
            setResumeError(validationError || "");
            if (validationError) event.currentTarget.value = "";
          }}
          className="mt-4 block w-full cursor-pointer rounded-2xl border border-dashed border-slate-300 bg-slate-50 px-4 py-5 text-sm text-slate-600 file:mr-4 file:rounded-full file:border-0 file:bg-emerald-900 file:px-4 file:py-2 file:text-sm file:font-semibold file:text-white hover:border-emerald-700"
        />
        <p className="mt-2 text-xs text-slate-400">PDF only · Up to 10 MB</p>
        {resumeError && <p role="alert" className="mt-2 rounded-xl bg-rose-50 px-3 py-2 text-sm text-rose-800">{resumeError}</p>}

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
          value={activeBio}
          onChange={(event) => { setBio(event.target.value); setBioEdited(true); }}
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
              value={activeGithubUsername}
              onChange={(event) => { setGithubUsername(event.target.value); setGithubUsernameEdited(true); }}
              onBlur={() => {
                const normalized = sanitizeGithubUsername(activeGithubUsername);
                if (normalized) {
                  setGithubUsername(normalized);
                  setGithubUsernameEdited(true);
                }
              }}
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
              disabled={isSyncingGithub || isSubmitting || !activeGithubUsername.trim()}
              className="inline-flex h-11 shrink-0 items-center justify-center gap-2 rounded-full bg-emerald-900 px-5 text-sm font-semibold text-white transition hover:bg-emerald-800 disabled:cursor-wait disabled:opacity-60"
            >
              <Code2 size={16} aria-hidden="true" />{isSyncingGithub ? "Syncing…" : "Sync Repos"}
            </button>
          </div>
          {githubError && <p role="alert" className="mt-3 rounded-xl bg-rose-50 px-3 py-2 text-sm text-rose-800">{githubError}</p>}
          {githubMessage && <p role="status" className="mt-3 rounded-xl bg-emerald-50 px-3 py-2 text-sm leading-5 text-emerald-900">{githubMessage}</p>}
          {activeProofArtifacts.length > 0 && (
            <ul className="mt-4 grid gap-2 sm:grid-cols-2" aria-label="Synced GitHub repositories">
              {activeProofArtifacts.map((artifact) => (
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
          disabled={isSubmitting || isSyncingGithub}
          className="mt-6 inline-flex h-12 items-center justify-center rounded-full bg-emerald-900 px-6 text-sm font-semibold text-white transition hover:bg-emerald-800 disabled:cursor-wait disabled:opacity-60"
        >
          {isSubmitting ? "Reading your story…" : "Extract my profile"}
        </button>
      </form>

      <aside className="rounded-3xl border border-emerald-900/10 bg-[#e8efe8] p-6 sm:p-8">
        {activeTraits ? (
          <>
            <p className="text-sm font-semibold uppercase tracking-[0.16em] text-emerald-900">Your story is ready</p>
            <h2 className="mt-3 text-2xl font-semibold tracking-tight text-slate-950">Here are the threads we found.</h2>
            {(persistenceMessage || (useLocalProfile && localSnapshot && !localSnapshot.savedToDatabase ? "Saved locally for this session." : "")) && <p role="status" className="mt-3 rounded-xl bg-emerald-50 px-4 py-3 text-sm leading-6 text-emerald-900">{persistenceMessage || "Saved locally for this session."}</p>}
            <div className="mt-6 space-y-4">
              {activeTraits.city && <TraitRow label="City" values={[activeTraits.city]} />}
              {traitRows.map(({ label, values }) => (
                <TraitRow key={label} label={label} values={values} />
              ))}
              {!activeTraits.city && traitRows.length === 0 && (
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