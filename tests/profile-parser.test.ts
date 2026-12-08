import assert from "node:assert/strict";
import test from "node:test";
import { parseResumeLocally, sanitizeResumeText } from "../src/lib/local-resume-parser";
import { getResumeUploadError, MAX_RESUME_BYTES } from "../src/lib/resume-upload";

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

test("cleans PDF glyph artifacts before matching and extracts concise deduplicated school names", () => {
  const cleaned = sanitizeResumeText("\uE123Anand\uFFFD ½ □ • • Tudu   \n\n\nFintech");
  assert.equal(cleaned, "Anand\nTudu\nFintech");
  assert.doesNotMatch(cleaned, /[\uE000-\uF8FF\uFFFD½□]/);

  const parsed = parseResumeLocally(`Anand Tudu
Built a fintech payments project at Birsa Institute of Technology, Sindri, using TypeScript and Next.js.
Education: Birsa Institute of Technology, Sindri (BIT Sindri)
`);

  assert.deepEqual(parsed.traits.schools, ["Birsa Institute of Technology, Sindri"]);
});

test("validates client resume selections as non-empty PDFs no larger than 10 MB", () => {
  assert.equal(getResumeUploadError("resume.pdf", MAX_RESUME_BYTES), null);
  assert.equal(getResumeUploadError("RESUME.PDF", 100), null);
  assert.equal(getResumeUploadError("resume.docx", 100), "Upload a PDF file.");
  assert.equal(getResumeUploadError("resume.pdf", MAX_RESUME_BYTES + 1), "Your PDF must be 10 MB or smaller.");
  assert.equal(getResumeUploadError("resume.pdf", 0), "Choose a PDF resume to continue.");
});