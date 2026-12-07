import { getServerSession } from "next-auth";
import { NextResponse } from "next/server";
import { authOptions } from "@/lib/auth";
import { followUpSteps } from "@/lib/follow-up-sequence";
import { emailWordCount, parseEmailTemplateSettings, renderEmailTemplate } from "@/lib/email-template";
import { isAllowedOutreachRecipient, isOutreachMode } from "@/lib/outreach-mode";
import { prisma } from "@/lib/prisma";

type RouteContext = { params: Promise<{ id: string }> };

export async function POST(request: Request, context: RouteContext) {
  const session = await getServerSession(authOptions);

  if (!session?.user?.id) {
    return NextResponse.json({ error: "Sign in to generate follow-ups." }, { status: 401 });
  }
  const userId = session.user.id;

  let payload: unknown;
  try {
    payload = await request.json();
  } catch {
    return NextResponse.json({ error: "Choose Test Mode or Live Outreach before generating follow-ups." }, { status: 400 });
  }
  const record = payload && typeof payload === "object" && !Array.isArray(payload)
    ? payload as Record<string, unknown>
    : {};
  const mode = record.mode;
  const recipientEmail = typeof record.recipientEmail === "string" ? record.recipientEmail.trim() : "";
  const subject = typeof record.subject === "string" ? record.subject.trim() : "";
  const body = typeof record.body === "string" ? record.body.trim() : "";
  const attachResume = record.attachResume;
  const emailTemplate = parseEmailTemplateSettings(record.emailTemplate);
  if (!isOutreachMode(mode) || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(recipientEmail) || recipientEmail.length > 254 ||
    !subject || subject.length > 200 || !body || body.length > 20_000 || typeof attachResume !== "boolean") {
    return NextResponse.json({ error: "Choose an outreach mode and review the recipient and email before generating follow-ups." }, { status: 400 });
  }

  const { id } = await context.params;
  const [parent, user] = await Promise.all([
    prisma.emailDraft.findFirst({
      where: { id, userId },
      select: {
        id: true,
        contactId: true,
        sequenceStep: true,
        status: true,
        recipientEmail: true,
        subject: true,
        body: true,
        matchReason: true,
        contact: { select: { name: true, role: true, company: true, email: true, mxValid: true } },
        followUpDrafts: { select: { id: true } },
      },
    }),
    prisma.user.findUnique({ where: { id: userId }, select: { email: true, name: true, outreachEmail: true } }),
  ]);

  if (!parent || !user || parent.sequenceStep !== 1 || !["PENDING_REVIEW", "SCHEDULED", "SENT"].includes(parent.status)) {
    return NextResponse.json({ error: "This initial email is not available for a follow-up sequence." }, { status: 404 });
  }

  if (parent.followUpDrafts.length > 0) {
    return NextResponse.json({ error: "Follow-ups have already been generated for this email." }, { status: 409 });
  }

  if (!isAllowedOutreachRecipient({
    mode,
    recipientEmail,
    accountEmail: user.email,
    contactEmail: parent.contact.email,
    contactMxValid: parent.contact.mxValid,
  })) {
    return NextResponse.json({ error: mode === "test"
      ? "Test follow-ups are limited to your own signed-in email address."
      : "Live follow-ups require the selected contact's exact MX-verified email address." }, { status: 403 });
  }

  const sharedSignals = parent.matchReason.replace(/^Shared signals:\s*/i, "").replace(/\.$/, "").split(";").map((value) => value.trim()).filter(Boolean);
  const followUps = followUpSteps.map((step) => ({
    sequenceStep: step.sequenceStep,
    ...renderEmailTemplate({
      settings: emailTemplate,
      contactName: parent.contact.name,
      company: parent.contact.company,
      sharedSignals,
      matchReason: parent.matchReason,
      senderName: user.name ?? session.user.name ?? "",
      senderEmail: user.outreachEmail ?? user.email,
      kind: "FOLLOW_UP",
      followUpStep: step.sequenceStep === 3 ? 3 : 2,
    }),
  }));

  if (followUps.some(({ subject: followUpSubject, body: followUpBody }) => !followUpSubject || followUpSubject.length > 200 || !followUpBody ||
    emailWordCount(followUpSubject) + emailWordCount(followUpBody) >= 60)) {
    return NextResponse.json({ error: "The follow-up template exceeds the 60-word limit or has an empty subject/body. Shorten it and try again." }, { status: 422 });
  }

  if (parent.status !== "SENT") {
    const saved = await prisma.emailDraft.updateMany({
      where: { id: parent.id, userId, sequenceStep: 1, status: parent.status },
      data: { recipientEmail, subject, body, attachResume },
    });
    if (saved.count !== 1) {
      return NextResponse.json({ error: "The initial draft changed before follow-ups could be generated. Refresh and try again." }, { status: 409 });
    }
  }

  try {
    const created = await prisma.$transaction(async (transaction) => {
      const currentParent = await transaction.emailDraft.findFirst({
        where: { id: parent.id, userId, sequenceStep: 1, status: { in: ["PENDING_REVIEW", "SCHEDULED", "SENT"] } },
        select: { id: true, contactId: true, matchReason: true, contact: { select: { email: true, mxValid: true } } },
      });
      if (!currentParent) return null;
      const currentRecipient = mode === "test" ? user.email : currentParent.contact.email;
      if (!isAllowedOutreachRecipient({
        mode,
        recipientEmail: currentRecipient,
        accountEmail: user.email,
        contactEmail: currentParent.contact.email,
        contactMxValid: currentParent.contact.mxValid,
      })) return null;

      const existing = await transaction.emailDraft.count({ where: { parentDraftId: currentParent.id } });
      if (existing > 0) return null;

      const drafts = [];
      for (const [index, followUp] of followUps.entries()) {
        const step = followUpSteps[index];
        drafts.push(await transaction.emailDraft.create({
          data: {
            userId,
            contactId: currentParent.contactId,
            recipientEmail: currentRecipient,
            subject: followUp.subject,
            body: followUp.body,
            matchReason: currentParent.matchReason,
            status: "PENDING_REVIEW",
            sequenceStep: followUp.sequenceStep,
            parentDraftId: currentParent.id,
            followUpDelayDays: step.delayDays,
          },
          select: { id: true, sequenceStep: true },
        }));
      }
      return drafts;
    });

    if (!created) {
      return NextResponse.json({ error: "Follow-ups have already been generated or the initial email has changed." }, { status: 409 });
    }

    return NextResponse.json({ draftIds: created.map(({ id: draftId }) => draftId) }, { status: 201 });
  } catch (error) {
    if (error && typeof error === "object" && "code" in error && error.code === "P2002") {
      return NextResponse.json({ error: "Follow-ups have already been generated for this email." }, { status: 409 });
    }

    console.error("Follow-up generation failed.", error);
    return NextResponse.json({ error: "Follow-up generation failed. Please try again." }, { status: 502 });
  }
}