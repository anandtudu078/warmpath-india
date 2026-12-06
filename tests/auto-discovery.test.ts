import assert from "node:assert/strict";
import test from "node:test";
import {
  extractCompanyContacts,
  isPublicProfessionalEmail,
  normalizeGitHubKeyword,
  type AutoDiscoveryTarget,
} from "../src/lib/auto-discovery";

const target: AutoDiscoveryTarget = {
  company: "Example Fintech",
  domain: "example.org",
  industry: "Fintech",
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
    source: "AUTO_COMPANY",
    mxValid: true,
  }]);
});

test("does not infer an individual's identity from unrelated page emails", () => {
  const html = `<h2>Leadership</h2><p>Priya Nair | CEO</p><footer><a href="mailto:info@example.org">Email us</a></footer>`;
  assert.deepEqual(extractCompanyContacts([{ html }], target), []);
});