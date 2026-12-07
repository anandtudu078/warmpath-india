import Link from "next/link";
import { connection } from "next/server";
import { ArrowRight, Check, UsersRound } from "lucide-react";
import { getServerSession } from "next-auth";
import { AppHeader } from "@/components/AppHeader";
import { AuthControl } from "@/components/AuthControl";
import { authOptions } from "@/lib/auth";
import { rankContacts } from "@/lib/contact-matching";
import { isHiddenUnverifiedContact } from "@/lib/contact-sourcing";
import { parseProfileTraits } from "@/lib/profile-traits";
import { applyUserPreferencesToTraits, parseUserPreferences } from "@/lib/user-settings";
import { prisma } from "@/lib/prisma";
import { buildContactPreviewRows, type ContactPreviewSource } from "@/lib/contact-preview";
import { getCuratedFallbackContacts } from "@/lib/curated-contacts";
import { ContactList } from "@/app/contacts/ContactList";
import { ContactPreviewMarquee } from "@/app/contacts/ContactPreviewMarquee";
import { DatabaseStatusNotice } from "@/components/DatabaseStatusNotice";

export default function ContactsPage() {
  return <ContactsContent />;
}

async function ContactsContent() {
  await connection();
  const session = await getServerSession(authOptions);
  const userId = session?.user?.id;
  if (!userId) {
    const previewResult = await prisma.contact.findMany({
        where: { ownerUserId: null, email: { endsWith: "@example.com" } },
        select: {
          name: true,
          email: true,
          role: true,
          company: true,
          location: true,
          school: true,
          interests: true,
          tags: true,
        },
      }).then((contacts) => ({ contacts, databaseUnavailable: false })).catch(() => ({
        contacts: [] as ContactPreviewSource[],
        databaseUnavailable: true,
      }));
    const livePreviewRows = buildContactPreviewRows(previewResult.contacts);
    const directoryUnavailable = previewResult.databaseUnavailable || livePreviewRows.every((row) => row.length === 0);
    const previewRows = directoryUnavailable ? buildContactPreviewRows(getCuratedFallbackContacts()) : livePreviewRows;

    return (
      <div className="min-h-screen">
        <AppHeader isSignedIn={false} />
        <main className="mx-auto max-w-7xl px-6 py-10 sm:px-10 lg:px-12 lg:py-14">
          {directoryUnavailable && <DatabaseStatusNotice>Live directory records are unavailable right now. Browse these locally curated founder profiles; email addresses are not included.</DatabaseStatusNotice>}
          <section className="flex flex-col items-center justify-between gap-5 rounded-3xl border border-slate-200 bg-white p-6 shadow-sm sm:flex-row sm:p-8">
            <div className="flex items-center gap-4">
              <span className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-emerald-50 text-emerald-900">
                <UsersRound size={25} />
              </span>
              <div>
                <h1 className="text-xl font-semibold tracking-tight text-slate-950 sm:text-2xl">Meet people through what you share</h1>
                <p className="mt-1 max-w-xl text-sm leading-6 text-slate-600">Sign in to rank curated startup discovery targets and your own contacts by shared context. The preview below is fictional; its placeholder emails are never used for outreach.</p>
              </div>
            </div>
            <AuthControl isSignedIn={false} />
          </section>
          <ContactPreviewMarquee rows={previewRows} />
        </main>
      </div>
    );
  }

  const [profileResult, contactsResult, draftGroupsResult, settingsResult] = await Promise.allSettled([
    prisma.userProfile.findUnique({
      where: { userId },
      select: { extractedTraits: true },
    }),
    prisma.contact.findMany({
      where: {
        OR: [{ ownerUserId: userId }, { ownerUserId: null }],
      },
      select: {
        id: true,
        ownerUserId: true,
        name: true,
        email: true,
        role: true,
        company: true,
        location: true,
        school: true,
        interests: true,
        tags: true,
        skills: true,
        industry: true,
        source: true,
        mxValid: true,
        emailDrafts: { where: { userId }, select: { id: true }, take: 1 },
      },
    }),
    prisma.emailDraft.groupBy({
      by: ["status"],
      where: {
        userId,
        status: { in: ["PENDING_REVIEW", "SCHEDULED", "SENT", "REPLIED", "MEETING_BOOKED"] },
      },
      _count: { _all: true },
    }),
    prisma.user.findUnique({ where: { id: userId }, select: { settings: true } }),
  ]);
  const databaseAvailable = [profileResult, contactsResult, draftGroupsResult, settingsResult].every((result) => result.status === "fulfilled");
  const profile = profileResult.status === "fulfilled" ? profileResult.value : null;
  const savedContacts = contactsResult.status === "fulfilled" ? contactsResult.value : [];
  const draftGroups = draftGroupsResult.status === "fulfilled" ? draftGroupsResult.value : [];
  const usingCuratedFallback = contactsResult.status === "rejected" || savedContacts.length === 0;
  const contacts = usingCuratedFallback ? getCuratedFallbackContacts() : savedContacts;

  const draftCount = (status: "PENDING_REVIEW" | "SCHEDULED" | "SENT" | "REPLIED" | "MEETING_BOOKED") =>
    draftGroups.find((group) => group.status === status)?._count._all ?? 0;
  const pendingReviewCount = draftCount("PENDING_REVIEW");
  const scheduledCount = draftCount("SCHEDULED");
  const sentCount = draftCount("SENT");
  const repliedCount = draftCount("REPLIED");
  const meetingBookedCount = draftCount("MEETING_BOOKED");
  const preferences = settingsResult.status === "fulfilled" ? parseUserPreferences(settingsResult.value?.settings) : parseUserPreferences(null);
  const traits = applyUserPreferencesToTraits(parseProfileTraits(profile?.extractedTraits), preferences);
  const contactsByEmail = new Map<string, Omit<typeof contacts[number], "emailDrafts" | "ownerUserId">>();
  for (const { emailDrafts, ownerUserId, ...contact } of [...contacts].sort((left, right) => Number(Boolean(right.ownerUserId)) - Number(Boolean(left.ownerUserId)))) {
    if (isHiddenUnverifiedContact({ ownerUserId, email: contact.email, role: contact.role, tags: contact.tags, hasUserDraft: emailDrafts.length > 0 })) continue;
    const email = contact.email.trim().toLowerCase();
    const identity = email || contact.id.toLowerCase();
    if (!contactsByEmail.has(identity)) contactsByEmail.set(identity, contact);
  }
  const rankedContacts = rankContacts([...contactsByEmail.values()], traits);
  const topMatches = rankedContacts.filter((contact) => contact.score > 0).length;
  const dashboard = (
    <OutreachOverview
      hasProfile={Boolean(profile)}
      warmMatches={topMatches}
      pendingReviewCount={pendingReviewCount}
      reviewCount={pendingReviewCount + scheduledCount}
      pipelineCount={sentCount + repliedCount + meetingBookedCount}
      repliesAndMeetings={repliedCount + meetingBookedCount}
    />
  );

  return (
    <div className="min-h-screen">
      <AppHeader isSignedIn />
      <main className="mx-auto max-w-7xl px-6 py-12 sm:px-10 lg:px-12 lg:py-16">
        {!databaseAvailable && <DatabaseStatusNotice />}
        {!preferences.matchingEnabled && <p className="mb-5 rounded-2xl border border-slate-200 bg-white px-4 py-3 text-sm text-slate-600">Profile-based matching signals are off. Turn Matching on in Settings to personalize rankings.</p>}
        {dashboard}
        {!profile && (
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
        <div className="mb-10 flex flex-col justify-between gap-7 lg:flex-row lg:items-end">
          <div className="max-w-2xl">
            <p className="text-sm font-semibold uppercase tracking-[0.16em] text-emerald-800">Your connection map</p>
            <h1 className="mt-3 text-4xl font-semibold tracking-[-0.04em] text-slate-950 sm:text-5xl">People with a little more in common.</h1>
            <p className="mt-4 text-base leading-7 text-slate-600">A thoughtful way to find the shared schools, cities, and interests that can make an introduction feel natural.</p>
          </div>
          <div className="flex gap-3">
            <div className="rounded-2xl border border-slate-200 bg-white px-5 py-4">
              <p className="tabular-nums text-2xl font-semibold text-slate-950">{rankedContacts.length}</p>
              <p className="mt-1 text-xs text-slate-500">people to explore</p>
            </div>
            <div className="rounded-2xl border border-slate-200 bg-white px-5 py-4">
              <p className="tabular-nums text-2xl font-semibold text-emerald-900">{topMatches}</p>
              <p className="mt-1 text-xs text-slate-500">with shared signals</p>
            </div>
          </div>
        </div>

        {usingCuratedFallback && databaseAvailable && <DatabaseStatusNotice>There are no saved contacts to show yet, so local curated founder profiles are included for browsing. No email addresses are guessed or verified, and outreach is disabled for these preview records.</DatabaseStatusNotice>}
        <ContactList
          contacts={rankedContacts}
          pendingReviewCount={pendingReviewCount}
          canGenerateDrafts={Boolean(profile) && databaseAvailable && !usingCuratedFallback}
          databaseAvailable={databaseAvailable}
        />
      </main>
    </div>
  );
}

function OutreachOverview({
  hasProfile,
  warmMatches,
  pendingReviewCount,
  reviewCount,
  pipelineCount,
  repliesAndMeetings,
}: {
  hasProfile: boolean;
  warmMatches: number | null;
  pendingReviewCount: number;
  reviewCount: number;
  pipelineCount: number;
  repliesAndMeetings: number;
}) {
  const steps = [
    { title: "Story Ready", href: hasProfile ? "/profile" : "/onboarding", detail: hasProfile ? "Profile saved" : "Set up profile", complete: hasProfile },
    { title: "Pick Connections", href: "/contacts", detail: "Active step", active: true },
    { title: `Review Drafts (${reviewCount})`, href: "/review", detail: "Review and schedule" },
    { title: `Pipeline & Calls (${pipelineCount})`, href: "/pipeline", detail: "Track conversations" },
  ];

  return (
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