import assert from "node:assert/strict";
import test from "node:test";
import {
  mergeGithubProofIntoTraits,
  parseGithubRepositories,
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