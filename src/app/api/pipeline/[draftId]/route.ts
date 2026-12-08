import { NextResponse } from "next/server";
import { getApiSession } from "@/lib/api-session";
import { getSequenceRootDraftId } from "@/lib/follow-up-sequence";
import { prisma } from "@/lib/prisma";

type RouteContext = { params: Promise<{ draftId: string }> };
type PipelineStatus = "SCHEDULED" | "SENT" | "REPLIED" | "MEETING_BOOKED";
const pipelineStatuses: PipelineStatus[] = ["SCHEDULED", "SENT", "REPLIED", "MEETING_BOOKED"];

function parseMeetingNote(value: unknown) {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    return null;
  }

  const record = value as Record<string, unknown>;
  const title = typeof record.title === "string" ? record.title.trim() : "";
  const notes = typeof record.notes === "string" ? record.notes.trim() : "";
  const meetingAtValue = typeof record.meetingAt === "string" ? record.meetingAt : "";
  const meetingAt = new Date(meetingAtValue);

  if (title.length > 160 || notes.length > 10_000 || !meetingAtValue || !Number.isFinite(meetingAt.getTime())) {
    return null;
  }

  return { title: title || null, notes, meetingAt };
}

export async function PATCH(request: Request, context: RouteContext) {
  let session;
  try {
    session = await getApiSession();
  } catch (error) {
    console.error("Pipeline update session lookup failed.", error);
    return NextResponse.json({ error: "Sign in to update this outreach." }, { status: 401 });
  }

  if (!session?.user?.id) {
    return NextResponse.json({ error: "Sign in to update this outreach." }, { status: 401 });
  }
  const userId = session.user.id;

  let payload: unknown;

  try {
    payload = await request.json();
  } catch {
    return NextResponse.json({ error: "Send a valid pipeline update." }, { status: 400 });
  }

  const record = payload && typeof payload === "object" && !Array.isArray(payload)
    ? payload as Record<string, unknown>
    : {};
  const statusValue = record.status;
  const status = typeof statusValue === "string" && pipelineStatuses.includes(statusValue as PipelineStatus)
    ? statusValue as PipelineStatus
    : undefined;
  const meetingNote = record.meetingNote === undefined ? undefined : parseMeetingNote(record.meetingNote);

  if ((statusValue !== undefined && !status) || (record.meetingNote !== undefined && !meetingNote) ||
    (!status && !meetingNote)) {
    return NextResponse.json({ error: "Check the status and meeting note details." }, { status: 400 });
  }

  try {
    const { draftId } = await context.params;
    const updated = await prisma.$transaction(async (transaction) => {
      const draft = await transaction.emailDraft.findFirst({
        where: { id: draftId, userId },
        select: { id: true, contactId: true, status: true, scheduledAt: true, sentAt: true, sequenceStep: true, parentDraftId: true },
      });

      if (!draft || !pipelineStatuses.includes(draft.status as PipelineStatus)) {
        return false;
      }

      if (status) {
        await transaction.emailDraft.update({
          where: { id: draft.id },
          data: {
            status,
            scheduledAt: status === "SCHEDULED" ? draft.scheduledAt : null,
            sentAt: status === "SCHEDULED" ? null : draft.sentAt ?? new Date(),
          },
        });

        if (status === "REPLIED" || status === "MEETING_BOOKED") {
          const sequenceRootId = getSequenceRootDraftId(draft);
          await transaction.emailDraft.updateMany({
            where: {
              userId,
              contactId: draft.contactId,
              parentDraftId: sequenceRootId,
              id: { not: draft.id },
              status: { in: ["PENDING_REVIEW", "SCHEDULED"] },
            },
            data: { status: "CANCELLED", scheduledAt: null },
          });
        }
      }

      if (meetingNote) {
        const existingNote = await transaction.meetingNote.findFirst({
          where: { userId, contactId: draft.contactId },
          orderBy: [{ updatedAt: "desc" }, { meetingAt: "desc" }],
          select: { id: true },
        });
        const shouldKeepNote = Boolean(meetingNote.title || meetingNote.notes ||
          status === "MEETING_BOOKED" || draft.status === "MEETING_BOOKED");

        if (shouldKeepNote) {
          const data = { ...meetingNote, notes: meetingNote.notes };
          if (existingNote) {
            await transaction.meetingNote.update({ where: { id: existingNote.id }, data });
          } else {
            await transaction.meetingNote.create({
              data: { ...data, userId, contactId: draft.contactId },
            });
          }
        } else if (existingNote) {
          await transaction.meetingNote.delete({ where: { id: existingNote.id } });
        }
      }

      return true;
    });

    if (!updated) {
      return NextResponse.json({ error: "This outreach is no longer available." }, { status: 404 });
    }

    return NextResponse.json({ updated: true });
  } catch (error) {
    console.error("Pipeline update failed.", error);
    return NextResponse.json({ error: "The pipeline update could not be saved." }, { status: 500 });
  }
}