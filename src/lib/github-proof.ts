import { parseProfileTraits, type ProofArtifact, type ProfileTraits } from "@/lib/profile-traits";

type GithubRepository = {
  name?: unknown;
  description?: unknown;
  html_url?: unknown;
  homepage?: unknown;
  language?: unknown;
  topics?: unknown;
  stargazers_count?: unknown;
  fork?: unknown;
  updated_at?: unknown;
};

export function sanitizeGithubUsername(value: unknown): string | null {
  if (typeof value !== "string") return null;

  let input = value.trim().replace(/^@/, "");
  if (!input) return null;

  if (/^(https?:\/\/|www\.|github\.com)/i.test(input)) {
    try {
      const url = new URL(/^https?:\/\//i.test(input) ? input : `https://${input.replace(/^www\./i, "")}`);
      if (url.hostname.toLowerCase() !== "github.com") return null;
      const parts = url.pathname.split("/").filter(Boolean);
      if (parts.length !== 1) return null;
      input = parts[0];
    } catch {
      return null;
    }
  }

  return /^[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,37}[a-zA-Z0-9])?$/.test(input) ? input : null;
}

function safeGithubRepositoryUrl(value: unknown) {
  if (typeof value !== "string") return null;

  try {
    const url = new URL(value);
    return url.protocol === "https:" && url.hostname.toLowerCase() === "github.com" ? url.toString() : null;
  } catch {
    return null;
  }
}

function safeHomepage(value: unknown) {
  if (typeof value !== "string" || !value.trim()) return null;

  try {
    const url = new URL(value);
    return url.protocol === "https:" || url.protocol === "http:" ? url.toString() : null;
  } catch {
    return null;
  }
}

function cleanTopics(value: unknown) {
  if (!Array.isArray(value)) return [];
  return [...new Set(value.filter((topic): topic is string => typeof topic === "string")
    .map((topic) => topic.trim().slice(0, 80))
    .filter(Boolean))].slice(0, 20);
}

export function parseGithubRepositories(value: unknown): ProofArtifact[] {
  if (!Array.isArray(value)) return [];

  const repositories = value.flatMap((entry): Array<{ artifact: ProofArtifact; updatedAt: number }> => {
    if (!entry || typeof entry !== "object" || Array.isArray(entry)) return [];
    const repository = entry as GithubRepository;
    if (repository.fork === true || typeof repository.name !== "string" || !repository.name.trim()) return [];
    const url = safeGithubRepositoryUrl(repository.html_url);
    if (!url) return [];

    return [{
      artifact: {
        name: repository.name.trim().slice(0, 120),
        description: typeof repository.description === "string" ? repository.description.trim().slice(0, 500) : "",
        url,
        homepage: safeHomepage(repository.homepage),
        language: typeof repository.language === "string" && repository.language.trim() ? repository.language.trim().slice(0, 80) : null,
        topics: cleanTopics(repository.topics),
        stars: typeof repository.stargazers_count === "number" && Number.isFinite(repository.stargazers_count)
          ? Math.max(0, Math.floor(repository.stargazers_count))
          : 0,
      },
      updatedAt: typeof repository.updated_at === "string" ? Date.parse(repository.updated_at) || 0 : 0,
    }];
  });

  const latestUpdate = Math.max(0, ...repositories.map(({ updatedAt }) => updatedAt));
  return repositories
    .sort((left, right) => {
      const recencyScore = (updatedAt: number) => updatedAt && latestUpdate
        ? Math.max(0, 100 - (latestUpdate - updatedAt) / (1000 * 60 * 60 * 24 * 3.65))
        : 0;
      const leftRank = left.artifact.stars * 100 + recencyScore(left.updatedAt);
      const rightRank = right.artifact.stars * 100 + recencyScore(right.updatedAt);
      return rightRank - leftRank || left.artifact.name.localeCompare(right.artifact.name);
    })
    .slice(0, 6)
    .map(({ artifact }) => artifact);
}

function mergeUnique(first: string[], second: string[]) {
  return [...new Map([...first, ...second].map((item) => [item.trim().toLocaleLowerCase(), item.trim()])).values()];
}

function mergeWithRoom(existing: string[], additions: string[]) {
  const existingUnique = mergeUnique(existing, []);
  const additionUnique = mergeUnique([], additions).filter((item) =>
    !existingUnique.some((current) => current.toLocaleLowerCase() === item.toLocaleLowerCase()),
  );
  const keptExisting = existingUnique.slice(0, Math.max(0, 20 - additionUnique.length));
  return [...keptExisting, ...additionUnique].slice(0, 20);
}

export function mergeGithubProofIntoTraits(
  existing: unknown,
  username: string,
  proofArtifacts: ProofArtifact[],
): ProfileTraits {
  const current = parseProfileTraits(existing);
  const languages = proofArtifacts.flatMap((artifact) => artifact.language ? [artifact.language] : []);
  const topics = proofArtifacts.flatMap((artifact) => artifact.topics);
  const highlights = proofArtifacts.map((artifact) =>
    `${artifact.name}${artifact.description ? ` — ${artifact.description}` : ""}`.slice(0, 120),
  );

  return {
    ...current,
    skills: mergeWithRoom(current.skills, [...languages, ...topics]),
    highlights: mergeWithRoom(current.highlights, highlights),
    githubUsername: sanitizeGithubUsername(username) ?? undefined,
    proofArtifacts: proofArtifacts.slice(0, 6),
  };
}

export function preserveGithubProofSignals(target: unknown, ...sources: unknown[]): ProfileTraits {
  const preserved = parseProfileTraits(target);
  let githubUsername = preserved.githubUsername;
  let proofArtifacts = preserved.proofArtifacts;

  for (const source of sources) {
    const candidate = parseProfileTraits(source);
    githubUsername ??= candidate.githubUsername;
    if (!proofArtifacts?.length && candidate.proofArtifacts?.length) {
      proofArtifacts = candidate.proofArtifacts;
    }
  }

  return {
    ...preserved,
    ...(githubUsername ? { githubUsername } : {}),
    ...(proofArtifacts?.length ? { proofArtifacts } : {}),
  };
}