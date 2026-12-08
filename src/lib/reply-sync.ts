import "server-only";
import { gmailClient } from "@/lib/gmail-dispatch";
import { prisma } from "@/lib/prisma";
import { threadHasReply } from "@/lib/reply-detection";

export type ReplySyncSummary = {
  checked: number;
  replied: number;
  cancelledFollowUps: number;
  failed: number;
};

export type AllUsersReplySyncSummary = ReplySyncSummary & {
  users: number;
  unavailable: number;
};

const MAX_THREADS_PER_SYNC = 100;

/**
 * Reads the Gmail threads for recently sent drafts and records replies.
 * A reply marks the draft REPLIED and cancels any follow-up still waiting
 * on that thread, so nobody receives a "just following up" after answering.
 */
export async function syncRepliesForUser(userId: string): Promise<ReplySyncSummary> {
  const summary: ReplySyncSummary = { checked: 0, replied: 0, cancelledFollowUps: 0, failed: 0 };
  const drafts = await prisma.emailDraft.findMany({
    where: { userId, status: "SENT", gmailThreadId: { not: null } },
    select: { id: true, gmailThreadId: true },
    take: MAX_THREADS_PER_SYNC,
  });
  if (!drafts.length) return summary;

  const { client } = await gmailClient(userId);

  for (const draft of drafts) {
    if (!draft.gmailThreadId) continue;
    summary.checked += 1;
    try {
      const thread = await client.users.threads.get({
        userId: "me",
        id: draft.gmailThreadId,
        format: "minimal",
      });
      if (!threadHasReply(thread.data.messages)) continue;

      const [updated, cancelled] = await prisma.$transaction([
        prisma.emailDraft.updateMany({
          where: { id: draft.id, userId, status: "SENT" },
          data: { status: "REPLIED" },
        }),
        prisma.emailDraft.updateMany({
          where: {
            userId,
            parentDraftId: draft.id,
            status: { in: ["PENDING_REVIEW", "SCHEDULED"] },
          },
          data: { status: "CANCELLED" },
        }),
      ]);
      summary.replied += updated.count;
      summary.cancelledFollowUps += cancelled.count;
    } catch (error) {
      summary.failed += 1;
      console.error(`Reply sync failed for draft ${draft.id}.`, error);
    }
  }

  return summary;
}

export async function syncRepliesForAllUsers(): Promise<AllUsersReplySyncSummary> {
  const totals: AllUsersReplySyncSummary = {
    users: 0,
    checked: 0,
    replied: 0,
    cancelledFollowUps: 0,
    failed: 0,
    unavailable: 0,
  };

  let senders: Array<{ userId: string }>;
  try {
    senders = await prisma.emailDraft.findMany({
      where: { status: "SENT", gmailThreadId: { not: null } },
      select: { userId: true },
      distinct: ["userId"],
    });
  } catch (error) {
    console.error("Reply sync could not list sent threads.", error);
    totals.unavailable += 1;
    return totals;
  }

  for (const sender of senders) {
    try {
      const summary = await syncRepliesForUser(sender.userId);
      totals.users += 1;
      totals.checked += summary.checked;
      totals.replied += summary.replied;
      totals.cancelledFollowUps += summary.cancelledFollowUps;
      totals.failed += summary.failed;
    } catch (error) {
      totals.unavailable += 1;
      console.error(`Reply sync is unavailable for user ${sender.userId}.`, error);
    }
  }

  return totals;
}
