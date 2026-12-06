export function isHiddenUnverifiedContact({
  ownerUserId,
  email,
  role,
  tags,
  hasUserDraft,
}: {
  ownerUserId: string | null;
  email: string;
  role: string;
  tags: string[];
  hasUserDraft: boolean;
}) {
  if (ownerUserId || hasUserDraft) return false;
  if (email.trim().toLowerCase().endsWith("@example.com")) return true;
  return /\b(?:investor|venture capital|private equity|investment banking|investment director)\b/i.test([role, ...tags].join(" "));
}