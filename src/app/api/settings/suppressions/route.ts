import { NextResponse } from "next/server";
import { getApiSession } from "@/lib/api-session";
import { listSuppressedEmails } from "@/lib/suppression";

export async function GET() {
  const session = await getApiSession();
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
