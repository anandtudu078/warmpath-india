import assert from "node:assert/strict";
import test from "node:test";
import { buildContactPreviewRows, buildGlobalDirectoryPreviews, getContactMonogram, maskContactEmail, type ContactPreviewSource, type GlobalDirectoryContactSource } from "../src/lib/contact-preview";

const demoContacts: ContactPreviewSource[] = [
  { name: "Alex Recruiter", email: "alex.recruiter@example.com", role: "Technical Recruiter", company: "Acme", location: "Bengaluru, India", school: "IIM Bangalore", interests: ["fintech"], tags: ["technology"] },
  { name: "Fiona Founder", email: "fiona.founder@example.com", role: "Founder & CEO", company: "StartCo", location: "Mumbai, India", school: "IIT Bombay", interests: ["founder mentoring"], tags: ["founder"] },
  { name: "Tara Tech", email: "tara.tech@example.com", role: "Chief Technology Officer", company: "CloudCo", location: "Pune, India", school: "IIT Bombay", interests: ["developer tools"], tags: ["technology"] },
  { name: "Drew Director", email: "drew.director@example.com", role: "Investment Director", company: "FundCo", location: "Mumbai, India", school: "IIM Mumbai", interests: ["climate finance"], tags: ["investor"] },
  { name: "Morgan Director", email: "morgan.director@example.com", role: "Director, Finance", company: "BankCo", location: "New York, USA", school: "Columbia", interests: ["payments"], tags: ["banking"] },
  { name: "Jamie Director", email: "jamie.director@example.com", role: "Director, Strategy", company: "RetailCo", location: "Hyderabad, India", school: "IIM Ahmedabad", interests: ["operations"], tags: ["corporate"] },
  { name: "Casey Director", email: "casey.director@example.com", role: "Director, Product", company: "TechCo", location: "Pune, India", school: "IIT Delhi", interests: ["AI"], tags: ["technology"] },
];

test("masks public preview addresses and creates circular-avatar monograms", () => {
  assert.equal(maskContactEmail("alex.recruiter@company.com"), "a***@company.com");
  assert.equal(maskContactEmail("not-an-email"), "***");
  assert.equal(getContactMonogram("Mina De Souza"), "MD");
});

test("global directory previews expose only masked emails and omit example.com records", () => {
  const contacts: GlobalDirectoryContactSource[] = [
    { id: "contact-1", name: "Asha Rao", role: "Founder", company: "Sample Labs", location: "Bengaluru, India", industry: "Fintech", skills: ["Payments"], email: "asha.rao@samplelabs.in", mxValid: true },
    { id: "contact-2", name: "Demo Contact", role: "Builder", company: "Example", location: "Global", industry: null, skills: [], email: "demo@example.com", mxValid: false },
  ];

  const previews = buildGlobalDirectoryPreviews(contacts);
  assert.equal(previews.length, 1);
  assert.equal(previews[0]?.maskedEmail, "a***@samplelabs.in");
  assert.equal(previews[0]?.initials, "AR");
  assert.equal(previews[0]?.mxValid, true);
  assert.equal("email" in (previews[0] ?? {}), false);
  assert.ok(!JSON.stringify(previews).includes("asha.rao@samplelabs.in"));
});

test("preview rows include unique India-based operators and exclude investors or global placeholders", () => {
  const rows = buildContactPreviewRows([...demoContacts, demoContacts[0]!]);
  const previews = rows.flat();
  const roles = previews.map((contact) => contact.role);

  assert.ok(roles.some((role) => /recruit/i.test(role)));
  assert.ok(roles.some((role) => /founder/i.test(role)));
  assert.ok(roles.some((role) => /chief technology officer|\bcto\b/i.test(role)));
  assert.ok(roles.some((role) => /director/i.test(role)));
  assert.ok(previews.every((contact) => /\bindia\b/i.test(contact.location)));
  assert.ok(!previews.some((contact) => /investment|investor|venture/i.test(contact.role)));
  assert.equal(new Set(previews.map((contact) => contact.maskedEmail)).size, previews.length);
  assert.ok(previews.every((contact) => contact.maskedEmail.endsWith("@example.com")));
  assert.ok(demoContacts.every((contact) => !JSON.stringify(previews).includes(contact.email)));
  assert.ok(previews.every((contact) => contact.signals.length > 0));
});