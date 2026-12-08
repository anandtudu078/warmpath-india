import { NextResponse } from "next/server";
import type { Prisma } from "@/generated/prisma/client";
import { getApiSession } from "@/lib/api-session";
import { getCachedGithubRepositories } from "@/lib/github-repository-cache";
import { mergeGithubProofIntoTraits, parseGithubRepositories, sanitizeGithubUsername } from "@/lib/github-proof";
import { parseProfileTraits } from "@/lib/profile-traits";
import { prisma } from "@/lib/prisma";

function isMissingColumnError(error: unknown) {
  return Boolean(error && typeof error === "object" && "code" in error && error.code === "P2022");
}

class GithubRepositoryRequestError extends Error {
  constructor(readonly status: number) {
    super("GitHub repository request failed.");
  }
}

export async function POST(request: Request) {
  let session;
  try {
    session = await getApiSession();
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

  const record = payload && typeof payload === "object" && !Array.isArray(payload)
    ? payload as Record<string, unknown>
    : {};
  const username = sanitizeGithubUsername(record.username);
  if (!username) {
    return NextResponse.json({ error: "Enter a valid GitHub username or github.com profile URL." }, { status: 400 });
  }

  const headers: Record<string, string> = {
    Accept: "application/vnd.github+json",
    "X-GitHub-Api-Version": "2022-11-28",
  };
  if (process.env.GITHUB_TOKEN) headers.Authorization = `Bearer ${process.env.GITHUB_TOKEN}`;

  let proofArtifacts;
  try {
    proofArtifacts = await getCachedGithubRepositories(username, async () => {
      const response = await fetch(`https://api.github.com/users/${encodeURIComponent(username)}/repos?sort=updated&per_page=12`, {
        headers,
        signal: AbortSignal.timeout(5_000),
        cache: "no-store",
      });
      if (!response.ok) throw new GithubRepositoryRequestError(response.status);

      let repositories: unknown;
      try {
        repositories = await response.json();
      } catch {
        throw new Error("GitHub returned an unreadable repository list.");
      }
      if (!Array.isArray(repositories)) throw new Error("GitHub returned an unexpected repository list.");
      return parseGithubRepositories(repositories);
    });
  } catch (error) {
    console.warn("GitHub profile sync request failed.", error);
    if (error instanceof GithubRepositoryRequestError && error.status === 404) {
      return NextResponse.json({ error: "That GitHub profile was not found. Check the username and try again." }, { status: 404 });
    }
    if (error instanceof GithubRepositoryRequestError && (error.status === 403 || error.status === 429)) {
      return NextResponse.json({ error: "GitHub is rate-limiting repository sync right now. Please try again later." }, { status: 429 });
    }
    return NextResponse.json({ error: "GitHub could not be reached right now. Please try syncing again shortly." }, { status: 503 });
  }
  let existingTraits: unknown = null;
  let profileReadable = true;
  const clientTraitsProvided = Boolean(record.profileTraits && typeof record.profileTraits === "object" && !Array.isArray(record.profileTraits));
  try {
    const profile = await prisma.userProfile.findUnique({
      where: { userId: session.user.id },
      select: { extractedTraits: true },
    });
    existingTraits = profile?.extractedTraits;
  } catch (error) {
    if (isMissingColumnError(error)) {
      console.warn("Profile traits column is missing; GitHub proof will be kept in the browser for this session.");
    } else {
      profileReadable = false;
      console.error("GitHub proof profile read failed.", error);
    }
  }

  const traits = mergeGithubProofIntoTraits(clientTraitsProvided ? parseProfileTraits(record.profileTraits) : existingTraits, username, proofArtifacts);
  let saved = false;
  let coreSaved = false;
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
      if (isMissingColumnError(error)) {
        try {
          await prisma.userProfile.upsert({
            where: { userId: session.user.id },
            create: { userId: session.user.id },
            update: {},
          });
          coreSaved = true;
          console.warn("GitHub proof column is missing; the core profile row was retained and proof will use the browser fallback.");
        } catch (fallbackError) {
          console.error("GitHub proof core profile save failed.", fallbackError);
        }
      } else {
        console.error("GitHub proof profile save failed.", error);
      }
    }
  }

  return NextResponse.json({
    githubUsername: username,
    proofArtifacts,
    traits,
    skills: traits.skills,
    highlights: traits.highlights,
    saved,
    coreSaved,
    ...(saved ? {} : { message: coreSaved
      ? "Your profile is available; proof signals are kept locally for this session."
      : "GitHub proof could not be saved to the database; keep it in this browser session." }),
    ...(proofArtifacts.length === 0 ? { notice: "No non-fork repositories were found for this profile." } : {}),
  });
}