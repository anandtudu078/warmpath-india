import { getServerSession } from "next-auth";
import { NextResponse } from "next/server";
import { authOptions } from "@/lib/auth";
import { parseUserPreferences } from "@/lib/user-settings";
import { prisma } from "@/lib/prisma";

export async function GET() {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) return NextResponse.json({ error: "Sign in to check export status." }, { status: 401 });
  try {
    const user = await prisma.user.findUnique({ where: { id: session.user.id }, select: { settings: true } });
    if (!user) return NextResponse.json({ error: "This account is no longer available." }, { status: 404 });
    return NextResponse.json({ lastExportAt: parseUserPreferences(user.settings).lastExportAt });
  } catch {
    return NextResponse.json({ error: "Export status is temporarily unavailable." }, { status: 503 });
  }
}