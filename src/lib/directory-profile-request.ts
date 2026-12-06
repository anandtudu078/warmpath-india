export type DirectoryProfileRequest = {
  requestType: "CLAIM" | "REMOVE";
  name: string;
  email: string;
  profileUrl: string | null;
  message: string;
};

export function parseDirectoryProfileRequest(value: unknown): DirectoryProfileRequest | "spam" | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  const record = value as Record<string, unknown>;
  if (typeof record.website === "string" && record.website.trim()) return "spam";

  const requestType = record.requestType;
  const name = typeof record.name === "string" ? record.name.trim() : "";
  const email = typeof record.email === "string" ? record.email.trim().toLowerCase() : "";
  const profileUrl = typeof record.profileUrl === "string" ? record.profileUrl.trim() : "";
  const message = typeof record.message === "string" ? record.message.trim() : "";

  if (requestType !== "CLAIM" && requestType !== "REMOVE") return null;
  if (!name || name.length > 120 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 254) return null;
  if (message.length < 8 || message.length > 1500) return null;
  if (profileUrl) {
    if (profileUrl.length > 500) return null;
    try {
      const url = new URL(profileUrl);
      if (url.protocol !== "https:" || url.username || url.password) return null;
    } catch {
      return null;
    }
  }

  return { requestType, name, email, profileUrl: profileUrl || null, message };
}