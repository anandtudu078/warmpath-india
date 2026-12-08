import { getServerSession } from "next-auth";
import { NextResponse } from "next/server";
import { authOptions } from "@/lib/auth";
import { listSuppressedEmails } from "@/lib/suppression";

export async function GET() {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Sign in to view unsubscribed addresses." }, { status: 401 });
  }

  try {
    const suppressions = await listSuppressedEmails(session.user.id);
    return NextResponse.json({
      suppressions: suppressions.map((entry) => ({
        ...entry,
        createdAt: entry.createdAt.toISOString(),
      })),
    });
  } catch {
    return NextResponse.json({ error: "Unsubscribed addresses are temporarily unavailable." }, { status: 503 });
  }
}
