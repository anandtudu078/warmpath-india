import { getServerSession } from "next-auth";
import { NextResponse } from "next/server";
import { authOptions } from "@/lib/auth";
import { isAllowedOutreachRecipient, isOutreachMode } from "@/lib/outreach-mode";
import { prisma } from "@/lib/prisma";

type RouteContext = { params: Promise<{ id: string }> };

export async function POST(request: Request, context: RouteContext) {
  const session = await getServerSession(authOptions);

  if (!session?.user?.id) {
    return NextResponse.json({ error: "Sign in to update this draft." }, { status: 401 });
  }

  let payload: unknown;

  try {
    payload = await request.json();
  } catch {
    return NextResponse.json({ error: "Review the recipient and message before opening Gmail." }, { status: 400 });
  }

  const record = payload && typeof payload === "object" && !Array.isArray(payload)
    ? payload as Record<string, unknown>
    : {};
  const recipientEmail = typeof record.recipientEmail === "string" ? record.recipientEmail.trim() : "";
  const subject = typeof record.subject === "string" ? record.subject.trim() : "";
  const body = typeof record.body === "string" ? record.body.trim() : "";
  const mode = record.mode;

  if (!isOutreachMode(mode) || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(recipientEmail) || recipientEmail.length > 254 ||
    !subject || subject.length > 200 || !body || body.length > 20_000 ||
    typeof record.attachResume !== "boolean") {
    return NextResponse.json({ error: "Enter a valid recipient, subject, and message." }, { status: 400 });
  }
  const { id } = await context.params;
  const draft = await prisma.emailDraft.findFirst({
    where: { id, userId: session.user.id, status: { in: ["PENDING_REVIEW", "SCHEDULED"] } },
    select: { contact: { select: { email: true, mxValid: true } } },
  });
  if (!draft) {
    return NextResponse.json({ error: "This draft is no longer available." }, { status: 404 });
  }
  if (!isAllowedOutreachRecipient({
    mode,
    recipientEmail,
    accountEmail: session.user.email,
    contactEmail: draft.contact.email,
    contactMxValid: draft.contact.mxValid,
  })) {
    return NextResponse.json({ error: mode === "test"
      ? "Test Gmail previews can only be addressed to your own signed-in email."
      : "Live Gmail compose requires the selected contact's exact MX-verified email address." }, { status: 403 });
  }

  const composeParams = new URLSearchParams({ view: "cm", fs: "1", to: recipientEmail, su: subject, body });
  const result = await prisma.emailDraft.updateMany({
    where: {
      id,
      userId: session.user.id,
      status: { in: ["PENDING_REVIEW", "SCHEDULED"] },
      OR: [
        { sequenceStep: 1 },
        { parentDraft: { is: { status: "SENT" } } },
      ],
    },
    data: {
      recipientEmail,
      subject,
      body,
      attachResume: record.attachResume,
    },
  });

  if (result.count !== 1) {
    return NextResponse.json({ error: "This draft is no longer available." }, { status: 409 });
  }

  return NextResponse.json({ opened: true, composeUrl: `https://mail.google.com/mail/?${composeParams.toString()}` });
}