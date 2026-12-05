export function normalizeGmailAppPassword(value: string) {
  const password = value.replace(/\s/g, "");
  return /^[a-zA-Z0-9]{16}$/.test(password) ? password : null;
}