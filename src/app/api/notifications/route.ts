import { getServerSession } from "next-auth";
import { NextResponse } from "next/server";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export async function GET() {
  const session = await getServerSession(authOptions);

  if (!session?.user?.id) {
    return NextResponse.json({ error: "Sign in to view notifications." }, { status: 401 });
  }

  let notifications;
  try {
    notifications = await prisma.emailDraft.findMany({
      where: { userId: session.user.id, status: { in: ["REPLIED", "MEETING_BOOKED"] } },
      select: {
        id: true,
        status: true,
        updatedAt: true,
        contact: { select: { name: true, role: true, company: true } },
      },
      orderBy: [{ updatedAt: "desc" }, { createdAt: "desc" }],
      take: 20,
    });
  } catch {
    return NextResponse.json({ userId: session.user.id, notifications: [], unavailable: true });
  }

  return NextResponse.json({
    userId: session.user.id,
    notifications: notifications.map((notification) => ({
      ...notification,
      updatedAt: notification.updatedAt.toISOString(),
    })),
  });
}