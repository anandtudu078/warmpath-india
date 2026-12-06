import assert from "node:assert/strict";
import test from "node:test";
import {
  createMxPatternContacts,
  extractCompanyLeaders,
  extractCompanyContacts,
  extractGitHubCommitEmails,
  isPublicGitHubEmail,
  isPublicProfessionalEmail,
  normalizeGitHubKeyword,
  selectMxPatternContact,
  type AutoDiscoveryTarget,
} from "../src/lib/auto-discovery";

const target: AutoDiscoveryTarget = {
  company: "Example Fintech",
  domain: "example.org",
  industry: "Fintech",
  leaderName: "Priya Nair",
  leaderRole: "Founder and CEO",
};

test("accepts concise GitHub keywords and rejects query operators or URLs", () => {
  assert.equal(normalizeGitHubKeyword(" fintech founders "), "fintech founders");
  assert.equal(normalizeGitHubKeyword("Next.js"), "Next.js");
  assert.equal(normalizeGitHubKeyword("location:India"), null);
  assert.equal(normalizeGitHubKeyword("https://example.org"), null);
});

test("filters generic email addresses and restricts company-site emails to its domain", () => {
  assert.equal(isPublicProfessionalEmail("ceo@example.org", "example.org"), true);
  assert.equal(isPublicProfessionalEmail("support@example.org", "example.org"), false);
  assert.equal(isPublicProfessionalEmail("noreply@example.org", "example.org"), false);
  assert.equal(isPublicProfessionalEmail("person@elsewhere.org", "example.org"), false);
});

test("rejects GitHub noreply addresses while accepting public profile and commit emails", () => {
  assert.equal(isPublicGitHubEmail("priya@example.org"), true);
  assert.equal(isPublicGitHubEmail("12345+priya@users.noreply.github.com"), false);
  assert.equal(isPublicGitHubEmail("noreply@example.org"), false);
});

test("extracts matching public PushEvent author emails and ignores unrelated or noreply authors", () => {
  const events = [
    {
      type: "PushEvent",
      payload: {
        commits: [
          { author: { name: "Priya Nair", email: "priya@example.org" } },
          { author: { name: "Someone Else", email: "someone@example.org" } },
          { author: { name: "Priya Nair", email: "12345+priya@users.noreply.github.com" } },
        ],
      },
    },
    { type: "CreateEvent", payload: { commits: [{ author: { name: "Priya Nair", email: "ignored@example.org" } }] } },
  ];
  assert.deepEqual(extractGitHubCommitEmails(events, { name: "Priya Nair", login: "priyanair" }), ["priya@example.org"]);
});

test("builds one clearly labeled MX-pattern suggestion per public leader name pattern and prefers Gravatar signals", () => {
  const candidates = createMxPatternContacts(target);
  assert.deepEqual(candidates.map(({ email }) => email), [
    "priya@example.org",
    "priya.nair@example.org",
    "p.nair@example.org",
    "priyanair@example.org",
  ]);
  assert.equal(candidates[0]?.source, "MX Pattern (Verified Domain)");
  assert.equal(candidates[0]?.mxValid, true);
  assert.equal(candidates[0]?.tags.some((tag) => tag.includes("verify address")), true);
  assert.equal(selectMxPatternContact(candidates, new Set(["p.nair@example.org"]))?.email, "p.nair@example.org");
  assert.equal(selectMxPatternContact(candidates, new Set())?.email, "priya@example.org");
  assert.deepEqual(createMxPatternContacts({ ...target, leaderName: "", leaderRole: "" }), []);
});

test("extracts an explicitly published leadership contact from structured data", () => {
  const html = `<script type="application/ld+json">${JSON.stringify({
    "@context": "https://schema.org",
    "@type": "Person",
    name: "Priya Nair",
    jobTitle: "Chief Executive Officer",
    email: "mailto:priya.nair@example.org",
    address: { "@type": "PostalAddress", addressLocality: "Bengaluru" },
  })}</script>`;

  assert.deepEqual(extractCompanyContacts([{ html }], target), [{
    name: "Priya Nair",
    email: "priya.nair@example.org",
    role: "Chief Executive Officer",
    company: "Example Fintech",
    location: "Bengaluru",
    school: "",
    interests: [],
    tags: ["Auto-discovered", "Company website"],
    skills: [],
    industry: "Fintech",
    source: "Website",
    mxValid: true,
  }]);
});

test("extracts public leadership names from structured data even when no email is listed", () => {
  const html = `<script type="application/ld+json">${JSON.stringify({
    "@context": "https://schema.org",
    "@type": "Person",
    name: "Asha Rao",
    jobTitle: "Chief Technology Officer",
  })}</script>`;

  assert.deepEqual(extractCompanyLeaders([{ html }]), [{ name: "Asha Rao", role: "Chief Technology Officer", location: "" }]);
});

test("does not infer an individual's identity from unrelated page emails", () => {
  const html = `<h2>Leadership</h2><p>Priya Nair | CEO</p><footer><a href="mailto:info@example.org">Email us</a></footer>`;
  assert.deepEqual(extractCompanyContacts([{ html }], target), []);
});