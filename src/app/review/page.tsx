import Link from "next/link";
import { connection } from "next/server";
import { ArrowLeft, MailCheck } from "lucide-react";
import { getServerSession } from "next-auth";
import { AppHeader } from "@/components/AppHeader";
import { AuthControl } from "@/components/AuthControl";
import { authOptions } from "@/lib/auth";
import { rankContacts } from "@/lib/contact-matching";
import { parseProfileTraits } from "@/lib/profile-traits";
import { profileStorageKey } from "@/lib/profile-local-storage";
import { applyUserPreferencesToTraits, parseUserPreferences } from "@/lib/user-settings";
import { prisma } from "@/lib/prisma";
import { groupReviewDrafts } from "@/lib/review-queue";
import { isOwnTestRecipient } from "@/lib/safe-test-recipient";
import { ReviewQueue } from "@/app/review/ReviewQueue";
import { DatabaseStatusNotice } from "@/components/DatabaseStatusNotice";

export default async function ReviewPage({ searchParams }: { searchParams: Promise<{ setup?: string | string[]; generated?: string | string[]; excluded?: string | string[] }> }) {
  const query = await searchParams;
  const openSendingSetup = query.setup === "1";
  const generatedCount = typeof query.generated === "string" && /^\d+$/.test(query.generated) ? Number(query.generated) : null;
  const excludedCount = typeof query.excluded === "string" && /^\d+$/.test(query.excluded) ? Number(query.excluded) : 0;
  return <ReviewContent openSendingSetup={openSendingSetup} generatedCount={generatedCount} excludedCount={excludedCount} />;
}

async function ReviewContent({ openSendingSetup, generatedCount, excludedCount }: { openSendingSetup: boolean; generatedCount: number | null; excludedCount: number }) {
  await connection();
  const session = await getServerSession(authOptions);

  if (!session?.user?.id) {
    return (
      <div className="min-h-screen">
        <AppHeader isSignedIn={false} />
        <main className="mx-auto w-full min-w-0 max-w-3xl px-4 py-16 text-center sm:px-8 sm:py-20">
          <section className="rounded-3xl border border-slate-200 bg-white p-10 shadow-sm">
            <h1 className="text-3xl font-semibold tracking-tight text-slate-950">Your drafts are waiting.</h1>
            <p className="mx-auto mt-3 max-w-lg text-sm leading-6 text-slate-600">Sign in to review, edit, schedule, or send your outreach.</p>
            <div className="mt-6"><AuthControl isSignedIn={false} /></div>
          </section>
        </main>
      </div>
    );
  }

  const [draftsResult, profileResult, sendingSetupResult, accountResult] = await Promise.allSettled([
    prisma.emailDraft.findMany({
      where: { userId: session.user.id, status: { in: ["PENDING_REVIEW", "SCHEDULED"] } },
      select: {
        id: true,
        sequenceStep: true,
        followUpDelayDays: true,
        recipientEmail: true,
        subject: true,
        body: true,
        matchReason: true,
        status: true,
        scheduledAt: true,
        attachResume: true,
        followUpDrafts: { select: { id: true } },
        contact: {
          select: {
            id: true,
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
            mxValid: true,
          },
        },
      },
      orderBy: [{ status: "asc" }, { scheduledAt: "asc" }, { createdAt: "desc" }],
    }),
    prisma.userProfile.findUnique({
      where: { userId: session.user.id },
      select: { extractedTraits: true, resumeFileName: true },
    }),
    prisma.user.findFirst({
      where: { id: session.user.id, smtpAppPasswordEncrypted: { not: null } },
      select: { smtpEmail: true },
    }),
    prisma.user.findUnique({
      where: { id: session.user.id },
      select: { name: true, email: true, outreachEmail: true, settings: true },
    }),
  ]);
  if (draftsResult.status === "rejected") console.error("Review page drafts query failed", draftsResult.reason);
  if (profileResult.status === "rejected") console.error("Review page profile query failed", profileResult.reason);
  if (sendingSetupResult.status === "rejected") console.error("Review page sending setup query failed", sendingSetupResult.reason);
  if (accountResult.status === "rejected") console.error("Review page account query failed", accountResult.reason);
  const databaseAvailable = draftsResult.status === "fulfilled" && profileResult.status === "fulfilled" && sendingSetupResult.status === "fulfilled" && accountResult.status === "fulfilled";
  const drafts = draftsResult.status === "fulfilled" ? draftsResult.value : [];
  const profile = profileResult.status === "fulfilled" ? profileResult.value : null;
  const sendingSetup = sendingSetupResult.status === "fulfilled" ? sendingSetupResult.value : null;
  const account = accountResult.status === "fulfilled" ? accountResult.value : null;
  const accountEmail = account?.email ?? session.user.email ?? "";
  const senderEmail = account?.outreachEmail ?? account?.email ?? "";
  const preferences = parseUserPreferences(account?.settings);
  const traits = applyUserPreferencesToTraits(parseProfileTraits(profile?.extractedTraits), preferences);
  const ranked = rankContacts(drafts.map(({ contact }) => contact), traits);
  const badgesByContactId = new Map(ranked.map((contact) => [contact.id, contact.badges]));
  const queueDrafts = drafts.map((draft) => ({
    id: draft.id,
    sequenceStep: draft.sequenceStep,
    followUpDelayDays: draft.followUpDelayDays,
    hasFollowUps: draft.followUpDrafts.length > 0,
    deliveryMode: draft.status === "SCHEDULED" && !isOwnTestRecipient(draft.recipientEmail ?? "", accountEmail) &&
      draft.contact.mxValid === true && draft.recipientEmail?.trim().toLowerCase() === draft.contact.email.trim().toLowerCase()
      ? "live" as const
      : "test" as const,
    subject: draft.subject,
    body: draft.body,
    matchReason: draft.matchReason,
    status: draft.status === "SCHEDULED" ? "SCHEDULED" as const : "PENDING_REVIEW" as const,
    scheduledAt: draft.scheduledAt?.toISOString() ?? null,
    attachResume: draft.attachResume,
    contact: draft.contact,
    badges: badgesByContactId.get(draft.contact.id) ?? [],
  }));
  const templatePreviewContacts = groupReviewDrafts(queueDrafts).map(({ drafts: groupDrafts }) => {
    const draft = groupDrafts[0];
    return {
      id: draft.contact.id,
      name: draft.contact.name,
      role: draft.contact.role,
      company: draft.contact.company,
      email: draft.contact.email,
      matchReason: draft.matchReason,
      badges: draft.badges,
    };
  });

  return (
    <div className="min-h-screen">
      <AppHeader
        isSignedIn
        templateContacts={templatePreviewContacts}
        senderName={account?.name ?? session.user.name ?? ""}
        senderEmail={senderEmail}
        unsentDraftCount={queueDrafts.length}
      />
      <main className="mx-auto w-full min-w-0 max-w-6xl px-4 py-8 sm:px-8 sm:py-12 lg:px-12 lg:py-16">
        <Link href="/contacts" className="inline-flex items-center gap-2 text-sm font-medium text-slate-500 transition hover:text-emerald-900">
          <ArrowLeft size={16} /> Back to connections
        </Link>
        {!databaseAvailable && <DatabaseStatusNotice />}
        {generatedCount !== null && <p role="status" className="mt-5 rounded-2xl border border-emerald-100 bg-emerald-50 px-4 py-3 text-sm text-emerald-950">Created {generatedCount} draft{generatedCount === 1 ? "" : "s"}.{excludedCount > 0 ? ` Skipped ${excludedCount} contact${excludedCount === 1 ? "" : "s"} because you marked them as past chats.` : ""}</p>}
        <div className="mt-7 flex items-end justify-between gap-5">
          <div>
            <p className="text-sm font-semibold uppercase tracking-[0.16em] text-emerald-800">Your review queue</p>
            <h1 className="mt-3 text-4xl font-semibold tracking-[-0.04em] text-slate-950 sm:text-5xl">Thoughtful, before it goes.</h1>
            <p className="mt-4 max-w-2xl text-base leading-7 text-slate-600">Edit each note, choose when it can be sent, and approve only what feels right.</p>
            <p className="mt-3 text-xs leading-5 text-slate-500">For assignment testing, send test emails only to your own address.</p>
          </div>
          <span className="hidden h-14 w-14 shrink-0 place-items-center rounded-2xl bg-emerald-100 text-emerald-900 sm:grid"><MailCheck size={26} /></span>
        </div>

        <ReviewQueue
          drafts={queueDrafts}
          accountEmail={accountEmail}
          hasResume={Boolean(profile?.resumeFileName)}
          proofArtifacts={traits.proofArtifacts ?? []}
          profileAvailable={Boolean(profile)}
          profileStorageKey={profileStorageKey(session.user.id)}
          smtpEmail={sendingSetup?.smtpEmail ?? ""}
          hasSmtpPassword={Boolean(sendingSetup)}
          initialSendingSetupOpen={openSendingSetup}
        />
      </main>
    </div>
  );
}