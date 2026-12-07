"use client";

import { useCallback, useMemo, useSyncExternalStore } from "react";
import Link from "next/link";
import { ArrowRight, Check } from "lucide-react";
import { rankContacts, type RankedContact } from "@/lib/contact-matching";
import { parseLocalProfileSnapshotValue, readLocalProfileSnapshotValue, subscribeToLocalProfileSnapshot } from "@/lib/profile-local-storage";
import type { ProfileTraits } from "@/lib/profile-traits";
import { applyUserPreferencesToTraits, type UserPreferences } from "@/lib/user-settings";

export function OutreachOverview({
  hasProfile: initialHasProfile,
  warmMatches: initialWarmMatches,
  pendingReviewCount,
  reviewCount,
  pipelineCount,
  repliesAndMeetings,
  contacts,
  profileTraits,
  preferences,
  profileAvailable,
  profileStorageKey,
}: {
  hasProfile: boolean;
  warmMatches: number | null;
  pendingReviewCount: number;
  reviewCount: number;
  pipelineCount: number;
  repliesAndMeetings: number;
  contacts: RankedContact[];
  profileTraits: ProfileTraits;
  preferences: UserPreferences;
  profileAvailable: boolean;
  profileStorageKey: string;
}) {
  const subscribeToProfile = useCallback((callback: () => void) => subscribeToLocalProfileSnapshot(profileStorageKey, callback), [profileStorageKey]);
  const getProfileSnapshot = useCallback(() => readLocalProfileSnapshotValue(profileStorageKey), [profileStorageKey]);
  const localSnapshotValue = useSyncExternalStore(subscribeToProfile, getProfileSnapshot, () => null);
  const localSnapshot = parseLocalProfileSnapshotValue(localSnapshotValue);
  const usingLocalProfile = Boolean(localSnapshot && (!profileAvailable || !localSnapshot.savedToDatabase));
  const traits = usingLocalProfile && localSnapshot
    ? applyUserPreferencesToTraits(localSnapshot.traits, preferences)
    : profileTraits;
  const rankedContacts = useMemo(() => rankContacts(contacts, traits), [contacts, traits]);
  const hasProfile = initialHasProfile || usingLocalProfile;
  const warmMatches = usingLocalProfile
    ? rankedContacts.filter((contact) => contact.score > 0).length
    : initialWarmMatches;
  const profileLink = initialHasProfile ? "/profile" : "/onboarding";
  const steps = [
    { title: "Story Ready", href: hasProfile ? profileLink : "/onboarding", detail: usingLocalProfile ? "Saved in this browser" : hasProfile ? "Profile saved" : "Set up profile", complete: hasProfile },
    { title: "Pick Connections", href: "/contacts", detail: "Active step", active: true },
    { title: `Review Drafts (${reviewCount})`, href: "/review", detail: "Review and schedule" },
    { title: `Pipeline & Calls (${pipelineCount})`, href: "/pipeline", detail: "Track conversations" },
  ];

  return (
    <>
      {!hasProfile && (
        <section className="mb-8 flex flex-col items-start justify-between gap-4 rounded-3xl border border-emerald-100 bg-emerald-50/70 p-6 sm:flex-row sm:items-center">
          <div>
            <h1 className="text-xl font-semibold tracking-tight text-slate-950">First, let’s get to know you.</h1>
            <p className="mt-1 max-w-2xl text-sm leading-6 text-slate-600">Add your resume and context to rank connections. The directory remains browseable without a saved profile.</p>
          </div>
          <Link href="/onboarding" className="inline-flex shrink-0 items-center gap-2 rounded-full bg-emerald-900 px-5 py-3 text-sm font-semibold text-white hover:bg-emerald-800">
            Build your profile <ArrowRight size={16} />
          </Link>
        </section>
      )}
      {usingLocalProfile && <p role="status" className="mb-4 rounded-2xl border border-emerald-100 bg-emerald-50 px-4 py-3 text-sm text-emerald-900">Saved locally for this session. Your profile signals are being used for matching in this browser.</p>}
      <section className="mb-8 space-y-4" aria-label="Outreach progress and summary">
        <nav className="overflow-x-auto pb-1" aria-label="Outreach progress">
          <ol className="flex min-w-[760px] gap-3 md:min-w-0">
            {steps.map((step, index) => (
              <li key={step.title} className="min-w-0 flex-1">
                <Link
                  href={step.href}
                  aria-current={step.active ? "step" : undefined}
                  className={`flex h-full items-center gap-3 rounded-2xl border px-4 py-3 transition ${step.active ? "border-emerald-700 bg-emerald-50/70" : "border-slate-200 bg-white hover:border-emerald-700"}`}
                >
                  <span className={`grid h-8 w-8 shrink-0 place-items-center rounded-full text-sm font-bold ${step.complete || step.active ? "bg-emerald-900 text-white" : "bg-slate-100 text-slate-600"}`}>
                    {step.complete ? <Check size={16} aria-label="Complete" /> : index + 1}
                  </span>
                  <span className="min-w-0">
                    <span className="block truncate text-sm font-semibold text-slate-900">{step.title}</span>
                    <span className="mt-0.5 block truncate text-xs text-slate-500">{step.detail}</span>
                  </span>
                </Link>
              </li>
            ))}
          </ol>
        </nav>

        <div className="grid gap-3 sm:grid-cols-3">
          <KpiCard label="Warm Matches" value={warmMatches} detail={warmMatches === null ? "Add your profile to calculate matches" : "Contacts with a shared signal"} />
          <KpiCard label="Drafts Waiting Review" value={pendingReviewCount} detail="Ready for your approval" />
          <KpiCard label="Replies & Meetings" value={repliesAndMeetings} detail="Conversations moving forward" />
        </div>
      </section>
    </>
  );
}

function KpiCard({ label, value, detail }: { label: string; value: number | null; detail: string }) {
  return (
    <article className="rounded-2xl border border-slate-200 bg-white px-5 py-4">
      <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">{label}</p>
      <p className="tabular-nums mt-1 text-2xl font-semibold tracking-tight text-slate-950">{value ?? "—"}</p>
      <p className="mt-1 text-xs text-slate-500">{detail}</p>
    </article>
  );
}