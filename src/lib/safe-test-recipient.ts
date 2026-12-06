export function isOwnTestRecipient(recipientEmail: string, accountEmail: string | null | undefined) {
  const recipient = recipientEmail.trim().toLowerCase();
  const account = accountEmail?.trim().toLowerCase() ?? "";
  return Boolean(account && recipient && recipient === account);
}