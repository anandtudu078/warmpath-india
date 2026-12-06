import assert from "node:assert/strict";
import test from "node:test";
import {
  mergeStartupTargets,
  normalizeIngestionEmail,
  normalizeGitHubProfileContact,
  normalizeYcCompanies,
  parseIngestLimit,
} from "../src/lib/startup-ingestion";

test("uses a default ingestion limit and accepts scale-up limits", () => {
  assert.equal(parseIngestLimit([]), 100);
  assert.equal(parseIngestLimit(["--limit=1000"]), 1000);
  assert.equal(parseIngestLimit(["--limit", "3000"]), 3000);
  assert.throws(() => parseIngestLimit(["--limit=0"]), /whole number/);
  assert.throws(() => parseIngestLimit(["--limit=1.5"]), /whole number/);
});

test("normalizes ingested emails by casing and domain", () => {
  assert.equal(normalizeIngestionEmail("  Founder@WWW.Example.Org  "), "founder@example.org");
  assert.equal(normalizeIngestionEmail("invalid-address"), "invalid-address");
});

test("keeps valid Indian YC directory companies and deduplicates sanitized domains", () => {
  const targets = normalizeYcCompanies({
    companies: [
      {
        name: "India Startup",
        website: "https://www.india-startup.example.org/about",
        regions: ["India"],
        industry: "Fintech",
        founders: [{ name: "Asha Rao", title: "Co-founder", school: "IIT Delhi" }],
      },
      { name: "Duplicate", website: "https://india-startup.example.org", regions: ["India"], tags: ["payments"] },
      { name: "US Startup", website: "https://us-startup.example.com", regions: ["United States of America"] },
      { name: "Invalid Domain", website: "http://localhost", regions: ["India"] },
    ],
  });

  assert.equal(targets.length, 1);
  assert.equal(targets[0]?.domain, "india-startup.example.org");
  assert.deepEqual(targets[0]?.founders, [{ name: "Asha Rao", role: "Co-founder", school: "IIT Delhi" }]);
});

test("prefers curated company data when merging YC results without dropping YC founders", () => {
  const [yc] = normalizeYcCompanies([{
    name: "Example Startup",
    website: "example.org",
    regions: ["India"],
    founders: ["Asha Rao"],
  }]);
  assert.ok(yc);
  const [merged] = mergeStartupTargets([yc], [{
    ...yc,
    company: "Curated Example",
    source: "Curated Indian startup",
    founders: [{ name: "Dev Mehta", role: "Founder", school: "" }],
  }]);

  assert.equal(merged?.company, "Curated Example");
  assert.deepEqual(merged?.founders.map(({ name }) => name), ["Asha Rao", "Dev Mehta"]);
});

test("accepts only named Indian GitHub users with a recognized role, company and email", () => {
  const profile = {
    name: "Asha Rao",
    company: "@Acme Technologies",
    location: "Bengaluru, India",
    bio: "Co-founder building software products",
  };

  assert.deepEqual(normalizeGitHubProfileContact(profile, "asha@acme.example.org"), {
    name: "Asha Rao",
    email: "asha@acme.example.org",
    role: "Founder",
    company: "Acme Technologies",
    location: "Bengaluru, India",
  });
  assert.equal(normalizeGitHubProfileContact({ ...profile, bio: "Open source enthusiast" }, "asha@acme.example.org"), null);
  assert.equal(normalizeGitHubProfileContact({ ...profile, location: "Remote" }, "asha@acme.example.org"), null);
});