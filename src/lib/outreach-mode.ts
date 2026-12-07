export type OutreachMode = "test" | "live";

export function isOutreachMode(value: unknown): value is OutreachMode {
  return value === "test" || value === "live";
}

function normalizedEmail(value: string | null | undefined) {
  return value?.trim().toLowerCase() ?? "";
}

export function isAllowedOutreachRecipient({
  mode,
  recipientEmail,
  accountEmail,
  contactEmail,
  contactMxValid,
}: {
  mode: OutreachMode;
  recipientEmail: string;
  accountEmail: string | null | undefined;
  contactEmail: string;
  contactMxValid: boolean | null | undefined;
}) {
  const recipient = normalizedEmail(recipientEmail);
  if (!recipient) return false;

  if (mode === "test") {
    return recipient === normalizedEmail(accountEmail) && Boolean(normalizedEmail(accountEmail));
  }

  return contactMxValid === true && recipient === normalizedEmail(contactEmail);
}

export function isAllowedDispatchRecipient({
  recipientEmail,
  accountEmail,
  contactEmail,
  contactMxValid,
}: {
  recipientEmail: string;
  accountEmail: string | null | undefined;
  contactEmail: string;
  contactMxValid: boolean | null | undefined;
}) {
  return isAllowedOutreachRecipient({
    mode: "test",
    recipientEmail,
    accountEmail,
    contactEmail,
    contactMxValid,
  }) || isAllowedOutreachRecipient({
    mode: "live",
    recipientEmail,
    accountEmail,
    contactEmail,
    contactMxValid,
  });
}