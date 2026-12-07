import { getServerSession } from "next-auth";
import { NextResponse } from "next/server";
import { authOptions } from "@/lib/auth";
import { rankContacts } from "@/lib/contact-matching";
import { emailWordCount, parseEmailTemplateSettings, renderEmailTemplate } from "@/lib/email-template";
import { parseProfileTraits } from "@/lib/profile-traits";
import { prisma } from "@/lib/prisma";

export async function POST(request: Request) {
  const session = await getServerSession(authOptions);

  if (!session?.user?.id) {
    return NextResponse.json({ error: "Sign in to generate email drafts." }, { status: 401 });
  }
  const userId = session.user.id;

  let payload: unknown;

  try {
    payload = await request.json();
  } catch {
    return NextResponse.json({ error: "Choose contacts before generating drafts." }, { status: 400 });
  }

  const selectedIds = payload && typeof payload === "object" && !Array.isArray(payload) &&
    Array.isArray((payload as Record<string, unknown>).contactIds)
    ? [...new Set((payload as { contactIds: unknown[] }).contactIds.filter(
        (id): id is string => typeof id === "string" && id.length <= 64,
      ))]
    : [];
  const emailTemplate = parseEmailTemplateSettings(
    payload && typeof payload === "object" && !Array.isArray(payload)
      ? (payload as Record<string, unknown>).emailTemplate
      : undefined,
  );

  if (selectedIds.length === 0 || selectedIds.length > 20) {
    return NextResponse.json({ error: "Select between 1 and 20 contacts at a time." }, { status: 400 });
  }

  const queryResult = await Promise.all([
    prisma.userProfile.findUnique({
      where: { userId },
      select: { extractedTraits: true },
    }),
    prisma.contact.findMany({
      where: {
        id: { in: selectedIds },
        OR: [{ ownerUserId: null }, { ownerUserId: userId }],
      },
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
    }),
  ]).then(([profile, contacts]) => ({ profile, contacts, unavailable: false as const }))
    .catch(() => ({ profile: null, contacts: [], unavailable: true as const }));

  if (queryResult.unavailable) {
    return NextResponse.json({ error: "Contacts and profile data are temporarily unavailable. Please try again shortly." }, { status: 503 });
  }

  const { profile, contacts } = queryResult;

  if (!profile || contacts.length !== selectedIds.length) {
    return NextResponse.json({ error: "One or more selected contacts are unavailable." }, { status: 404 });
  }

  const traits = parseProfileTraits(profile.extractedTraits);
  const rankedById = new Map(rankContacts(contacts, traits).map((contact) => [contact.id, contact]));
  const candidates = contacts.map((contact) => {
    const ranked = rankedById.get(contact.id);
    const sharedConnections = ranked?.badges ?? [];
    const rendered = renderEmailTemplate({
      settings: emailTemplate,
      contactName: contact.name,
      company: contact.company,
      sharedSignals: [...sharedConnections, ...(ranked?.sharedSkills ?? []), ...(ranked?.sharedIndustries ?? [])],
      senderName: session.user.name ?? "",
    });
    return { contact, sharedConnections, rendered };
  });

  if (candidates.some(({ rendered }) => !rendered.subject || rendered.subject.length > 200 || !rendered.body ||
    emailWordCount(rendered.subject) + emailWordCount(rendered.body) >= 100)) {
    return NextResponse.json({ error: "One or more templates exceed the 100-word limit or have an empty subject/body. Shorten the template and try again." }, { status: 422 });
  }

  try {
    const createdDrafts = await prisma.$transaction(candidates.map(({ contact, sharedConnections, rendered }) => prisma.emailDraft.create({
      data: {
        userId,
        contactId: contact.id,
        recipientEmail: session.user.email ?? "",
        subject: rendered.subject,
        body: rendered.body,
        matchReason: sharedConnections.length > 0
          ? `Shared signals: ${sharedConnections.slice(0, 4).join("; ")}.`
          : "No direct overlap was confirmed; this is a neutral introduction draft.",
        status: "PENDING_REVIEW",
      },
      select: { id: true },
    })));
    return NextResponse.json({ draftIds: createdDrafts.map(({ id }) => id) }, { status: 201 });
  } catch {
    return NextResponse.json({ error: "Draft storage is temporarily unavailable. Please try again shortly." }, { status: 503 });
  }
}