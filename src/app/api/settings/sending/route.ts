import { getServerSession } from "next-auth";
import { NextResponse } from "next/server";
import { authOptions } from "@/lib/auth";
import { normalizeGmailAppPassword } from "@/lib/sending-credentials";
import { prisma } from "@/lib/prisma";
import { encryptToken } from "@/lib/token-encryption";

export async function POST(request: Request) {
  const session = await getServerSession(authOptions);

  if (!session?.user?.id) {
    return NextResponse.json({ error: "Sign in to update sending setup." }, { status: 401 });
  }

  let payload: unknown;

  try {
    payload = await request.json();
  } catch {
    return NextResponse.json({ error: "Enter a Gmail address and App Password." }, { status: 400 });
  }

  const record = payload && typeof payload === "object" && !Array.isArray(payload)
    ? payload as Record<string, unknown>
    : {};
  const email = typeof record.email === "string" ? record.email.trim().toLowerCase() : "";
  const rawAppPassword = typeof record.appPassword === "string" ? record.appPassword.trim() : null;
  const appPassword = rawAppPassword ? normalizeGmailAppPassword(rawAppPassword) : null;

  if (!/^[^\s@]+@gmail\.com$/i.test(email) || email.length > 254 || rawAppPassword === null ||
    (rawAppPassword.length > 0 && !appPassword)) {
    return NextResponse.json({ error: "Enter a valid Gmail address and 16-character App Password." }, { status: 400 });
  }

  const user = await prisma.user.findUnique({
    where: { id: session.user.id },
    select: { smtpEmail: true, smtpAppPasswordEncrypted: true },
  });

  if (!user) {
    return NextResponse.json({ error: "Your account could not be found." }, { status: 404 });
  }

  if (!appPassword && (!user.smtpAppPasswordEncrypted || user.smtpEmail !== email)) {
    return NextResponse.json({ error: "Enter an App Password to connect or change the Gmail account." }, { status: 400 });
  }

  try {
    await prisma.user.update({
      where: { id: session.user.id },
      data: {
        smtpEmail: email,
        ...(appPassword ? { smtpAppPasswordEncrypted: encryptToken(appPassword) } : {}),
      },
    });
  } catch (error) {
    console.error("Could not save SMTP sending setup.", error);
    return NextResponse.json({ error: "Sending setup could not be saved." }, { status: 500 });
  }

  return NextResponse.json({ configured: true, email });
}

export async function DELETE() {
  const session = await getServerSession(authOptions);

  if (!session?.user?.id) {
    return NextResponse.json({ error: "Sign in to update sending setup." }, { status: 401 });
  }

  await prisma.user.update({
    where: { id: session.user.id },
    data: { smtpEmail: null, smtpAppPasswordEncrypted: null },
  });

  return NextResponse.json({ configured: false });
}