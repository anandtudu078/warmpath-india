import type { ProofArtifact } from "@/lib/profile-traits";

const DEFAULT_TTL_MS = 90_000;
const MAX_CACHE_ENTRIES = 128;
const repositoryCache = new Map<string, { expiresAt: number; repositories: ProofArtifact[] }>();
const inFlightRequests = new Map<string, Promise<ProofArtifact[]>>();

export async function getCachedGithubRepositories(
  username: string,
  load: () => Promise<ProofArtifact[]>,
  now = Date.now(),
  ttlMs = DEFAULT_TTL_MS,
): Promise<ProofArtifact[]> {
  const key = username.trim().toLowerCase();
  const cached = repositoryCache.get(key);
  if (cached && cached.expiresAt > now) return cached.repositories;
  if (cached) repositoryCache.delete(key);

  const inFlight = inFlightRequests.get(key);
  if (inFlight) return inFlight;

  const request = load();
  inFlightRequests.set(key, request);
  try {
    const repositories = await request;
    if (repositoryCache.size >= MAX_CACHE_ENTRIES) {
      const oldestKey = repositoryCache.keys().next().value;
      if (oldestKey) repositoryCache.delete(oldestKey);
    }
    repositoryCache.set(key, { expiresAt: now + ttlMs, repositories });
    return repositories;
  } finally {
    if (inFlightRequests.get(key) === request) inFlightRequests.delete(key);
  }
}