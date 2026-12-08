import "server-only";
import { prisma } from "@/lib/prisma";
import { normalizeSuppressionEmail, createUnsubscribeToken } from "@/lib/unsubscribe-token";

const DEFAULT_BASE_URL = "http://localhost:3000";

export function appBaseUrl() {
  const configured = process.env.NEXTAUTH_URL?.trim() || process.env.NEXT_PUBLIC_APP_URL?.trim();
  return (configured || DEFAULT_BASE_URL).replace(/\/+$/, "");
}

export function unsubscribeUrl(userId: string, email: string) {
  const token = createUnsubscribeToken({ userId, email });
  return `${appBaseUrl()}/unsubscribe?token=${encodeURIComponent(token)}`;
}

export function appendUnsubscribeFooter({ body, userId, email }: { body: string; userId: string; email: string }) {
  if (!userId || !normalizeSuppressionEmail(email)) return body;
  const link = unsubscribeUrl(userId, email);
  if (body.includes(link)) return body;
  return `${body.trimEnd()}\n\n—\nNot the right fit? Unsubscribe from future emails: ${link}`;
}

export async function isSuppressed(userId: string, email: string) {
  const normalizedEmail = normalizeSuppressionEmail(email);
  if (!normalizedEmail) return false;
  const record = await prisma.suppression.findUnique({
    where: { userId_email: { userId, email: normalizedEmail } },
    select: { id: true },
  });
  return Boolean(record);
}

export async function suppressEmail({ userId, email, reason = "unsubscribed" }: { userId: string; email: string; reason?: string }) {
  const normalizedEmail = normalizeSuppressionEmail(email);
  if (!normalizedEmail) throw new Error("A recipient email is required to unsubscribe.");
  return prisma.suppression.upsert({
    where: { userId_email: { userId, email: normalizedEmail } },
    create: { userId, email: normalizedEmail, reason: reason.slice(0, 80) },
    update: { reason: reason.slice(0, 80) },
    select: { id: true, email: true, reason: true, createdAt: true },
  });
}

export async function listSuppressedEmails(userId: string) {
  return prisma.suppression.findMany({
    where: { userId },
    select: { id: true, email: true, reason: true, createdAt: true },
    orderBy: { createdAt: "desc" },
    take: 200,
  });
}
