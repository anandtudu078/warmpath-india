import { getServerSession } from "next-auth";
import { NextResponse } from "next/server";
import { authOptions } from "@/lib/auth";
import { rankContacts } from "@/lib/contact-matching";
import { emailWordCount, parseEmailTemplateSettings, renderEmailTemplate } from "@/lib/email-template";
import { parseProfileTraits } from "@/lib/profile-traits";
import { applyUserPreferencesToTraits, parseUserPreferences } from "@/lib/user-settings";
import { prisma } from "@/lib/prisma";

export async function POST(request: Request) {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Sign in to update draft templates." }, { status: 401 });
  }

  let payload: unknown;
  try {
    payload = await request.json();
  } catch {
    return NextResponse.json({ error: "Template settings are missing or invalid." }, { status: 400 });
  }

  const record = payload && typeof payload === "object" && !Array.isArray(payload)
    ? payload as Record<string, unknown>
    : {};
  const settings = parseEmailTemplateSettings(record.emailTemplate);

  try {
    const [profile, drafts, user] = await Promise.all([
      prisma.userProfile.findUnique({
        where: { userId: session.user.id },
        select: { extractedTraits: true },
      }),
      prisma.emailDraft.findMany({
        where: { userId: session.user.id, status: { in: ["PENDING_REVIEW", "SCHEDULED"] } },
        select: {
          id: true,
          sequenceStep: true,
          matchReason: true,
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
            },
          },
        },
      }),
      prisma.user.findUnique({ where: { id: session.user.id }, select: { name: true, email: true, outreachEmail: true, settings: true } }),
    ]);

    const traits = applyUserPreferencesToTraits(parseProfileTraits(profile?.extractedTraits), parseUserPreferences(user?.settings));
    const rankedById = new Map(rankContacts(drafts.map(({ contact }) => contact), traits).map((contact) => [contact.id, contact]));
    const updates = drafts.map((draft) => {
      const ranked = rankedById.get(draft.contact.id);
      const followUp = draft.sequenceStep > 1;
      const rendered = renderEmailTemplate({
        settings,
        contactName: draft.contact.name,
        company: draft.contact.company,
        sharedSignals: [...(ranked?.badges ?? []), ...(ranked?.sharedSkills ?? []), ...(ranked?.sharedIndustries ?? [])],
        matchReason: draft.matchReason,
        senderName: user?.name ?? session.user.name ?? "",
        senderEmail: user?.outreachEmail ?? user?.email ?? "",
        kind: followUp ? "FOLLOW_UP" : settings.style,
        followUpStep: draft.sequenceStep === 3 ? 3 : 2,
      });
      return { id: draft.id, followUp, rendered };
    });

    if (updates.some(({ followUp, rendered }) => !rendered.subject || rendered.subject.length > 200 || !rendered.body ||
      emailWordCount(rendered.subject) + emailWordCount(rendered.body) >= (followUp ? 60 : 100))) {
      return NextResponse.json({ error: "One or more templates exceed the word limit or have an empty subject/body. Shorten the template and try again." }, { status: 422 });
    }

    if (updates.length === 0) {
      return NextResponse.json({ updated: 0 });
    }

    const results = await prisma.$transaction(updates.map(({ id, rendered }) => prisma.emailDraft.updateMany({
      where: { id, userId: session.user.id, status: { in: ["PENDING_REVIEW", "SCHEDULED"] } },
      data: { subject: rendered.subject, body: rendered.body },
    })));
    const updated = results.reduce((count, result) => count + result.count, 0);
    return NextResponse.json({ updated });
  } catch {
    return NextResponse.json({ error: "Unsent drafts could not be updated. Please try again." }, { status: 503 });
  }
}