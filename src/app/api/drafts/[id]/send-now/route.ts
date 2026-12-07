import { getServerSession } from "next-auth";
import { NextResponse } from "next/server";
import { authOptions } from "@/lib/auth";
import { dispatchDraft } from "@/lib/gmail-dispatch";
import { DraftDispatchError } from "@/lib/draft-dispatch-error";
import { isAllowedOutreachRecipient, isOutreachMode } from "@/lib/outreach-mode";
import { prisma } from "@/lib/prisma";

type RouteContext = { params: Promise<{ id: string }> };

function parseEdits(value: unknown) {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    return null;
  }

  const record = value as Record<string, unknown>;
  const recipientEmail = typeof record.recipientEmail === "string" ? record.recipientEmail.trim() : "";
  const subject = typeof record.subject === "string" ? record.subject.trim() : "";
  const body = typeof record.body === "string" ? record.body.trim() : "";
  const mode = record.mode;

  if (!isOutreachMode(mode) || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(recipientEmail) || recipientEmail.length > 254 ||
    !subject || subject.length > 200 || !body || body.length > 20_000 ||
    typeof record.attachResume !== "boolean") {
    return null;
  }

  return { recipientEmail, subject, body, attachResume: record.attachResume, mode };
}

export async function POST(request: Request, context: RouteContext) {
  const session = await getServerSession(authOptions);

  if (!session?.user?.id) {
    return NextResponse.json({ error: "Sign in to send this draft." }, { status: 401 });
  }

  let payload: unknown;

  try {
    payload = await request.json();
  } catch {
    return NextResponse.json({ error: "Review and save the draft before sending." }, { status: 400 });
  }

  const edits = parseEdits(payload);

  if (!edits) {
    return NextResponse.json({ error: "Enter a valid recipient, subject, and message." }, { status: 400 });
  }
  const { id } = await context.params;

  try {
    const draft = await prisma.emailDraft.findFirst({
      where: { id, userId: session.user.id, status: { in: ["PENDING_REVIEW", "SCHEDULED"] } },
      select: { contact: { select: { email: true, mxValid: true } } },
    });
    if (!draft) {
      return NextResponse.json({ error: "This draft is no longer available." }, { status: 404 });
    }
    if (!isAllowedOutreachRecipient({
      mode: edits.mode,
      recipientEmail: edits.recipientEmail,
      accountEmail: session.user.email,
      contactEmail: draft.contact.email,
      contactMxValid: draft.contact.mxValid,
    })) {
      return NextResponse.json({ error: edits.mode === "test"
        ? "Test sending is limited to your own signed-in email address."
        : "Live sending requires the selected contact's exact MX-verified email address." }, { status: 403 });
    }

    const result = await dispatchDraft({ draftId: id, userId: session.user.id, edits });
    return NextResponse.json({ sent: true, threadId: result.threadId });
  } catch (error) {
    if (error instanceof DraftDispatchError) {
      return NextResponse.json({
        error: error.message,
        ...(error.recoveryAction === "provider-send-failed" ? {
          recovery: { openInGmail: true, simulateTest: edits.mode === "test" },
        } : {}),
      }, { status: error.status });
    }

    console.error("Immediate email dispatch failed.", error);
    return NextResponse.json({ error: "The email could not be sent." }, { status: 500 });
  }
}