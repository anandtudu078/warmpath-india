import { connection } from "next/server";
import { UsersRound } from "lucide-react";
import { getServerSession } from "next-auth";
import { AppHeader } from "@/components/AppHeader";
import { AuthControl } from "@/components/AuthControl";
import { authOptions } from "@/lib/auth";
import { rankContacts, type MatchableContact } from "@/lib/contact-matching";
import { isHiddenUnverifiedContact } from "@/lib/contact-sourcing";
import { parseProfileTraits } from "@/lib/profile-traits";
import { profileStorageKey } from "@/lib/profile-local-storage";
import { applyUserPreferencesToTraits, parseUserPreferences } from "@/lib/user-settings";
import { prisma } from "@/lib/prisma";
import { buildContactPreviewRows } from "@/lib/contact-preview";
import { getCuratedPreviewContacts } from "@/lib/curated-preview-contacts";
import { getCuratedFallbackContacts } from "@/lib/curated-contacts";
import { ContactList } from "@/app/contacts/ContactList";
import { ContactPreviewMarquee } from "@/app/contacts/ContactPreviewMarquee";
import { OutreachOverview } from "@/app/contacts/OutreachOverview";
import { DatabaseStatusNotice } from "@/components/DatabaseStatusNotice";

export default function ContactsPage() {
  return <ContactsContent />;
}

async function ContactsContent() {
  await connection();
  const session = await getServerSession(authOptions);
  const userId = session?.user?.id;
  if (!userId) {
    const previewRows = buildContactPreviewRows(getCuratedPreviewContacts());

    return (
      <div className="min-h-screen">
        <AppHeader isSignedIn={false} />
        <main className="mx-auto w-full max-w-6xl min-w-0 px-4 py-8 sm:px-8 sm:py-10 lg:px-10 lg:py-14">
          <section className="grid min-w-0 gap-5 rounded-3xl border border-slate-200 bg-white p-5 shadow-sm sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center sm:p-8">
            <div className="flex min-w-0 items-start gap-4">
              <span className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-emerald-50 text-emerald-900">
                <UsersRound size={25} />
              </span>
              <div className="min-w-0 flex-1">
                <h1 className="text-xl font-semibold tracking-tight text-slate-950 sm:text-2xl">Meet people through what you share</h1>
                <p className="mt-1 max-w-xl break-words text-sm leading-6 text-slate-600">Curated preview of Indian startup leaders · sign in to rank by your story</p>
              </div>
            </div>
            <div className="sm:justify-self-end">
              <AuthControl isSignedIn={false} buttonLabel="Sign in with Google" />
            </div>
          </section>
          <ContactPreviewMarquee rows={previewRows} />
        </main>
      </div>
    );
  }

  const [profileResult, contactsResult, draftGroupsResult, settingsResult, meetingNotesResult] = await Promise.allSettled([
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
        bio: true,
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
    prisma.meetingNote.findMany({
      where: { userId },
      select: { contactId: true, notes: true },
      orderBy: { meetingAt: "desc" },
      take: 100,
    }),
  ]);
  if (meetingNotesResult.status === "rejected") {
    console.warn("Contact matching notes are unavailable; continuing without them.", meetingNotesResult.reason);
  }
  const databaseAvailable = [profileResult, contactsResult, draftGroupsResult, settingsResult].every((result) => result.status === "fulfilled");
  const profile = profileResult.status === "fulfilled" ? profileResult.value : null;
  const savedContacts = contactsResult.status === "fulfilled" ? contactsResult.value : [];
  const draftGroups = draftGroupsResult.status === "fulfilled" ? draftGroupsResult.value : [];
  const usingCuratedFallback = contactsResult.status === "rejected" || savedContacts.length === 0;
  const contacts = usingCuratedFallback ? getCuratedFallbackContacts() : savedContacts;
  const notesByContact = new Map<string, string[]>();
  if (meetingNotesResult.status === "fulfilled") {
    for (const note of meetingNotesResult.value) {
      const currentNotes = notesByContact.get(note.contactId) ?? [];
      currentNotes.push(note.notes);
      notesByContact.set(note.contactId, currentNotes);
    }
  }

  const draftCount = (status: "PENDING_REVIEW" | "SCHEDULED" | "SENT" | "REPLIED" | "MEETING_BOOKED") =>
    draftGroups.find((group) => group.status === status)?._count._all ?? 0;
  const pendingReviewCount = draftCount("PENDING_REVIEW");
  const scheduledCount = draftCount("SCHEDULED");
  const sentCount = draftCount("SENT");
  const repliedCount = draftCount("REPLIED");
  const meetingBookedCount = draftCount("MEETING_BOOKED");
  const preferences = settingsResult.status === "fulfilled" ? parseUserPreferences(settingsResult.value?.settings) : parseUserPreferences(null);
  const traits = applyUserPreferencesToTraits(parseProfileTraits(profile?.extractedTraits), preferences);
  const contactsByEmail = new Map<string, MatchableContact>();
  for (const row of [...contacts].sort((left, right) => Number(Boolean(right.ownerUserId)) - Number(Boolean(left.ownerUserId)))) {
    const { emailDrafts, ownerUserId, ...contact } = row;
    if (isHiddenUnverifiedContact({ ownerUserId, email: contact.email, role: contact.role, tags: contact.tags, hasUserDraft: emailDrafts.length > 0 })) continue;
    const email = contact.email.trim().toLowerCase();
    const identity = email || contact.id.toLowerCase();
    if (!contactsByEmail.has(identity)) contactsByEmail.set(identity, { ...contact, notes: notesByContact.get(contact.id) ?? [] });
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
      contacts={rankedContacts}
      profileTraits={traits}
      preferences={preferences}
      profileAvailable={Boolean(profile)}
      profileStorageKey={profileStorageKey(userId)}
    />
  );

  return (
    <div className="min-h-screen">
      <AppHeader isSignedIn />
      <main className="mx-auto w-full min-w-0 max-w-7xl px-4 py-8 sm:px-8 sm:py-12 lg:px-12 lg:py-16">
        {!databaseAvailable && <DatabaseStatusNotice />}
        {!preferences.matchingEnabled && <p className="mb-5 rounded-2xl border border-slate-200 bg-white px-4 py-3 text-sm text-slate-600">Profile-based matching signals are off. Turn Matching on in Settings to personalize rankings.</p>}
        {dashboard}
        <div className="mb-10 flex flex-col justify-between gap-7 lg:flex-row lg:items-end">
          <div className="max-w-2xl">
            <p className="text-sm font-semibold uppercase tracking-[0.16em] text-emerald-800">Your connection map</p>
            <h1 className="mt-3 text-4xl font-semibold tracking-[-0.04em] text-slate-950 sm:text-5xl">People with a little more in common.</h1>
            <p className="mt-4 text-base leading-7 text-slate-600">A thoughtful way to find the shared schools, cities, and interests that can make an introduction feel natural.</p>
          </div>
          <div className="flex min-w-0 flex-wrap gap-3">
            <div className="min-w-0 flex-1 rounded-2xl border border-slate-200 bg-white px-4 py-4 sm:px-5">
              <p className="tabular-nums text-2xl font-semibold text-slate-950">{rankedContacts.length}</p>
              <p className="mt-1 text-xs text-slate-500">people to explore</p>
            </div>
            <div className="min-w-0 flex-1 rounded-2xl border border-slate-200 bg-white px-4 py-4 sm:px-5">
              <p className="tabular-nums text-2xl font-semibold text-emerald-900">{topMatches}</p>
              <p className="mt-1 text-xs text-slate-500">with shared signals</p>
            </div>
          </div>
        </div>

        {usingCuratedFallback && databaseAvailable && <DatabaseStatusNotice>There are no saved contacts to show yet, so local curated founder profiles are included for browsing. No email addresses are guessed or verified, and outreach is disabled for these preview records.</DatabaseStatusNotice>}
        <ContactList
          contacts={rankedContacts}
          initialTraits={traits}
          preferences={preferences}
          profileAvailable={Boolean(profile)}
          profileStorageKey={profileStorageKey(userId)}
          pendingReviewCount={pendingReviewCount}
          canGenerateDrafts={Boolean(profile) && databaseAvailable && !usingCuratedFallback}
          databaseAvailable={databaseAvailable}
        />
      </main>
    </div>
  );
}