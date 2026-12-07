import assert from "node:assert/strict";
import test from "node:test";
import type { ProofArtifact } from "../src/lib/profile-traits";
import {
  appendProofLine,
  assessReviewSignals,
  createMobilePreviewSnippet,
  createProofLine,
  findBestProofMatch,
} from "../src/lib/review-proof";

const artifacts: ProofArtifact[] = [
  {
    name: "garden-planner",
    description: "A tool for planning native gardens",
    url: "https://github.com/example/garden-planner",
    homepage: null,
    language: "Python",
    topics: ["gardening"],
    stars: 4,
  },
  {
    name: "payments-observability",
    description: "An open-source payments platform",
    url: "https://github.com/example/payments-observability",
    homepage: null,
    language: "TypeScript",
    topics: ["fintech", "observability"],
    stars: 12,
  },
];

test("chooses the strongest proof artifact from shared role, skill, or industry signals", () => {
  const match = findBestProofMatch(artifacts, {
    role: "CTO",
    company: "RupeeWorks",
    industry: "Fintech",
    skills: ["TypeScript"],
    interests: [],
    tags: ["Payments"],
  });

  assert.equal(match?.artifact.name, "payments-observability");
  assert.ok((match?.score ?? 0) > 0);
  assert.ok(match?.signals.some((signal) => signal.startsWith("industry:")));
});

test("does not suggest a repository when contact details have no matching signals", () => {
  assert.equal(findBestProofMatch(artifacts, {
    role: "Talent Partner",
    company: "Northwind Hiring",
    industry: "Recruiting",
    skills: [],
    interests: [],
    tags: [],
  }), null);
});

test("creates a grounded proof sentence and appends its URL only once", () => {
  const artifact = artifacts[1];
  const line = createProofLine(artifact);
  assert.equal(line, "A relevant example of my work is payments-observability, built with TypeScript: https://github.com/example/payments-observability.");
  assert.equal(appendProofLine("Hello Priya.", line, artifact.url), `Hello Priya.\n\n${line}`);
  assert.equal(appendProofLine(`${line}\n\nThanks.`, line, artifact.url), `${line}\n\nThanks.`);
});

test("produces a mobile inbox snippet of at most 110 characters", () => {
  const snippet = createMobilePreviewSnippet("Hello there. ".repeat(20));
  assert.equal(snippet.length, 110);
  assert.ok(snippet.endsWith("…"));
});

test("checks word count, cliché language, and shared signal or attached proof locally", () => {
  const result = assessReviewSignals({
    subject: "Fintech introduction",
    body: "I hope this email finds you well. I noticed your fintech work.",
    badges: ["Industry · Fintech"],
    matchReason: "Shared industry: Fintech",
    proofUrl: artifacts[1].url,
  });
  assert.deepEqual(result, { wordCount: 14, concise: true, clicheFree: false, relevantContext: true });

  const proofOnly = assessReviewSignals({
    subject: "A quick hello",
    body: `Here is a project: ${artifacts[1].url}`,
    badges: [],
    matchReason: "",
    proofUrl: artifacts[1].url,
  });
  assert.equal(proofOnly.relevantContext, true);
});