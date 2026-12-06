import { getServerSession } from "next-auth";
import { NextResponse } from "next/server";
import { authOptions } from "@/lib/auth";
import { dispatchDraft, DraftDispatchError } from "@/lib/gmail-dispatch";
import { isOwnTestRecipient } from "@/lib/safe-test-recipient";

type RouteContext = { params: Promise<{ id: string }> };

function parseEdits(value: unknown) {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    return null;
  }

  const record = value as Record<string, unknown>;
  const recipientEmail = typeof record.recipientEmail === "string" ? record.recipientEmail.trim() : "";
  const subject = typeof record.subject === "string" ? record.subject.trim() : "";
  const body = typeof record.body === "string" ? record.body.trim() : "";

  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(recipientEmail) || recipientEmail.length > 254 ||
    !subject || subject.length > 200 || !body || body.length > 20_000 ||
    typeof record.attachResume !== "boolean") {
    return null;
  }

  return { recipientEmail, subject, body, attachResume: record.attachResume };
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
  if (!isOwnTestRecipient(edits.recipientEmail, session.user.email)) {
    return NextResponse.json({ error: "Test sending is limited to your own signed-in email address." }, { status: 403 });
  }

  const { id } = await context.params;

  try {
    const result = await dispatchDraft({ draftId: id, userId: session.user.id, edits });
    return NextResponse.json({ sent: true, threadId: result.threadId });
  } catch (error) {
    if (error instanceof DraftDispatchError) {
      return NextResponse.json({ error: error.message }, { status: error.status });
    }

    console.error("Immediate email dispatch failed.", error);
    return NextResponse.json({ error: "The email could not be sent." }, { status: 500 });
  }
}