import assert from "node:assert/strict";
import test from "node:test";
import { parseEditableProfile } from "../src/lib/profile-editor";
import { parseProfileTraits } from "../src/lib/profile-traits";

test("parses skills, industries, and project highlights alongside existing traits", () => {
  assert.deepEqual(parseProfileTraits({
    schools: ["IIM Ahmedabad"],
    skills: ["Financial modeling", "Python"],
    industries: ["Fintech"],
    highlights: ["Built a payments product"],
  }), {
    schools: ["IIM Ahmedabad"],
    companies: [],
    clubs: [],
    city: null,
    interests: [],
    targetRoles: [],
    skills: ["Financial modeling", "Python"],
    industries: ["Fintech"],
    highlights: ["Built a payments product"],
  });
});

test("parses persisted GitHub proof artifacts and drops unsafe repository links", () => {
  const parsed = parseProfileTraits({
    githubUsername: "octocat",
    proofArtifacts: [
      {
        name: "payments-engine",
        description: "Payments tooling",
        url: "https://github.com/octocat/payments-engine",
        homepage: "https://payments.example.org",
        language: "TypeScript",
        topics: ["fintech"],
        stars: 4,
      },
      {
        name: "unsafe",
        url: "javascript:alert(1)",
      },
    ],
  });

  assert.equal(parsed.githubUsername, "octocat");
  assert.equal(parsed.proofArtifacts?.length, 1);
  assert.equal(parsed.proofArtifacts?.[0].name, "payments-engine");
});

test("accepts and normalizes editable profile details", () => {
  assert.deepEqual(parseEditableProfile({
    bio: "  Fintech operator  ",
    traits: {
      city: "  Mumbai  ",
      schools: [" IIM Ahmedabad ", ""],
      companies: [],
      clubs: ["Women in Finance"],
      interests: [],
      targetRoles: ["Product Manager"],
      skills: ["Strategy"],
      industries: ["Fintech"],
      highlights: ["Built a payments product"],
    },
  }), {
    bio: "Fintech operator",
    traits: {
      city: "Mumbai",
      schools: ["IIM Ahmedabad"],
      companies: [],
      clubs: ["Women in Finance"],
      interests: [],
      targetRoles: ["Product Manager"],
      skills: ["Strategy"],
      industries: ["Fintech"],
      highlights: ["Built a payments product"],
    },
  });
});

test("rejects malformed or oversized editable profile values", () => {
  const traits = {
    city: null,
    schools: [],
    companies: [],
    clubs: [],
    interests: [],
    targetRoles: [],
    skills: [],
    industries: [],
    highlights: [],
  };

  assert.equal(parseEditableProfile({ bio: "Bio", traits: { ...traits, schools: "not a list" } }), null);
  assert.equal(parseEditableProfile({ bio: "Bio", traits: { ...traits, schools: Array(21).fill("School") } }), null);
  assert.equal(parseEditableProfile({ bio: "x".repeat(4001), traits }), null);
});