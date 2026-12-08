export type ThreadMessage = {
  id?: string | null;
  labelIds?: string[] | null;
};

/**
 * Gmail applies the SENT label to messages the account sent. Any other
 * non-draft message in a thread delivered to the inbox is a reply from the
 * recipient, which means the follow-up sequence should stop.
 */
export function threadHasReply(messages: ThreadMessage[] | null | undefined) {
  if (!Array.isArray(messages)) return false;
  return messages.some((message) => {
    const labels = message?.labelIds ?? [];
    if (labels.includes("DRAFT")) return false;
    return !labels.includes("SENT");
  });
}

export function shouldCancelPendingFollowUp(status: string) {
  return status === "PENDING_REVIEW" || status === "SCHEDULED";
}
