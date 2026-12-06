import assert from "node:assert/strict";
import test from "node:test";
import {
  buildGitHubIndiaSearches,
  deduplicateGitHubLogins,
  extractGitHubIngestionEmails,
  extractYcFounderNames,
  interleaveIngestionContacts,
  isIngestionPublicEmail,
  mergeStartupTargets,
  normalizeIngestionEmail,
  normalizeGitHubProfileContact,
  normalizeYcCompanies,
  parseGoogleMxRecords,
  parseIngestLimit,
  resolveMxWithFallback,
  sanitizeStartupDomain,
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

test("accepts MX-checkable GitHub emails except GitHub noreply and example.com addresses", () => {
  assert.equal(isIngestionPublicEmail("founder@gmail.com"), true);
  assert.equal(isIngestionPublicEmail("builder@proton.me"), true);
  assert.equal(isIngestionPublicEmail("dev@company.in"), true);
  assert.equal(isIngestionPublicEmail("12345@users.noreply.github.com"), false);
  assert.equal(isIngestionPublicEmail("dev@example.com"), false);
  assert.equal(isIngestionPublicEmail("dev@mail.example.com"), false);
  assert.equal(isIngestionPublicEmail("not-an-email"), false);
});

test("extracts multiple matching public profile and PushEvent emails", () => {
  const profile = { name: "Asha Rao", login: "asharao", email: "asha@gmail.com" };
  const events = [
    { type: "PushEvent", payload: { commits: [
      { author: { name: "Asha Rao", email: "asha@proton.me" } },
      { author: { name: "Someone Else", email: "other@company.in" } },
      { author: { name: "Asha Rao", email: "asha@example.com" } },
    ] } },
    { type: "CreateEvent", payload: { commits: [{ author: { name: "Asha Rao", email: "ignored@company.in" } }] } },
  ];

  assert.deepEqual(extractGitHubIngestionEmails(profile, events, "asharao"), ["asha@gmail.com", "asha@proton.me"]);
});

test("interleaves startup and GitHub contacts without exceeding the shared limit", () => {
  assert.deepEqual(interleaveIngestionContacts(["startup-1", "startup-2", "startup-3"], ["github-1", "github-2"], 4), [
    "startup-1", "github-1", "startup-2", "github-2",
  ]);
  assert.deepEqual(interleaveIngestionContacts(["startup-1"], ["github-1"], 1), ["startup-1"]);
});

test("uses the first valid comma-separated startup website domain", () => {
  assert.equal(sanitizeStartupDomain("https://a.io, https://b.com"), "a.io");
  assert.equal(sanitizeStartupDomain("http://localhost, https://b.com/team"), "b.com");
  assert.equal(sanitizeStartupDomain("http://localhost, malformed"), null);
});

test("builds paginated GitHub searches for Indian tech hubs and stacks", () => {
  const searches = buildGitHubIndiaSearches();
  const expectedQueries = [
    "location:Bengaluru followers:>15",
    "location:Mumbai followers:>15",
    "location:Delhi followers:>15",
    "location:Hyderabad followers:>15",
    "location:Pune followers:>15",
    "location:Gurgaon followers:>10",
    "location:India language:TypeScript followers:>20",
    "location:India language:Python followers:>20",
  ];
  assert.equal(searches.length, 24);
  assert.deepEqual([...new Set(searches.map(({ query }) => query))], expectedQueries);
  assert.ok(searches.every(({ page, perPage }) => page >= 1 && page <= 3 && perPage === 100));
  assert.ok(expectedQueries.every((query) => searches.filter((search) => search.query === query).length === 3));
});

test("deduplicates GitHub logins case-insensitively before profile lookups", () => {
  assert.deepEqual(deduplicateGitHubLogins(["AshaRao", "asharao", "builder-1", "bad/login", null]), ["AshaRao", "builder-1"]);
});

test("keeps valid Indian YC directory companies and deduplicates sanitized domains", () => {
  const invalidDomains: unknown[] = [];
  const targets = normalizeYcCompanies({
    companies: [
      {
        name: "India Startup",
        website: "https://www.india-startup.example.org/about",
        slug: "india-startup",
        regions: ["India"],
        industry: "Fintech",
        founders: [{ name: "Asha Rao", title: "Co-founder", school: "IIT Delhi" }],
      },
      { name: "Duplicate", website: "https://india-startup.example.org", regions: ["India"], tags: ["payments"] },
      { name: "US Startup", website: "https://us-startup.example.com", regions: ["United States of America"] },
      { name: "Invalid Domain", website: "http://localhost", regions: ["India"] },
    ],
  }, (domain) => invalidDomains.push(domain));

  assert.equal(targets.length, 1);
  assert.equal(targets[0]?.domain, "india-startup.example.org");
  assert.equal(targets[0]?.domain.startsWith("www."), false);
  assert.equal(targets[0]?.ycSlug, "india-startup");
  assert.deepEqual(invalidDomains, ["http://localhost"]);
  assert.deepEqual(targets[0]?.founders, [{ name: "Asha Rao", role: "Co-founder", school: "IIT Delhi" }]);
});

test("extracts and deduplicates YC active founder names from JSON and HTML cards", () => {
  const founders = extractYcFounderNames(`
    <script type="application/json">{"company":{"active_founders":[{"name":"Ananya Rao","title":"CEO"}]}}</script>
    <h2>Active Founders</h2>
    <a href="/people/ananya-rao">Ananya Rao</a>
    <a href="/people/rohan-mehta"><span>Rohan Mehta</span></a>
    <h2>Team</h2><a href="/people/other-person">Unrelated Person</a>
  `);

  assert.deepEqual(founders, [
    { name: "Ananya Rao", role: "Founder", school: "" },
    { name: "Rohan Mehta", role: "Founder", school: "" },
  ]);
});

test("parses Google DNS-over-HTTPS MX answers and ignores non-MX or malformed answers", () => {
  assert.deepEqual(parseGoogleMxRecords({
    Answer: [
      { type: 15, data: "10 ASPMX.L.GOOGLE.COM." },
      { type: 15, data: "20 alt1.aspmx.l.google.com." },
      { type: 1, data: "192.0.2.1" },
      { type: 15, data: "not-an-mx-record" },
    ],
  }), [
    { priority: 10, exchange: "aspmx.l.google.com" },
    { priority: 20, exchange: "alt1.aspmx.l.google.com" },
  ]);
});

test("falls back to Google DNS-over-HTTPS when the system MX resolver throws or returns no records", async () => {
  const expected = [{ priority: 5, exchange: "mx.example.org" }];
  const fetcher: typeof fetch = async (input) => {
    assert.match(String(input), /dns\.google\/resolve\?name=example\.org&type=MX/);
    return new Response(JSON.stringify({ Answer: [{ type: 15, data: "5 mx.example.org." }] }), {
      status: 200,
      headers: { "content-type": "application/dns-json" },
    });
  };

  assert.deepEqual(await resolveMxWithFallback("example.org", async () => {
    throw new Error("local resolver failed");
  }, fetcher), expected);
  assert.deepEqual(await resolveMxWithFallback("example.org", async () => [], fetcher), expected);
});

test("prefers curated company data when merging YC results without dropping YC founders", () => {
  const [yc] = normalizeYcCompanies([{
    name: "Example Startup",
    website: "example.org",
    url: "https://www.ycombinator.com/companies/example-startup",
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
  assert.equal(merged?.ycSlug, "example-startup");
  assert.deepEqual(merged?.founders.map(({ name }) => name), ["Asha Rao", "Dev Mehta"]);
});

test("keeps named India-based GitHub profiles with transparent role/company fallbacks", () => {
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
    bio: "Co-founder building software products",
    skills: ["Software"],
  });
  assert.deepEqual(normalizeGitHubProfileContact({ ...profile, bio: "Open source enthusiast" }, "asha@acme.example.org"), {
    name: "Asha Rao",
    email: "asha@acme.example.org",
    role: "GitHub Contributor",
    company: "Acme Technologies",
    location: "Bengaluru, India",
    bio: "Open source enthusiast",
    skills: ["Open Source"],
  });
  assert.deepEqual(normalizeGitHubProfileContact({ ...profile, company: "", location: "Bengaluru", bio: "" }, "asha@gmail.com"), {
    name: "Asha Rao",
    email: "asha@gmail.com",
    role: "GitHub Contributor",
    company: "Not listed",
    location: "Bengaluru",
    bio: "",
    skills: [],
  });
  assert.equal(normalizeGitHubProfileContact({ ...profile, location: "Remote" }, "asha@acme.example.org"), null);
});