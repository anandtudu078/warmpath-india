import { NextResponse } from "next/server";
import type { Prisma } from "@/generated/prisma/client";
import { getApiSession } from "@/lib/api-session";
import { parseEditableProfile } from "@/lib/profile-editor";
import { parseProfileTraits } from "@/lib/profile-traits";
import { prisma } from "@/lib/prisma";

export async function GET() {
  let session;
  try {
    session = await getApiSession();
  } catch (error) {
    console.error("Profile read session lookup failed.", error);
    return NextResponse.json({ error: "Sign in to view your profile." }, { status: 401 });
  }

  if (!session?.user?.id) {
    return NextResponse.json({ error: "Sign in to view your profile." }, { status: 401 });
  }

  let profile;
  try {
    profile = await prisma.userProfile.findUnique({
      where: { userId: session.user.id },
      select: { bio: true, resumeFileName: true, resumeText: true, extractedTraits: true },
    });
  } catch {
    return NextResponse.json({ error: "Your profile is temporarily unavailable. Please try again shortly." }, { status: 503 });
  }

  return NextResponse.json({
    profile: profile
      ? {
          bio: profile.bio ?? "",
          resumeFileName: profile.resumeFileName,
          resumeText: profile.resumeText,
          traits: parseProfileTraits(profile.extractedTraits),
        }
      : null,
  });
}

export async function PATCH(request: Request) {
  let session;
  try {
    session = await getApiSession();
  } catch (error) {
    console.error("Profile update session lookup failed.", error);
    return NextResponse.json({ error: "Sign in to update your profile." }, { status: 401 });
  }

  if (!session?.user?.id) {
    return NextResponse.json({ error: "Sign in to update your profile." }, { status: 401 });
  }

  let payload: unknown;
  try {
    payload = await request.json();
  } catch {
    return NextResponse.json({ error: "Send a valid profile update." }, { status: 400 });
  }

  const parsed = parseEditableProfile(payload);
  if (!parsed) {
    return NextResponse.json({ error: "Check your bio and profile trait values." }, { status: 400 });
  }

  try {
    const existingProfile = await prisma.userProfile.findUnique({
      where: { userId: session.user.id },
      select: { extractedTraits: true },
    });
    const existingTraits = parseProfileTraits(existingProfile?.extractedTraits);
    const traits = {
      ...parseProfileTraits({
        ...parsed.traits,
        githubUsername: null,
        proofArtifacts: null,
      }),
      ...(existingTraits.githubUsername ? { githubUsername: existingTraits.githubUsername } : {}),
      ...(existingTraits.proofArtifacts ? { proofArtifacts: existingTraits.proofArtifacts } : {}),
    };
    await prisma.userProfile.upsert({
      where: { userId: session.user.id },
      create: {
        userId: session.user.id,
        bio: parsed.bio || null,
        extractedTraits: traits as Prisma.InputJsonValue,
      },
      update: {
        bio: parsed.bio || null,
        extractedTraits: traits as Prisma.InputJsonValue,
      },
    });

    return NextResponse.json({ saved: true, bio: parsed.bio, traits });
  } catch (error) {
    console.error("Profile update failed.", error);
    return NextResponse.json({ error: "Your profile could not be saved because the database is temporarily unavailable." }, { status: 503 });
  }
}