import { getServerSession } from "next-auth";
import { NextResponse } from "next/server";
import type { Prisma } from "@/generated/prisma/client";
import { authOptions } from "@/lib/auth";
import { mergeGithubProofIntoTraits, parseGithubRepositories, sanitizeGithubUsername } from "@/lib/github-proof";
import { prisma } from "@/lib/prisma";

export async function POST(request: Request) {
  let session;
  try {
    session = await getServerSession(authOptions);
  } catch (error) {
    console.error("GitHub profile sync session lookup failed.", error);
    return NextResponse.json({ error: "Sign in to sync GitHub repositories." }, { status: 401 });
  }

  if (!session?.user?.id) {
    return NextResponse.json({ error: "Sign in to sync GitHub repositories." }, { status: 401 });
  }

  let payload: unknown;
  try {
    payload = await request.json();
  } catch {
    return NextResponse.json({ error: "Enter a valid GitHub username or profile URL." }, { status: 400 });
  }

  const username = sanitizeGithubUsername(
    payload && typeof payload === "object" && !Array.isArray(payload)
      ? (payload as Record<string, unknown>).username
      : null,
  );
  if (!username) {
    return NextResponse.json({ error: "Enter a valid GitHub username or github.com profile URL." }, { status: 400 });
  }

  const headers: Record<string, string> = {
    Accept: "application/vnd.github+json",
    "X-GitHub-Api-Version": "2022-11-28",
  };
  if (process.env.GITHUB_TOKEN) headers.Authorization = `Bearer ${process.env.GITHUB_TOKEN}`;

  let response: Response;
  try {
    response = await fetch(`https://api.github.com/users/${encodeURIComponent(username)}/repos?sort=updated&per_page=12`, {
      headers,
      signal: AbortSignal.timeout(5_000),
      cache: "no-store",
    });
  } catch (error) {
    console.warn("GitHub profile sync request failed.", error);
    return NextResponse.json({ error: "GitHub could not be reached right now. Please try syncing again shortly." }, { status: 503 });
  }

  if (response.status === 404) {
    return NextResponse.json({ error: "That GitHub profile was not found. Check the username and try again." }, { status: 404 });
  }
  if (response.status === 403 || response.status === 429) {
    return NextResponse.json({ error: "GitHub is rate-limiting repository sync right now. Please try again later." }, { status: 429 });
  }
  if (!response.ok) {
    return NextResponse.json({ error: "GitHub repositories are temporarily unavailable. Please try again later." }, { status: 503 });
  }

  let repositories: unknown;
  try {
    repositories = await response.json();
  } catch {
    return NextResponse.json({ error: "GitHub returned an unreadable repository list. Please try again later." }, { status: 503 });
  }

  if (!Array.isArray(repositories)) {
    return NextResponse.json({ error: "GitHub returned an unexpected repository list. Please try again later." }, { status: 503 });
  }

  const proofArtifacts = parseGithubRepositories(repositories);
  let existingTraits: unknown = null;
  let profileReadable = true;
  try {
    const profile = await prisma.userProfile.findUnique({
      where: { userId: session.user.id },
      select: { extractedTraits: true },
    });
    existingTraits = profile?.extractedTraits;
  } catch (error) {
    profileReadable = false;
    console.error("GitHub proof profile read failed.", error);
  }

  const traits = mergeGithubProofIntoTraits(existingTraits, username, proofArtifacts);
  let saved = false;
  if (profileReadable) {
    try {
      await prisma.userProfile.upsert({
        where: { userId: session.user.id },
        create: {
          userId: session.user.id,
          extractedTraits: traits as Prisma.InputJsonValue,
        },
        update: { extractedTraits: traits as Prisma.InputJsonValue },
      });
      saved = true;
    } catch (error) {
      console.error("GitHub proof profile save failed.", error);
    }
  }

  return NextResponse.json({
    githubUsername: username,
    proofArtifacts,
    skills: traits.skills,
    highlights: traits.highlights,
    saved,
    ...(saved ? {} : { message: "Repositories were found, but could not be saved because your profile database is temporarily unavailable." }),
    ...(proofArtifacts.length === 0 ? { notice: "No non-fork repositories were found for this profile." } : {}),
  });
}