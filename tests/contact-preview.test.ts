import assert from "node:assert/strict";
import test from "node:test";
import { buildContactPreviewRows, buildGlobalDirectoryPreviews, formatContactDisplayText, getContactMonogram, maskContactEmail, type ContactPreviewSource, type GlobalDirectoryContactSource } from "../src/lib/contact-preview";
import { getCuratedPreviewContacts } from "../src/lib/curated-preview-contacts";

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
  assert.equal(maskContactEmail("2someone@gmail.com"), "Email locked");
  assert.equal(maskContactEmail("not-an-email"), "Email locked");
  assert.equal(getContactMonogram("Mina De Souza"), "MD");
  assert.equal(formatContactDisplayText("MAYA SHAH · CTO @ RAZORPAY"), "Maya Shah · CTO @ Razorpay");
});

test("global directory previews expose only masked emails and omit example.com records", () => {
  const contacts: GlobalDirectoryContactSource[] = [
    { id: "contact-1", name: "ASHA RAO", role: "FOUNDER", company: "SAMPLE LABS", location: "bengaluru, india", industry: "Fintech", skills: ["Payments"], email: "asha.rao@samplelabs.in", mxValid: true },
    { id: "contact-2", name: "Demo Contact", role: "Builder", company: "Example", location: "Global", industry: null, skills: [], email: "demo@example.com", mxValid: false },
    { id: "contact-3", name: "Personal Email", role: "Founder", company: "Personal Startup", location: "Mumbai, India", industry: "Fintech", skills: [], email: "2person@gmail.com", mxValid: true },
  ];

  const previews = buildGlobalDirectoryPreviews(contacts);
  assert.equal(previews.length, 1);
  assert.equal(previews[0]?.maskedEmail, "a***@samplelabs.in");
  assert.equal(previews[0]?.initials, "AR");
  assert.equal(previews[0]?.name, "Asha Rao");
  assert.equal(previews[0]?.role, "Founder");
  assert.equal(previews[0]?.company, "Sample Labs");
  assert.equal(previews[0]?.location, "Bengaluru, India");
  assert.equal(previews[0]?.mxValid, true);
  assert.equal("email" in (previews[0] ?? {}), false);
  assert.ok(!JSON.stringify(previews).includes("asha.rao@samplelabs.in"));
  assert.ok(!JSON.stringify(previews).includes("gmail.com"));
});

test("global directory previews deduplicate person identities and filter incomplete or low-signal entries", () => {
  const contacts: GlobalDirectoryContactSource[] = [
    { id: "first", name: "MAYA SHAH", role: "Founder", company: "Razorpay", location: "Bengaluru, India", industry: "Fintech", skills: ["Payments"], email: "maya@razorpay.com", mxValid: true },
    { id: "duplicate", name: "Maya Shah", role: "CEO", company: "Another Company", location: "Mumbai, India", industry: "Technology", skills: ["SaaS"], email: "maya.shah@another.com", mxValid: true },
    { id: "placeholder", name: "A builder", role: "GitHub Contributor", company: "Not listed", location: "Delhi, India", industry: null, skills: [], email: "builder@github.com", mxValid: true },
    { id: "investor", name: "An Investor", role: "Investment Director", company: "Growth Capital", location: "Mumbai, India", industry: "Finance", skills: [], email: "investor@growthcapital.in", mxValid: true },
    { id: "not-india", name: "Sam Builder", role: "Founder", company: "Global Startup", location: "London", industry: "Technology", skills: [], email: "sam@global.example", mxValid: true },
  ];

  const previews = buildGlobalDirectoryPreviews(contacts);
  assert.equal(previews.length, 1);
  assert.equal(previews[0]?.id, "first");
  assert.equal(new Set(previews.map(({ name }) => name.toLowerCase())).size, previews.length);
});

test("global directory previews keep at most eight unique high-signal records", () => {
  const contacts = Array.from({ length: 10 }, (_, index): GlobalDirectoryContactSource => ({
    id: `contact-${index}`,
    name: `Builder ${index}`,
    role: "Founder",
    company: `Startup ${index}`,
    location: "Bengaluru, India",
    industry: "Technology",
    skills: ["Product"],
    email: `builder${index}@startup${index}.in`,
    mxValid: true,
  }));
  assert.equal(buildGlobalDirectoryPreviews(contacts).length, 8);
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

test("preview rows balance curated founder profiles without assuming an alumni overlap", () => {
  const founders = Array.from({ length: 10 }, (_, index): ContactPreviewSource => ({
    ...demoContacts[1]!,
    name: `Founder ${index}`,
    email: `founder${index}@example.com`,
    company: `Startup ${index}`,
    role: "Founder",
    school: "",
  }));
  const rows = buildContactPreviewRows(founders);
  const previews = rows.flat();

  assert.equal(rows[0].length, 4);
  assert.equal(rows[1].length, 4);
  assert.equal(new Set(previews.map(({ name }) => name)).size, previews.length);
  assert.ok(previews.every(({ signals }) => !signals.includes("Alumni")));
});

test("signed-out curated preview has six unique Indian startup leaders with useful intro context", () => {
  const contacts = getCuratedPreviewContacts();
  const rows = buildContactPreviewRows(contacts);
  const previews = rows.flat();

  assert.equal(previews.length, 6);
  assert.deepEqual(rows.map((row) => row.length), [3, 3]);
  assert.equal(new Set(previews.map(({ name }) => name)).size, 6);
  assert.deepEqual(new Set(previews.map(({ location }) => location)), new Set([
    "Bengaluru, India",
    "Mumbai, India",
    "Gurugram, India",
    "Hyderabad, India",
  ]));
  assert.ok(previews.every(({ signals, warmIntroHook, maskedEmail }) => signals.length === 3 && warmIntroHook.startsWith("Intro angle:") && maskedEmail === "Email locked"));
  assert.ok(previews.some(({ name, company }) => name === "Harshil Mathur" && company === "Razorpay"));
});