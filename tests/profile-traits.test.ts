import assert from "node:assert/strict";
import test from "node:test";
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