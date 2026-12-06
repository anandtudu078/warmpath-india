import { NextResponse } from "next/server";
import { parseDirectoryProfileRequest } from "@/lib/directory-profile-request";
import { prisma } from "@/lib/prisma";

const MAX_REQUEST_BYTES = 8_000;

export async function POST(request: Request) {
  const contentLength = Number(request.headers.get("content-length"));
  if (Number.isFinite(contentLength) && contentLength > MAX_REQUEST_BYTES) {
    return NextResponse.json({ error: "The request is too large." }, { status: 413 });
  }

  let payload: unknown;
  try {
    const body = await request.text();
    if (body.length > MAX_REQUEST_BYTES) {
      return NextResponse.json({ error: "The request is too large." }, { status: 413 });
    }
    payload = JSON.parse(body);
  } catch {
    return NextResponse.json({ error: "Send a valid profile request." }, { status: 400 });
  }

  const parsed = parseDirectoryProfileRequest(payload);
  if (parsed === "spam") {
    return NextResponse.json({ received: true }, { status: 202 });
  }
  if (!parsed) {
    return NextResponse.json({ error: "Check the request type, name, email, and profile details." }, { status: 400 });
  }

  try {
    await prisma.directoryProfileRequest.create({
      data: parsed,
      select: { id: true },
    });
    return NextResponse.json({ received: true }, { status: 201 });
  } catch {
    return NextResponse.json({ error: "Your request could not be recorded right now. Please try again later." }, { status: 503 });
  }
}