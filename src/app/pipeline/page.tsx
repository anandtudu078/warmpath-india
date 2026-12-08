import Link from "next/link";
import { connection } from "next/server";
import { ArrowLeft, GitBranch } from "lucide-react";
import { getServerSession } from "next-auth";
import { AppHeader } from "@/components/AppHeader";
import { AuthControl } from "@/components/AuthControl";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { parseUserPreferences } from "@/lib/user-settings";
import { pipelineStorageKey } from "@/lib/pipeline-local-storage";
import { PipelineBoard } from "@/app/pipeline/PipelineBoard";
import { DatabaseStatusNotice } from "@/components/DatabaseStatusNotice";

export default function PipelinePage() {
  return <PipelineContent />;
}

async function PipelineContent() {
  await connection();
  const session = await getServerSession(authOptions);

  if (!session?.user?.id) {
    return (
      <div className="min-h-screen">
        <AppHeader isSignedIn={false} />
        <main className="mx-auto w-full min-w-0 max-w-3xl px-4 py-16 text-center sm:px-8 sm:py-20">
          <section className="rounded-3xl border border-slate-200 bg-white p-10 shadow-sm">
            <h1 className="text-3xl font-semibold tracking-tight text-slate-950">Keep your conversations moving.</h1>
            <p className="mx-auto mt-3 max-w-lg text-sm leading-6 text-slate-600">Sign in to see scheduled outreach, replies, and meetings in your pipeline.</p>
            <div className="mt-6"><AuthControl isSignedIn={false} /></div>
          </section>
        </main>
      </div>
    );
  }

  const [draftResult, settingsResult] = await Promise.all([
    prisma.emailDraft.findMany({
    where: {
      userId: session.user.id,
      status: { in: ["SCHEDULED", "SENT", "REPLIED", "MEETING_BOOKED"] },
    },
    select: {
      id: true,
      subject: true,
      matchReason: true,
      status: true,
      scheduledAt: true,
      sentAt: true,
      contact: {
        select: {
          id: true,
          name: true,
          email: true,
          role: true,
          company: true,
          location: true,
          meetingNotes: {
            where: { userId: session.user.id },
            orderBy: [{ updatedAt: "desc" }, { meetingAt: "desc" }],
            take: 1,
            select: { title: true, notes: true, meetingAt: true },
          },
        },
      },
    },
    orderBy: [{ updatedAt: "desc" }, { createdAt: "desc" }],
    }).then((drafts) => ({ drafts, databaseAvailable: true as const })).catch(() => ({ drafts: null, databaseAvailable: false as const })),
    prisma.user.findUnique({ where: { id: session.user.id }, select: { settings: true } }).catch(() => null),
  ]);
  const databaseAvailable = draftResult.databaseAvailable;
  const drafts = draftResult.drafts ?? [];
  const preferences = parseUserPreferences(settingsResult?.settings);

  const pipelineDrafts = drafts.map((draft) => ({
    id: draft.id,
    subject: draft.subject,
    matchReason: draft.matchReason,
    status: draft.status as "SCHEDULED" | "SENT" | "REPLIED" | "MEETING_BOOKED",
    scheduledAt: draft.scheduledAt?.toISOString() ?? null,
    sentAt: draft.sentAt?.toISOString() ?? null,
    contact: {
      id: draft.contact.id,
      name: draft.contact.name,
      email: draft.contact.email,
      role: draft.contact.role,
      company: draft.contact.company,
      location: draft.contact.location,
    },
    meetingNote: draft.contact.meetingNotes[0]
      ? {
          title: draft.contact.meetingNotes[0].title,
          notes: draft.contact.meetingNotes[0].notes,
          meetingAt: draft.contact.meetingNotes[0].meetingAt.toISOString(),
        }
      : null,
  }));

  return (
    <div className="min-h-screen">
      <AppHeader isSignedIn />
      <main className="mx-auto w-full min-w-0 max-w-7xl px-4 py-8 sm:px-8 sm:py-12 lg:px-12 lg:py-16">
        <Link href="/review" className="inline-flex items-center gap-2 text-sm font-medium text-slate-500 transition hover:text-emerald-900">
          <ArrowLeft size={16} /> Back to review
        </Link>
        {!databaseAvailable && <DatabaseStatusNotice />}
        <div className="mt-7 flex items-end justify-between gap-5">
          <div>
            <p className="text-sm font-semibold uppercase tracking-[0.16em] text-emerald-800">Your outreach pipeline</p>
            <h1 className="mt-3 text-4xl font-semibold tracking-[-0.04em] text-slate-950 sm:text-5xl">Every good conversation starts somewhere.</h1>
            <p className="mt-4 max-w-2xl text-base leading-7 text-slate-600">Keep track of follow-ups, note what you learn, and make it easy to turn an introduction into a conversation.</p>
          </div>
          <span className="hidden h-14 w-14 shrink-0 place-items-center rounded-2xl bg-emerald-100 text-emerald-900 sm:grid"><GitBranch size={26} /></span>
        </div>
        <PipelineBoard
          drafts={pipelineDrafts}
          calendarEnabled={preferences.calendarEnabled}
          databaseAvailable={databaseAvailable}
          storageKey={pipelineStorageKey(session.user.id)}
        />
      </main>
    </div>
  );
}