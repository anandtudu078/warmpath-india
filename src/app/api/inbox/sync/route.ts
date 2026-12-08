import { getServerSession } from "next-auth";
import { NextResponse } from "next/server";
import { authOptions } from "@/lib/auth";
import { DraftDispatchError } from "@/lib/draft-dispatch-error";
import { syncRepliesForUser } from "@/lib/reply-sync";

export async function POST() {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Sign in to check for replies." }, { status: 401 });
  }

  try {
    const summary = await syncRepliesForUser(session.user.id);
    return NextResponse.json({ synced: true, ...summary });
  } catch (error) {
    if (error instanceof DraftDispatchError) {
      return NextResponse.json(
        { error: "Reply detection needs Gmail access. Reconnect Google to grant message metadata access." },
        { status: error.status },
      );
    }
    console.error("Reply sync failed.", error);
    return NextResponse.json({ error: "Replies could not be checked right now. Try again later." }, { status: 503 });
  }
}
