import assert from "node:assert/strict";
import test from "node:test";
import { parseResumeLocally } from "../src/lib/local-resume-parser";

test("extracts resume identity and professional traits without an AI service", () => {
  const parsed = parseResumeLocally(`Anand Tudu
anand.tudu@example.org
Bengaluru, India

Software Engineer with experience building fintech products.
Experience
Software Engineer at Razorpay | 2022 - Present
Built a payments dashboard with TypeScript and Next.js.
Education
Birsa Institute of Technology, Sindri (BIT Sindri)
Skills: TypeScript, Next.js, React, Python, PostgreSQL
Interests: fintech, developer tools
`);

  assert.equal(parsed.identity.name, "Anand Tudu");
  assert.equal(parsed.identity.email, "anand.tudu@example.org");
  assert.equal(parsed.traits.city, "Bengaluru");
  assert.ok(parsed.traits.schools.some((school) => /Birsa Institute of Technology/i.test(school)));
  assert.ok(parsed.traits.companies.includes("Razorpay"));
  assert.ok(parsed.traits.targetRoles.includes("Software Engineer"));
  assert.ok(parsed.traits.skills.includes("TypeScript"));
  assert.ok(parsed.traits.skills.includes("Next.js"));
  assert.ok(parsed.traits.industries.includes("Fintech"));
  assert.ok(parsed.traits.highlights.some((highlight) => /payments dashboard/i.test(highlight)));
});

test("uses an optional bio as a deterministic source when PDF text is unavailable", () => {
  const parsed = parseResumeLocally("", "I am a founder in Mumbai working on AI and SaaS products with Python and AWS.");

  assert.equal(parsed.traits.city, "Mumbai");
  assert.ok(parsed.traits.targetRoles.includes("Founder"));
  assert.ok(parsed.traits.skills.includes("Python"));
  assert.ok(parsed.traits.industries.includes("AI"));
  assert.ok(parsed.traits.industries.includes("SaaS"));
});