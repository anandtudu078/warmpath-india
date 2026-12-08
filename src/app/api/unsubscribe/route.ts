import { NextResponse } from "next/server";
import { suppressEmail } from "@/lib/suppression";
import { readUnsubscribeToken } from "@/lib/unsubscribe-token";

export async function POST(request: Request) {
  let payload: unknown;
  try {
    payload = await request.json();
  } catch {
    return NextResponse.json({ error: "This unsubscribe link is invalid." }, { status: 400 });
  }

  const token = payload && typeof payload === "object" && !Array.isArray(payload)
    ? (payload as Record<string, unknown>).token
    : null;
  if (typeof token !== "string" || !token || token.length > 2_000) {
    return NextResponse.json({ error: "This unsubscribe link is invalid." }, { status: 400 });
  }

  let decoded;
  try {
    decoded = readUnsubscribeToken(token);
  } catch {
    decoded = null;
  }
  if (!decoded) {
    return NextResponse.json({ error: "This unsubscribe link is invalid or has been altered." }, { status: 400 });
  }

  try {
    await suppressEmail({ userId: decoded.userId, email: decoded.email });
    return NextResponse.json({ unsubscribed: true, email: decoded.email });
  } catch {
    return NextResponse.json({ error: "Your opt-out could not be saved right now. Please try again later." }, { status: 503 });
  }
}
