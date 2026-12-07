import { getServerSession } from "next-auth";
import { NextResponse } from "next/server";
import { authOptions } from "@/lib/auth";
import { normalizeSettingsEmail } from "@/lib/user-settings";
import { prisma } from "@/lib/prisma";

export async function DELETE(request: Request) {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) return NextResponse.json({ error: "Sign in to delete your account." }, { status: 401 });
  let payload: unknown;
  try {
    payload = await request.json();
  } catch {
    return NextResponse.json({ error: "Confirm account deletion by entering your sign-in email." }, { status: 400 });
  }
  const confirmation = payload && typeof payload === "object" && !Array.isArray(payload) && typeof (payload as Record<string, unknown>).confirmation === "string"
    ? normalizeSettingsEmail((payload as Record<string, string>).confirmation)
    : "";
  try {
    const user = await prisma.user.findUnique({ where: { id: session.user.id }, select: { email: true } });
    if (!user) return NextResponse.json({ error: "This account is no longer available." }, { status: 404 });
    if (!confirmation || confirmation !== normalizeSettingsEmail(user.email)) {
      return NextResponse.json({ error: "The confirmation must match your Google sign-in email." }, { status: 400 });
    }
    await prisma.user.delete({ where: { id: session.user.id } });
    return NextResponse.json({ deleted: true });
  } catch {
    return NextResponse.json({ error: "The account could not be deleted. Please try again." }, { status: 503 });
  }
}