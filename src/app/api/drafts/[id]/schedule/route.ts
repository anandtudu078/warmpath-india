import { getServerSession } from "next-auth";
import { NextResponse } from "next/server";
import { Prisma } from "@/generated/prisma/client";
import { authOptions } from "@/lib/auth";
import { getNextDraftSchedule } from "@/lib/draft-scheduling";
import { getFollowUpNotBefore } from "@/lib/follow-up-sequence";
import { isAllowedOutreachRecipient, isOutreachMode } from "@/lib/outreach-mode";
import { prisma } from "@/lib/prisma";

type RouteContext = { params: Promise<{ id: string }> };

class RecipientModeError extends Error {}

function parseEdits(value: unknown) {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    return null;
  }

  const record = value as Record<string, unknown>;
  const recipientEmail = typeof record.recipientEmail === "string" ? record.recipientEmail.trim() : "";
  const subject = typeof record.subject === "string" ? record.subject.trim() : "";
  const body = typeof record.body === "string" ? record.body.trim() : "";
  const mode = record.mode;

  if (!isOutreachMode(mode) || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(recipientEmail) || recipientEmail.length > 254 ||
    !subject || subject.length > 200 || !body || body.length > 20_000 ||
    typeof record.attachResume !== "boolean") {
    return null;
  }

  return { recipientEmail, subject, body, attachResume: record.attachResume, mode };
}

export async function POST(request: Request, context: RouteContext) {
  const session = await getServerSession(authOptions);

  if (!session?.user?.id) {
    return NextResponse.json({ error: "Sign in to schedule this draft." }, { status: 401 });
  }

  let payload: unknown;

  try {
    payload = await request.json();
  } catch {
    return NextResponse.json({ error: "Draft details and a sending window are required." }, { status: 400 });
  }

  const record = payload && typeof payload === "object" && !Array.isArray(payload)
    ? payload as Record<string, unknown>
    : {};
  const edits = parseEdits(record);
  const allowedDays = Array.isArray(record.allowedDays)
    ? record.allowedDays.filter((day): day is number => typeof day === "number")
    : [];
  const startHour = record.startHour;
  const endHour = record.endHour;
  const dailyCap = record.dailyCap;
  const timeZone = typeof record.timeZone === "string" ? record.timeZone : "";

  if (!edits || typeof startHour !== "number" || !Number.isInteger(startHour) ||
    typeof endHour !== "number" || !Number.isInteger(endHour) ||
    typeof dailyCap !== "number" || !Number.isInteger(dailyCap) || !timeZone || timeZone.length > 80) {
    return NextResponse.json({ error: "Check the recipient, message, and sending-window settings." }, { status: 400 });
  }
  const { id } = await context.params;

  try {
    const scheduled = await prisma.$transaction(async (transaction) => {
      const draft = await transaction.emailDraft.findFirst({
        where: {
          id,
          userId: session.user.id,
          status: { in: ["PENDING_REVIEW", "SCHEDULED"] },
        },
        select: {
          id: true,
          contactId: true,
          sequenceStep: true,
          followUpDelayDays: true,
          contact: { select: { email: true, mxValid: true } },
          parentDraft: {
            select: { id: true, userId: true, contactId: true, sequenceStep: true, status: true, scheduledAt: true, sentAt: true },
          },
        },
      });

      if (!draft) {
        return null;
      }

      if (!isAllowedOutreachRecipient({
        mode: edits.mode,
        recipientEmail: edits.recipientEmail,
        accountEmail: session.user.email,
        contactEmail: draft.contact.email,
        contactMxValid: draft.contact.mxValid,
      })) {
        throw new RecipientModeError("Recipient does not match the selected outreach mode.");
      }

      let schedulingBase = new Date();
      if (draft.sequenceStep > 1) {
        const parent = draft.parentDraft;
        if (!parent || parent.sequenceStep !== 1 || parent.userId !== session.user.id || parent.contactId !== draft.contactId ||
          !["SENT", "SCHEDULED"].includes(parent.status)) {
          return null;
        }

        const notBefore = getFollowUpNotBefore(parent.sentAt ?? parent.scheduledAt, draft.followUpDelayDays);
        if (!notBefore) {
          throw new Error("Schedule the initial email before scheduling its follow-ups.");
        }
        schedulingBase = new Date(Math.max(schedulingBase.getTime(), notBefore.getTime()));
      }

      if (edits.attachResume) {
        const profile = await transaction.userProfile.findUnique({
          where: { userId: session.user.id },
          select: { resumeFileName: true },
        });

        if (!profile?.resumeFileName) {
          throw new Error("Upload a PDF resume before attaching it.");
        }
      }

      const activityDrafts = await transaction.emailDraft.findMany({
        where: {
          userId: session.user.id,
          id: { not: id },
          status: { in: ["SCHEDULED", "SENT"] },
        },
        select: { status: true, scheduledAt: true, sentAt: true },
      });
      const activityTimes = activityDrafts
        .map((item) => item.status === "SENT" ? item.sentAt : item.scheduledAt)
        .filter((date): date is Date => date !== null);
      const scheduledAt = getNextDraftSchedule({
        now: schedulingBase,
        activityTimes,
        allowedDays,
        startHour,
        endHour,
        dailyCap,
        timeZone,
      });

      return transaction.emailDraft.update({
        where: { id },
        data: {
          recipientEmail: edits.recipientEmail,
          subject: edits.subject,
          body: edits.body,
          attachResume: edits.attachResume,
          status: "SCHEDULED",
          scheduledAt,
        },
        select: { id: true, scheduledAt: true },
      });
    }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });

    if (!scheduled) {
      return NextResponse.json({ error: "This draft is no longer available for scheduling." }, { status: 409 });
    }

    return NextResponse.json({ draftId: scheduled.id, scheduledAt: scheduled.scheduledAt });
  } catch (error) {
    if (error instanceof RecipientModeError) {
      return NextResponse.json({ error: edits.mode === "test"
        ? "Test scheduling is limited to your own signed-in email address."
        : "Live scheduling requires the selected contact's exact MX-verified email address." }, { status: 403 });
    }
    const message = error instanceof Error ? error.message : "This draft could not be scheduled.";
    if (message.includes("resume") || message.includes("initial email") || message.includes("No sending slot") ||
      message.includes("sending window") || error instanceof RangeError) {
      return NextResponse.json({ error: message }, { status: 400 });
    }

    console.error("Draft scheduling failed.", error);
    return NextResponse.json({ error: "This draft could not be scheduled. Please try again." }, { status: 409 });
  }
}