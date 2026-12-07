export type ProfileTraits = {
  schools: string[];
  companies: string[];
  clubs: string[];
  city: string | null;
  interests: string[];
  targetRoles: string[];
  skills: string[];
  industries: string[];
  highlights: string[];
  githubUsername?: string;
  proofArtifacts?: ProofArtifact[];
};

export type ProofArtifact = {
  name: string;
  description: string;
  url: string;
  homepage: string | null;
  language: string | null;
  topics: string[];
  stars: number;
};

function cleanList(value: unknown) {
  if (!Array.isArray(value)) {
    return [];
  }

  return [...new Set(value.filter((item): item is string => typeof item === "string")
    .map((item) => item.trim().slice(0, 120))
    .filter(Boolean))].slice(0, 20);
}

function safeWebUrl(value: unknown, githubOnly = false) {
  if (typeof value !== "string") return null;

  try {
    const url = new URL(value);
    if (url.protocol !== "https:" && url.protocol !== "http:") return null;
    if (githubOnly && (url.protocol !== "https:" || url.hostname.toLowerCase() !== "github.com")) return null;
    return url.toString();
  } catch {
    return null;
  }
}

export function parseProofArtifacts(value: unknown): ProofArtifact[] {
  if (!Array.isArray(value)) return [];

  return value.flatMap((entry): ProofArtifact[] => {
    if (!entry || typeof entry !== "object" || Array.isArray(entry)) return [];
    const record = entry as Record<string, unknown>;
    const url = safeWebUrl(record.url, true);
    if (!url || typeof record.name !== "string" || !record.name.trim()) return [];

    return [{
      name: record.name.trim().slice(0, 120),
      description: typeof record.description === "string" ? record.description.trim().slice(0, 500) : "",
      url,
      homepage: safeWebUrl(record.homepage),
      language: typeof record.language === "string" && record.language.trim() ? record.language.trim().slice(0, 80) : null,
      topics: cleanList(record.topics),
      stars: typeof record.stars === "number" && Number.isFinite(record.stars) ? Math.max(0, Math.floor(record.stars)) : 0,
    }];
  }).slice(0, 6);
}

export function parseProfileTraits(value: unknown): ProfileTraits {
  const record = value && typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : {};
  const city = typeof record.city === "string" && record.city.trim()
    ? record.city.trim().slice(0, 120)
    : null;

  const githubUsername = typeof record.githubUsername === "string" && /^[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,37}[a-zA-Z0-9])?$/.test(record.githubUsername.trim())
    ? record.githubUsername.trim()
    : undefined;
  const proofArtifacts = parseProofArtifacts(record.proofArtifacts);

  return {
    schools: cleanList(record.schools),
    companies: cleanList(record.companies),
    clubs: cleanList(record.clubs),
    city,
    interests: cleanList(record.interests),
    targetRoles: cleanList(record.targetRoles),
    skills: cleanList(record.skills),
    industries: cleanList(record.industries),
    highlights: cleanList(record.highlights),
    ...(githubUsername ? { githubUsername } : {}),
    ...(proofArtifacts.length > 0 ? { proofArtifacts } : {}),
  };
}