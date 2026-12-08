import { timingSafeEqual } from "node:crypto";
import { NextResponse } from "next/server";
import { dispatchDraft } from "@/lib/gmail-dispatch";
import { DraftDispatchError } from "@/lib/draft-dispatch-error";
import { prisma } from "@/lib/prisma";
import { syncRepliesForAllUsers } from "@/lib/reply-sync";

function hasValidSecret(request: Request, secret: string) {
  const supplied = request.headers.get("authorization")?.replace(/^Bearer\s+/i, "") ??
    request.headers.get("x-cron-secret") ?? "";
  const expectedBuffer = Buffer.from(secret);
  const suppliedBuffer = Buffer.from(supplied);

  return expectedBuffer.length === suppliedBuffer.length && timingSafeEqual(expectedBuffer, suppliedBuffer);
}

export async function POST(request: Request) {
  const secret = process.env.CRON_SECRET;

  if (!secret) {
    return NextResponse.json({ error: "Scheduled dispatch is not configured." }, { status: 503 });
  }

  if (!hasValidSecret(request, secret)) {
    return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
  }

  // Record replies before dispatching so a follow-up never goes out after a contact answers.
  let replySync = null;
  try {
    replySync = await syncRepliesForAllUsers();
  } catch (error) {
    console.error("Scheduled reply sync failed; continuing with dispatch.", error);
  }

  const dueDrafts = await prisma.emailDraft.findMany({
    where: {
      status: "SCHEDULED",
      scheduledAt: { lte: new Date() },
      OR: [
        { parentDraftId: null },
        { parentDraft: { is: { status: "SENT" } } },
      ],
    },
    orderBy: { scheduledAt: "asc" },
    take: 25,
    select: { id: true },
  });
  const failures: Array<{ draftId: string; error: string }> = [];
  let sent = 0;

  for (const draft of dueDrafts) {
    try {
      await dispatchDraft({ draftId: draft.id, dueOnly: true });
      sent += 1;
    } catch (error) {
      failures.push({
        draftId: draft.id,
        error: error instanceof DraftDispatchError ? error.message : "Dispatch failed.",
      });
    }
  }

  return NextResponse.json({ sent, failures, replySync });
}