import { NextResponse } from "next/server";
import { getApiSession } from "@/lib/api-session";
import { parseUserPreferences } from "@/lib/user-settings";
import { prisma } from "@/lib/prisma";

export async function GET() {
  const session = await getApiSession();
  if (!session?.user?.id) return NextResponse.json({ error: "Sign in to check export status." }, { status: 401 });
  try {
    const user = await prisma.user.findUnique({ where: { id: session.user.id }, select: { settings: true } });
    if (!user) return NextResponse.json({ error: "This account is no longer available." }, { status: 404 });
    return NextResponse.json({ lastExportAt: parseUserPreferences(user.settings).lastExportAt });
  } catch {
    return NextResponse.json({ error: "Export status is temporarily unavailable." }, { status: 503 });
  }
}