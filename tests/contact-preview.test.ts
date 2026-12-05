import assert from "node:assert/strict";
import test from "node:test";
import { buildContactPreviewRows, getContactMonogram, maskContactEmail, type ContactPreviewSource } from "../src/lib/contact-preview";

const demoContacts: ContactPreviewSource[] = [
  { name: "Alex Recruiter", email: "alex.recruiter@example.com", role: "Technical Recruiter", company: "Acme", location: "Bengaluru, India", school: "IIM Bangalore", interests: ["fintech"], tags: ["technology"] },
  { name: "Fiona Founder", email: "fiona.founder@example.com", role: "Founder & CEO", company: "StartCo", location: "Mumbai, India", school: "IIT Bombay", interests: ["founder mentoring"], tags: ["founder"] },
  { name: "Tara Tech", email: "tara.tech@example.com", role: "Chief Technology Officer", company: "CloudCo", location: "Singapore", school: "NUS", interests: ["developer tools"], tags: ["technology"] },
  { name: "Drew Director", email: "drew.director@example.com", role: "Investment Director", company: "FundCo", location: "London, UK", school: "Oxford", interests: ["climate finance"], tags: ["finance"] },
  { name: "Morgan Director", email: "morgan.director@example.com", role: "Director, Finance", company: "BankCo", location: "New York, USA", school: "Columbia", interests: ["payments"], tags: ["banking"] },
  { name: "Jamie Director", email: "jamie.director@example.com", role: "Director, Strategy", company: "RetailCo", location: "Dublin, Ireland", school: "Trinity", interests: ["operations"], tags: ["corporate"] },
  { name: "Casey Director", email: "casey.director@example.com", role: "Director, Product", company: "TechCo", location: "Toronto, Canada", school: "Waterloo", interests: ["AI"], tags: ["technology"] },
];

test("masks public preview addresses and creates circular-avatar monograms", () => {
  assert.equal(maskContactEmail("alex.recruiter@company.com"), "a***@company.com");
  assert.equal(maskContactEmail("not-an-email"), "***");
  assert.equal(getContactMonogram("Mina De Souza"), "MD");
});

test("preview rows include recruiter, founder, CTO, and director cards without exposing full emails", () => {
  const rows = buildContactPreviewRows(demoContacts);
  const previews = rows.flat();
  const roles = previews.map((contact) => contact.role);

  assert.ok(roles.some((role) => /recruit/i.test(role)));
  assert.ok(roles.some((role) => /founder/i.test(role)));
  assert.ok(roles.some((role) => /chief technology officer|\bcto\b/i.test(role)));
  assert.ok(roles.some((role) => /director/i.test(role)));
  assert.ok(previews.every((contact) => contact.maskedEmail.endsWith("@example.com")));
  assert.ok(demoContacts.every((contact) => !JSON.stringify(previews).includes(contact.email)));
  assert.ok(previews.every((contact) => contact.signals.length > 0));
});