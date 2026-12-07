import { getServerSession } from "next-auth";
import { NextResponse } from "next/server";
import { authOptions } from "@/lib/auth";
import { normalizeSettingsEmail } from "@/lib/user-settings";
import { prisma } from "@/lib/prisma";

const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export async function GET() {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) return NextResponse.json({ error: "Sign in to manage past chats." }, { status: 401 });

  try {
    const chats = await prisma.pastChat.findMany({
      where: { userId: session.user.id },
      select: { id: true, name: true, email: true, contactId: true, createdAt: true },
      orderBy: { createdAt: "desc" },
    });
    return NextResponse.json({ chats });
  } catch {
    return NextResponse.json({ error: "Past chats are temporarily unavailable." }, { status: 503 });
  }
}

export async function POST(request: Request) {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) return NextResponse.json({ error: "Sign in to record a past chat." }, { status: 401 });

  let payload: unknown;
  try {
    payload = await request.json();
  } catch {
    return NextResponse.json({ error: "Enter the person's name and email." }, { status: 400 });
  }
  const record = payload && typeof payload === "object" && !Array.isArray(payload) ? payload as Record<string, unknown> : {};
  const name = typeof record.name === "string" ? record.name.trim().slice(0, 100) : "";
  const email = typeof record.email === "string" ? normalizeSettingsEmail(record.email) : "";
  const requestedContactId = typeof record.contactId === "string" ? record.contactId.slice(0, 64) : null;
  if (!name || !emailPattern.test(email) || email.length > 254) {
    return NextResponse.json({ error: "Enter a valid name and email address." }, { status: 400 });
  }

  try {
    const contact = requestedContactId ? await prisma.contact.findFirst({
      where: { id: requestedContactId, OR: [{ ownerUserId: null }, { ownerUserId: session.user.id }] },
      select: { id: true, email: true },
    }) : null;
    if (requestedContactId && (!contact || normalizeSettingsEmail(contact.email) !== email)) {
      return NextResponse.json({ error: "Choose a contact whose email matches this past chat." }, { status: 400 });
    }
    const chat = await prisma.pastChat.upsert({
      where: { userId_email: { userId: session.user.id, email } },
      create: { userId: session.user.id, contactId: contact?.id ?? null, email, name },
      update: { contactId: contact?.id ?? null, name },
      select: { id: true, name: true, email: true, contactId: true, createdAt: true },
    });
    return NextResponse.json({ chat }, { status: 201 });
  } catch {
    return NextResponse.json({ error: "This past chat could not be saved." }, { status: 503 });
  }
}

export async function DELETE(request: Request) {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) return NextResponse.json({ error: "Sign in to remove a past chat." }, { status: 401 });
  let payload: unknown;
  try {
    payload = await request.json();
  } catch {
    return NextResponse.json({ error: "Choose a past chat to remove." }, { status: 400 });
  }
  const id = payload && typeof payload === "object" && !Array.isArray(payload) && typeof (payload as Record<string, unknown>).id === "string"
    ? (payload as Record<string, string>).id
    : "";
  if (!id || id.length > 64) return NextResponse.json({ error: "Choose a past chat to remove." }, { status: 400 });

  try {
    const result = await prisma.pastChat.deleteMany({ where: { id, userId: session.user.id } });
    return result.count ? NextResponse.json({ removed: true }) : NextResponse.json({ error: "Past chat not found." }, { status: 404 });
  } catch {
    return NextResponse.json({ error: "Past chat could not be removed." }, { status: 503 });
  }
}