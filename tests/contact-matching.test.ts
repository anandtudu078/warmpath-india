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
});

test("matches school abbreviations, city aliases, countries, and overlapping keywords", () => {
  const fuzzyProfile: ProfileTraits = {
    schools: ["Harvard Business School"],
    companies: [],
    clubs: [],
    city: "New York, USA",
    interests: ["climate tech"],
    targetRoles: [],
  };
  const fuzzyContact: MatchableContact = {
    ...distantMatch,
    id: "fuzzy",
    school: "HBS",
    location: "NYC, United States",
    interests: ["climate investing"],
  };
  const [ranked] = rankContacts([fuzzyContact], fuzzyProfile);

  assert.ok(ranked.score > 0);
  assert.ok(ranked.badges.includes("School · HBS"));
  assert.ok(ranked.badges.some((badge) => badge.startsWith("City ·")));
  assert.ok(ranked.badges.some((badge) => badge.startsWith("Interest ·")));
});

test("handles empty traits and contacts without producing matches", () => {
  const emptyTraits: ProfileTraits = {
    schools: [],
    companies: [],
    clubs: [],
    city: null,
    interests: [],
    targetRoles: [],
  };

  assert.deepEqual(rankContacts([], emptyTraits), []);
  assert.equal(rankContacts([closeMatch], emptyTraits)[0].score, 0);
});