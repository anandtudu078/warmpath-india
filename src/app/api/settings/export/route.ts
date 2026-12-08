import { getServerSession } from "next-auth";
import { NextResponse } from "next/server";
import { Prisma } from "@/generated/prisma/client";
import { authOptions } from "@/lib/auth";
import { parseProfileTraits } from "@/lib/profile-traits";
import { parseUserPreferences } from "@/lib/user-settings";
import { prisma } from "@/lib/prisma";

export async function GET() {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) return NextResponse.json({ error: "Sign in to export your data." }, { status: 401 });

  try {
    const [user, profile, contacts, drafts, meetingNotes, suppressions] = await Promise.all([
      prisma.user.findUnique({ where: { id: session.user.id }, select: { email: true, name: true, outreachEmail: true, settings: true } }),
      prisma.userProfile.findUnique({ where: { userId: session.user.id }, select: { bio: true, resumeFileName: true, resumeText: true, extractedTraits: true, createdAt: true, updatedAt: true } }),
      prisma.contact.findMany({
        where: { ownerUserId: session.user.id },
        select: { name: true, email: true, role: true, company: true, location: true, school: true, interests: true, tags: true, skills: true, bio: true, industry: true, source: true, mxValid: true, createdAt: true },
        orderBy: { createdAt: "asc" },
      }),
      prisma.emailDraft.findMany({
        where: { userId: session.user.id },
        select: { recipientEmail: true, subject: true, body: true, matchReason: true, status: true, sequenceStep: true, scheduledAt: true, sentAt: true, createdAt: true, contact: { select: { name: true, email: true, company: true } } },
        orderBy: { createdAt: "asc" },
      }),
      prisma.meetingNote.findMany({
        where: { userId: session.user.id },
        select: { title: true, notes: true, meetingAt: true, createdAt: true, contact: { select: { name: true, email: true, company: true } } },
        orderBy: { meetingAt: "asc" },
      }),
      prisma.suppression.findMany({
        where: { userId: session.user.id },
        select: { email: true, reason: true, createdAt: true },
        orderBy: { createdAt: "asc" },
      }),
    ]);
    if (!user) return NextResponse.json({ error: "This account is no longer available." }, { status: 404 });

    const generatedAt = new Date();
    const preferences = parseUserPreferences(user.settings);
    await prisma.user.update({
      where: { id: session.user.id },
      data: { settings: { ...preferences, lastExportAt: generatedAt.toISOString() } as unknown as Prisma.InputJsonValue },
    });
    const exportData = {
      product: "WarmPath India",
      generatedAt: generatedAt.toISOString(),
      account: { loginEmail: user.email, name: user.name, outreachEmail: user.outreachEmail ?? user.email },
      settings: { ...preferences, lastExportAt: generatedAt.toISOString() },
      profile: profile ? { ...profile, traits: parseProfileTraits(profile.extractedTraits), extractedTraits: undefined } : null,
      contacts,
      drafts,
      meetingNotes,
      suppressions,
      note: "Encrypted OAuth tokens, SMTP credentials, and other secrets are excluded from this export.",
    };
    return NextResponse.json(exportData, {
      headers: { "Content-Disposition": 'attachment; filename="warmpath-data-export.json"', "Cache-Control": "no-store" },
    });
  } catch {
    return NextResponse.json({ error: "Your data export could not be prepared right now." }, { status: 503 });
  }
}