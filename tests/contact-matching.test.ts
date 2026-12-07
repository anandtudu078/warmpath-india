import assert from "node:assert/strict";
import test from "node:test";
import { rankContacts, type MatchableContact } from "../src/lib/contact-matching";
import type { ProfileTraits } from "../src/lib/profile-traits";

const profile: ProfileTraits = {
  schools: ["Harvard Business School"],
  companies: ["Acme"],
  clubs: ["women in finance"],
  city: "New York",
  interests: ["fintech", "impact investing", "payments"],
  targetRoles: ["Chief Financial Officer"],
  skills: ["financial modeling", "Python"],
  industries: ["fintech", "asset management"],
  highlights: ["Built an analytics platform"],
};

const closeMatch: MatchableContact = {
  id: "close",
  name: "Alex Rao",
  email: "alex@example.com",
  role: "Chief Financial Officer",
  company: "Acme",
  location: "New York, USA",
  school: "Harvard Business School",
  interests: ["fintech", "impact investing", "payments"],
  tags: ["women in finance"],
  skills: ["Python", "financial modeling"],
  industry: "Fintech",
};

const distantMatch: MatchableContact = {
  ...closeMatch,
  id: "distant",
  name: "Zoe Chen",
  company: "Other Co",
  location: "Singapore",
  school: "National University of Singapore",
  interests: ["enterprise software"],
  tags: ["operator"],
  role: "Product Manager",
  skills: [],
  industry: null,
};

test("ranks the contacts with the strongest shared background first", () => {
  const ranked = rankContacts([distantMatch, closeMatch], profile);

  assert.equal(ranked[0].id, "close");
  assert.equal(ranked[0].score, 100);
  assert.equal(ranked[1].score, 0);
});

test("returns badges for shared school, city, and interest signals", () => {
  const [ranked] = rankContacts([closeMatch], profile);

  assert.ok(ranked.badges.includes("School · Harvard Business School"));
  assert.ok(ranked.badges.includes("City · New York"));
  assert.ok(ranked.badges.includes("Interest · fintech"));
  assert.ok(ranked.badges.includes("Skill · Python"));
  assert.ok(ranked.badges.includes("Industry · Fintech"));
});

test("skills and industries raise the score when other background signals do not overlap", () => {
  const [ranked] = rankContacts([{
    ...distantMatch,
    skills: ["financial modeling"],
    industry: "asset management",
  }], profile);

  assert.equal(ranked.score, 18);
  assert.deepEqual(ranked.sharedSkills, ["financial modeling"]);
  assert.deepEqual(ranked.sharedIndustries, ["asset management"]);
});

test("matches school abbreviations, city aliases, countries, and overlapping keywords", () => {
  const fuzzyProfile: ProfileTraits = {
    schools: ["Harvard Business School"],
    companies: [],
    clubs: [],
    city: "New York, USA",
    interests: ["climate tech"],
    targetRoles: [],
    skills: ["machine learning"],
    industries: ["climate technology"],
    highlights: [],
  };
  const fuzzyContact: MatchableContact = {
    ...distantMatch,
    id: "fuzzy",
    school: "HBS",
    location: "NYC, United States",
    interests: ["climate investing"],
    skills: ["machine learning operations"],
    industry: "climate investing",
  };
  const [ranked] = rankContacts([fuzzyContact], fuzzyProfile);

  assert.ok(ranked.score > 0);
  assert.ok(ranked.badges.includes("School · HBS"));
  assert.ok(ranked.badges.some((badge) => badge.startsWith("City ·")));
  assert.ok(ranked.badges.some((badge) => badge.startsWith("Interest ·")));
  assert.ok(ranked.badges.some((badge) => badge.startsWith("Skill ·")));
  assert.ok(ranked.badges.some((badge) => badge.startsWith("Industry ·")));
});

test("handles empty traits and contacts without producing matches", () => {
  const emptyTraits: ProfileTraits = {
    schools: [],
    companies: [],
    clubs: [],
    city: null,
    interests: [],
    targetRoles: [],
    skills: [],
    industries: [],
    highlights: [],
  };

  assert.deepEqual(rankContacts([], emptyTraits), []);
  assert.equal(rankContacts([closeMatch], emptyTraits)[0].score, 0);
});

test("boosts contacts with matching repository proof across domain, role, tags, and notes", () => {
  const proofTraits: ProfileTraits = {
    schools: [],
    companies: [],
    clubs: [],
    city: null,
    interests: [],
    targetRoles: [],
    skills: [],
    industries: [],
    highlights: [],
    proofArtifacts: [{
      name: "payments-risk-engine",
      description: "Fraud analytics for merchant payments",
      url: "https://github.com/octocat/payments-risk-engine",
      homepage: null,
      language: "Python",
      topics: ["fintech", "fraud-detection"],
      stars: 12,
    }],
  };
  const contact: MatchableContact = {
    ...distantMatch,
    company: "MerchantPay",
    role: "Fintech Founder",
    tags: ["fraud prevention"],
    bio: "Building analytics for small business payment risk",
    notes: ["Interested in merchant payments infrastructure"],
  };

  const [ranked] = rankContacts([contact], proofTraits);

  assert.equal(ranked.score, 20);
  assert.equal(ranked.proofMatches.length, 1);
  assert.equal(ranked.proofMatches[0].artifact.name, "payments-risk-engine");
  assert.ok(ranked.proofMatches[0].signals.includes("payments"));
  assert.ok(ranked.badges.some((badge) => badge.startsWith("Proof · payments-risk-engine")));
});

test("does not create proof matches from generic description words or substring collisions", () => {
  const proofTraits: ProfileTraits = {
    schools: [], companies: [], clubs: [], city: null, interests: [], targetRoles: [], skills: [], industries: [], highlights: [],
    proofArtifacts: [{
      name: "rust-tools",
      description: "Open source tools for developers",
      url: "https://github.com/octocat/rust-tools",
      homepage: null,
      language: "Rust",
      topics: [],
      stars: 2,
    }],
  };

  const [ranked] = rankContacts([{
    ...distantMatch,
    company: "TrustCo",
    role: "Investment Manager",
    tags: ["tools for founders"],
  }], proofTraits);

  assert.equal(ranked.score, 0);
  assert.equal(ranked.proofMatches.length, 0);
});