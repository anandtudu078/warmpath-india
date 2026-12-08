import { createHmac, timingSafeEqual } from "node:crypto";

export type UnsubscribeTokenPayload = {
  userId: string;
  email: string;
};

export function normalizeSuppressionEmail(value: string) {
  return value.trim().toLowerCase();
}

function signingKey() {
  const configured = process.env.TOKEN_ENCRYPTION_KEY ?? process.env.NEXTAUTH_SECRET;
  if (!configured) {
    throw new Error("TOKEN_ENCRYPTION_KEY or NEXTAUTH_SECRET must be configured to sign unsubscribe links.");
  }
  const decoded = Buffer.from(configured, "base64");
  // TOKEN_ENCRYPTION_KEY is a base64-encoded 32-byte key; fall back to raw bytes for other secrets.
  return decoded.length === 32 ? decoded : Buffer.from(configured, "utf8");
}

function sign(encodedPayload: string) {
  return createHmac("sha256", signingKey()).update(encodedPayload).digest("base64url");
}

export function createUnsubscribeToken({ userId, email }: UnsubscribeTokenPayload) {
  const normalizedEmail = normalizeSuppressionEmail(email);
  const encodedPayload = Buffer.from(JSON.stringify({ u: userId, e: normalizedEmail }), "utf8").toString("base64url");
  return `${encodedPayload}.${sign(encodedPayload)}`;
}

export function readUnsubscribeToken(token: string): UnsubscribeTokenPayload | null {
  const [encodedPayload, signature, extra] = token.split(".");
  if (!encodedPayload || !signature || extra) return null;

  let expected: Buffer;
  let supplied: Buffer;
  try {
    expected = Buffer.from(sign(encodedPayload), "utf8");
    supplied = Buffer.from(signature, "utf8");
  } catch {
    return null;
  }
  if (expected.length !== supplied.length || !timingSafeEqual(expected, supplied)) return null;

  try {
    const parsed: unknown = JSON.parse(Buffer.from(encodedPayload, "base64url").toString("utf8"));
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) return null;
    const record = parsed as Record<string, unknown>;
    if (typeof record.u !== "string" || !record.u || typeof record.e !== "string") return null;
    const email = normalizeSuppressionEmail(record.e);
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 254) return null;
    return { userId: record.u, email };
  } catch {
    return null;
  }
}
