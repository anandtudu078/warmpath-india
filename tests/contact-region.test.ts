import assert from "node:assert/strict";
import test from "node:test";
import {
  buildGitHubUserSearchQuery,
  defaultDiscoveryRegion,
  isDiscoveryFocus,
  isDiscoveryRegion,
  matchesContactRegion,
  matchesContactRole,
} from "../src/lib/contact-region";

test("defaults discovery region from profile city, with India as the empty-profile fallback", () => {
  assert.equal(defaultDiscoveryRegion(""), "India");
  assert.equal(defaultDiscoveryRegion(null), "India");
  assert.equal(defaultDiscoveryRegion("Bengaluru, India"), "India");
  assert.equal(defaultDiscoveryRegion("Seattle"), "US");
  assert.equal(defaultDiscoveryRegion("London, UK"), "Global");
});

test("validates the supported discovery region and focus options", () => {
  assert.equal(isDiscoveryRegion("India"), true);
  assert.equal(isDiscoveryRegion("Europe"), false);
  assert.equal(isDiscoveryFocus("Engineers"), true);
  assert.equal(isDiscoveryFocus("Executives"), false);
});

test("builds broad role-OR GitHub queries with region qualifiers", () => {
  assert.equal(
    buildGitHubUserSearchQuery("fintech founders", "India", "Founders & CTOs"),
    'location:India (founder OR co-founder OR cto OR chief technology officer OR engineering OR "fintech founders")',
  );
  assert.equal(
    buildGitHubUserSearchQuery("software engineer", "US", "Engineers"),
    'location:US (engineer OR developer OR software OR engineering OR "software engineer")',
  );
  assert.equal(buildGitHubUserSearchQuery("climate tech", "Global"), '("climate tech")');
});

test("matches contact region and role filters", () => {
  assert.equal(matchesContactRegion("Mumbai, India", "India"), true);
  assert.equal(matchesContactRegion("Toronto, Canada", "India"), false);
  assert.equal(matchesContactRegion("Toronto, Canada", "Global"), true);
  assert.equal(matchesContactRole("Co-founder & CTO", "Founders & CTOs"), true);
  assert.equal(matchesContactRole("Senior Software Engineer", "Engineers"), true);
  assert.equal(matchesContactRole("Technical Recruiter", "Recruiters"), true);
  assert.equal(matchesContactRole("Product Manager", "Recruiters"), false);
});