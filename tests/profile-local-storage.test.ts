import assert from "node:assert/strict";
import test from "node:test";
import { createSampleBuilderProfile, parseLocalProfileSnapshot, profileStorageKey } from "../src/lib/profile-local-storage";

test("scopes the profile fallback to the signed-in user", () => {
  assert.notEqual(profileStorageKey("user-one"), profileStorageKey("user-two"));
});

test("parses a bounded local profile snapshot with GitHub proof fields", () => {
  const parsed = parseLocalProfileSnapshot({
    bio: "Builder in Bengaluru",
    resumeFileName: "anand_resume.pdf",
    savedToDatabase: false,
    traits: {
      schools: ["Birsa Institute of Technology, Sindri"],
      githubUsername: "anand-tudu",
      proofArtifacts: [{
        name: "payments-demo",
        description: "Payment workflows",
        url: "https://github.com/anand-tudu/payments-demo",
        homepage: null,
        language: "TypeScript",
        topics: ["fintech"],
        stars: 2,
      }],
    },
  });

  assert.equal(parsed?.savedToDatabase, false);
  assert.equal(parsed?.traits.schools[0], "Birsa Institute of Technology, Sindri");
  assert.equal(parsed?.traits.proofArtifacts?.[0]?.name, "payments-demo");
  assert.equal(parseLocalProfileSnapshot({ bio: 123, traits: {} }), null);
});

test("provides a clearly local sample builder profile with matchable traits", () => {
  const sample = createSampleBuilderProfile();
  assert.equal(sample.savedToDatabase, false);
  assert.equal(sample.resumeFileName, null);
  assert.match(sample.bio, /demo signals/i);
  assert.equal(sample.traits.city, "Bengaluru");
  assert.ok(sample.traits.skills.includes("Next.js"));
});