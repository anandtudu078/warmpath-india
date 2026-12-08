import assert from "node:assert/strict";
import test from "node:test";
import { getCachedGithubRepositories } from "../src/lib/github-repository-cache";
import {
  mergeGithubProofIntoTraits,
  parseGithubRepositories,
  preserveGithubProofSignals,
  sanitizeGithubUsername,
} from "../src/lib/github-proof";

test("sanitizes GitHub usernames from handles and profile URLs", () => {
  assert.equal(sanitizeGithubUsername("@octocat"), "octocat");
  assert.equal(sanitizeGithubUsername("https://github.com/octocat/"), "octocat");
  assert.equal(sanitizeGithubUsername("github.com/octocat"), "octocat");
  assert.equal(sanitizeGithubUsername("https://notgithub.com/octocat"), null);
  assert.equal(sanitizeGithubUsername("-invalid"), null);
});

test("filters forks and keeps up to six repositories ordered by stars and recency", () => {
  const repositories = Array.from({ length: 8 }, (_, index) => ({
    name: `project-${index}`,
    description: `Project ${index}`,
    html_url: `https://github.com/octocat/project-${index}`,
    homepage: null,
    language: "TypeScript",
    topics: ["developer-tools"],
    stargazers_count: index === 0 ? 50 : 10 - index,
    fork: index === 1,
    updated_at: index === 0 ? "2025-01-01T00:00:00Z" : "2026-12-01T00:00:00Z",
  }));

  const artifacts = parseGithubRepositories(repositories);

  assert.equal(artifacts.length, 6);
  assert.ok(artifacts.every((artifact) => artifact.name !== "project-1"));
  assert.equal(artifacts[0].name, "project-0");
  assert.equal(artifacts[0].stars, 50);
  assert.equal(artifacts[0].url, "https://github.com/octocat/project-0");
});

test("merges repository languages, topics, highlights, and artifacts without losing traits", () => {
  const [artifact] = parseGithubRepositories([{
    name: "payments-engine",
    description: "Open source payments observability platform",
    html_url: "https://github.com/octocat/payments-engine",
    homepage: "https://payments.example.org",
    language: "Rust",
    topics: ["fintech", "observability"],
    stargazers_count: 21,
    fork: false,
    updated_at: "2026-12-01T00:00:00Z",
  }]);

  const merged = mergeGithubProofIntoTraits({
    schools: ["BIT Sindri"],
    skills: ["TypeScript"],
    highlights: ["Built an internal dashboard"],
  }, "octocat", [artifact]);

  assert.deepEqual(merged.schools, ["BIT Sindri"]);
  assert.deepEqual(merged.skills, ["TypeScript", "Rust", "fintech", "observability"]);
  assert.ok(merged.highlights.some((item) => item.includes("payments-engine")));
  assert.equal(merged.githubUsername, "octocat");
  assert.deepEqual(merged.proofArtifacts, [artifact]);
});

test("preserves locally synced GitHub proof when a later resume parse has no database copy", () => {
  const proofArtifacts = parseGithubRepositories([{
    name: "warm-intro-demo",
    html_url: "https://github.com/octocat/warm-intro-demo",
    language: "TypeScript",
    topics: ["fintech"],
    fork: false,
  }]);
  const merged = preserveGithubProofSignals({ schools: ["BIT Sindri"] }, null, {
    githubUsername: "octocat",
    proofArtifacts,
  });

  assert.equal(merged.githubUsername, "octocat");
  assert.deepEqual(merged.proofArtifacts, proofArtifacts);
  assert.deepEqual(merged.schools, ["BIT Sindri"]);
});

test("caches successful GitHub repository lookups briefly and shares concurrent requests", async () => {
  let loads = 0;
  let release: ((value: []) => void) | undefined;
  const load = (): Promise<[]> => {
    loads += 1;
    return loads === 1 ? new Promise<[]>(resolve => { release = resolve; }) : Promise.resolve([]);
  };
  const first = getCachedGithubRepositories("cache-user-one", load, 10_000);
  const second = getCachedGithubRepositories("CACHE-USER-ONE", load, 10_000);
  assert.equal(loads, 1);
  release?.([]);
  await Promise.all([first, second]);
  await getCachedGithubRepositories("cache-user-one", load, 10_001);
  assert.equal(loads, 1);
  await getCachedGithubRepositories("cache-user-one", load, 101_000);
  assert.equal(loads, 2);
});

test("does not cache failed GitHub repository lookups", async () => {
  let loads = 0;
  await assert.rejects(getCachedGithubRepositories("cache-user-two", async () => {
    loads += 1;
    throw new Error("rate limited");
  }, 20_000));
  await getCachedGithubRepositories("cache-user-two", async () => {
    loads += 1;
    return [];
  }, 20_001);
  assert.equal(loads, 2);
});