import "dotenv/config";
import { createHash } from "node:crypto";
import { setServers } from "node:dns";
import { resolve4, resolveMx } from "node:dns/promises";
import { request as httpsRequest } from "node:https";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../src/generated/prisma/client";
import { extractCompanyLeaders, extractCompanyContacts, isPublicProfessionalEmail } from "../src/lib/auto-discovery";
import { detectMxProvider, generateEmailCandidates, isPublicIPv4, sanitizeEmailDomain } from "../src/lib/email-discovery";
import { buildGitHubIndiaSearches, deduplicateGitHubLogins, extractGitHubIngestionEmails, extractYcFounderNames, interleaveIngestionContacts, isIngestionPublicEmail, mergeStartupTargets, normalizeGitHubProfileContact, normalizeIngestionEmail, normalizeYcCompanies, parseIngestLimit, resolveMxWithFallback, sanitizeStartupDomain, type IndianStartupTarget, type StartupPerson } from "../src/lib/startup-ingestion";

setServers(["8.8.8.8", "1.1.1.1"]);

const YC_INDEX_URLS = [
  "https://yc-oss.github.io/api/companies/all.json",
  "https://raw.githubusercontent.com/yc-oss/api/main/companies/all.json",
];
const YC_INDIA_DIRECTORY_URL = "https://www.ycombinator.com/companies/location/india";
const GITHUB_API = "https://api.github.com";
const WEBSITE_TIMEOUT_MS = 2_500;
const YC_COMPANY_TIMEOUT_MS = 3_000;
const API_TIMEOUT_MS = 5_000;
const GRAVATAR_TIMEOUT_MS = 2_000;
const MAX_RETRIES = 2;
const RETRY_DELAY_MS = 250;
const MAX_COMPANY_PAGE_BYTES = 256 * 1024;
const MAX_API_RESPONSE_BYTES = 24 * 1024 * 1024;
const MAX_GITHUB_BODY_BYTES = 512 * 1024;
const MAX_GITHUB_USERS_PER_RUN = 2_400;
const COMPANY_PATHS = ["/", "/about", "/team", "/contact"];
const REQUEST_HEADERS = {
  Accept: "text/html,application/xhtml+xml,text/plain;q=0.8",
  "Accept-Encoding": "identity",
  "User-Agent": "WarmPath-IndianStartupIngestion/1.0 (public company-directory data)",
};
const ycCompanyPageCache = new Map<string, Promise<string | null>>();

type GitHubDiscoveryStats = { usersFetched: number; publicEmails: Set<string>; rateLimited: boolean };

type ContactCandidate = {
  name: string;
  email: string;
  bio?: string | null;
  role: string;
  company: string;
  location: string;
  school: string;
  interests: string[];
  tags: string[];
  skills: string[];
  industry: string | null;
  source: string;
  mxValid: boolean;
  domain: string;
  provider: string;
};

type GitHubSearchUser = { login?: unknown };

const curatedStartups: IndianStartupTarget[] = [
  { company: "Razorpay", domain: "razorpay.com", location: "Bengaluru, India", industry: "Fintech", tags: ["payments", "fintech", "software"], founders: [{ name: "Harshil Mathur", role: "Co-founder & CEO", school: "" }], source: "Curated Indian startup" },
  { company: "Zerodha", domain: "zerodha.com", location: "Bengaluru, India", industry: "Fintech", tags: ["investing", "fintech", "brokerage"], founders: [{ name: "Nithin Kamath", role: "Founder & CEO", school: "" }], source: "Curated Indian startup" },
  { company: "CRED", domain: "cred.club", location: "Bengaluru, India", industry: "Fintech", tags: ["payments", "consumer finance", "fintech"], founders: [{ name: "Kunal Shah", role: "Founder & CEO", school: "" }], source: "Curated Indian startup" },
  { company: "Groww", domain: "groww.in", location: "Bengaluru, India", industry: "Fintech", tags: ["investing", "fintech", "consumer"], founders: [{ name: "Lalit Keshre", role: "Co-founder & CEO", school: "" }], source: "Curated Indian startup" },
  { company: "Postman", domain: "postman.com", location: "Bengaluru, India", industry: "Developer Tools", tags: ["APIs", "developer tools", "software"], founders: [{ name: "Abhinav Asthana", role: "Co-founder & CEO", school: "" }], source: "Curated Indian startup" },
  { company: "BrowserStack", domain: "browserstack.com", location: "Mumbai, India", industry: "Developer Tools", tags: ["testing", "developer tools", "software"], founders: [{ name: "Ritesh Arora", role: "Co-founder & CEO", school: "" }], source: "Curated Indian startup" },
  { company: "Hasura", domain: "hasura.io", location: "Bengaluru, India", industry: "Developer Tools", tags: ["cloud", "APIs", "developer tools"], founders: [{ name: "Tanmai Gopal", role: "Co-founder", school: "" }], source: "Curated Indian startup" },
  { company: "Appsmith", domain: "appsmith.com", location: "Bengaluru, India", industry: "Developer Tools", tags: ["open source", "developer tools", "software"], founders: [{ name: "Abhishek Nayak", role: "Co-founder", school: "" }], source: "Curated Indian startup" },
  { company: "Sprinto", domain: "sprinto.com", location: "Bengaluru, India", industry: "Compliance SaaS", tags: ["security", "SaaS", "compliance"], founders: [{ name: "Girish Redekar", role: "Co-founder", school: "" }], source: "Curated Indian startup" },
  { company: "Topmate", domain: "topmate.io", location: "Bengaluru, India", industry: "Professional Networking", tags: ["creator economy", "SaaS", "community"], founders: [{ name: "Shantanu Mishra", role: "Co-founder", school: "" }], source: "Curated Indian startup" },
  { company: "Sarvam AI", domain: "sarvam.ai", location: "Bengaluru, India", industry: "Artificial Intelligence", tags: ["AI", "language models", "software"], founders: [{ name: "Pratyush Kumar", role: "Co-founder", school: "" }], source: "Curated Indian startup" },
  { company: "Krutrim", domain: "krutrim.com", location: "Bengaluru, India", industry: "Artificial Intelligence", tags: ["AI", "cloud", "software"], founders: [{ name: "Bhavish Aggarwal", role: "Founder", school: "" }], source: "Curated Indian startup" },
  { company: "Meesho", domain: "meesho.com", location: "Bengaluru, India", industry: "E-commerce", tags: ["marketplace", "e-commerce", "consumer"], founders: [{ name: "Vidit Aatrey", role: "Co-founder & CEO", school: "" }], source: "Curated Indian startup" },
  { company: "PhonePe", domain: "phonepe.com", location: "Bengaluru, India", industry: "Fintech", tags: ["payments", "fintech", "software"], founders: [{ name: "Sameer Nigam", role: "Co-founder", school: "" }], source: "Curated Indian startup" },
  { company: "Freshworks", domain: "freshworks.com", location: "Chennai, India", industry: "SaaS", tags: ["SaaS", "customer experience", "software"], founders: [{ name: "Girish Mathrubootham", role: "Founder", school: "" }], source: "Curated Indian startup" },
  { company: "Ather Energy", domain: "atherenergy.com", location: "Bengaluru, India", industry: "Electric Vehicles", tags: ["EV", "climate tech", "hardware"], founders: [{ name: "Tarun Mehta", role: "Co-founder & CEO", school: "" }], source: "Curated Indian startup" },
  { company: "Zoho", domain: "zoho.com", location: "Chennai, India", industry: "SaaS", tags: ["SaaS", "developer tools", "software"], founders: [{ name: "Sridhar Vembu", role: "Founder", school: "" }], source: "Curated Indian startup" },
  { company: "Swiggy", domain: "swiggy.com", location: "Bengaluru, India", industry: "Consumer Technology", tags: ["delivery", "marketplace", "consumer"], founders: [{ name: "Sriharsha Majety", role: "Co-founder & CEO", school: "" }], source: "Curated Indian startup" },
  { company: "InMobi", domain: "inmobi.com", location: "Bengaluru, India", industry: "AdTech", tags: ["mobile", "advertising", "technology"], founders: [{ name: "Naveen Tewari", role: "Founder & CEO", school: "" }], source: "Curated Indian startup" },
  { company: "Udaan", domain: "udaan.com", location: "Bengaluru, India", industry: "B2B Commerce", tags: ["B2B", "commerce", "marketplace"], founders: [{ name: "Amod Malviya", role: "Co-founder", school: "" }], source: "Curated Indian startup" },
  { company: "Unacademy", domain: "unacademy.com", location: "Bengaluru, India", industry: "Education Technology", tags: ["education", "SaaS", "consumer"], founders: [{ name: "Gaurav Munjal", role: "Co-founder", school: "" }], source: "Curated Indian startup" },
  { company: "Dream11", domain: "dream11.com", location: "Mumbai, India", industry: "Sports Technology", tags: ["sports", "consumer", "technology"], founders: [{ name: "Harsh Jain", role: "Co-founder & CEO", school: "" }], source: "Curated Indian startup" },
  { company: "Lenskart", domain: "lenskart.com", location: "Gurugram, India", industry: "E-commerce", tags: ["retail", "e-commerce", "consumer"], founders: [{ name: "Peyush Bansal", role: "Co-founder", school: "" }], source: "Curated Indian startup" },
  { company: "Darwinbox", domain: "darwinbox.com", location: "Hyderabad, India", industry: "HR Technology", tags: ["HR tech", "SaaS", "enterprise"], founders: [{ name: "Rohit Chennamaneni", role: "Co-founder", school: "" }], source: "Curated Indian startup" },
];

function safeText(value: unknown, maxLength: number) {
  return typeof value === "string"
    ? value.replace(/[\u0000-\u001f\u007f<>]/g, " ").replace(/\s+/g, " ").trim().slice(0, maxLength)
    : "";
}

function recordSkipSample(samples: string[], domain: unknown, reason: string) {
  if (samples.length >= 3) return;
  const label = typeof domain === "string" && domain.trim() ? domain.trim().slice(0, 160) : "(missing domain)";
  const sample = `${label}: ${reason}`;
  if (!samples.includes(sample)) samples.push(sample);
}

function withTimeout<T>(promise: Promise<T>, timeoutMs: number, fallback: T): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  return Promise.race([
    promise.catch(() => fallback),
    new Promise<T>((resolve) => {
      timer = setTimeout(() => resolve(fallback), timeoutMs);
    }),
  ]).finally(() => {
    if (timer) clearTimeout(timer);
  });
}

function delay(milliseconds: number) {
  return new Promise((resolve) => setTimeout(resolve, milliseconds));
}

async function readResponseText(response: Response, maxBytes: number): Promise<string | null> {
  const announcedLength = Number(response.headers.get("content-length") ?? 0);
  if (announcedLength > maxBytes || !response.body) {
    await response.body?.cancel();
    return null;
  }

  const reader = response.body.getReader();
  const chunks: Uint8Array[] = [];
  let totalBytes = 0;
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    totalBytes += value.byteLength;
    if (totalBytes > maxBytes) {
      await reader.cancel();
      return null;
    }
    chunks.push(value);
  }

  const bytes = new Uint8Array(totalBytes);
  let offset = 0;
  for (const chunk of chunks) {
    bytes.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return new TextDecoder().decode(bytes);
}

async function fetchText(
  url: string,
  headers: HeadersInit,
  timeoutMs: number,
  maxBytes: number,
  maxAttempts = MAX_RETRIES + 1,
  onResponseStatus?: (status: number) => void,
) {
  for (let attempt = 0; attempt < maxAttempts; attempt++) {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), timeoutMs);
    try {
      const response = await fetch(url, { headers, cache: "no-store", redirect: "error", signal: controller.signal });
      onResponseStatus?.(response.status);
      if (response.status === 408 || response.status === 429 || response.status >= 500) {
        await response.body?.cancel();
        if (attempt < maxAttempts - 1) {
          await delay(RETRY_DELAY_MS * (attempt + 1));
          continue;
        }
        return null;
      }
      if (!response.ok) {
        await response.body?.cancel();
        return null;
      }
      return await readResponseText(response, maxBytes);
    } catch {
      if (attempt === maxAttempts - 1) return null;
      await delay(RETRY_DELAY_MS * (attempt + 1));
    } finally {
      clearTimeout(timeout);
    }
  }
  return null;
}

function fetchYcCompanyPage(slug: string): Promise<string | null> {
  if (!/^[a-z0-9-]{1,120}$/i.test(slug)) return Promise.resolve(null);
  const normalizedSlug = slug.toLowerCase();
  const cached = ycCompanyPageCache.get(normalizedSlug);
  if (cached) return cached;

  const page = fetchText(
    `https://www.ycombinator.com/companies/${encodeURIComponent(normalizedSlug)}`,
    REQUEST_HEADERS,
    YC_COMPANY_TIMEOUT_MS,
    MAX_COMPANY_PAGE_BYTES,
    1,
  );
  ycCompanyPageCache.set(normalizedSlug, page);
  return page;
}

async function fetchYcTargets(skipSamples: string[]): Promise<IndianStartupTarget[]> {
  for (const url of YC_INDEX_URLS) {
    const body = await fetchText(url, { Accept: "application/json", "User-Agent": REQUEST_HEADERS["User-Agent"] }, API_TIMEOUT_MS, MAX_API_RESPONSE_BYTES);
    if (!body) continue;
    try {
      const targets = normalizeYcCompanies(JSON.parse(body) as unknown, (domain) => recordSkipSample(skipSamples, domain, "invalid domain format"));
      if (targets.length > 0) return targets;
    } catch {
      // Try the alternate public mirror when the index response is malformed.
    }
  }

  const html = await fetchText(YC_INDIA_DIRECTORY_URL, REQUEST_HEADERS, API_TIMEOUT_MS, MAX_API_RESPONSE_BYTES);
  if (!html) return [];
  const links = [...html.matchAll(/href=["']\/companies\/([a-z0-9-]+)["']/gi)].map((match) => match[1]);
  const targets = new Map<string, IndianStartupTarget>();

  const companyTargets = await mapWithConcurrency([...new Set(links.filter((slug): slug is string => Boolean(slug)))], 8, async (slug) => {
    const page = await fetchYcCompanyPage(slug);
    if (!page) return null;
    const company = safeText(page.match(/<h1[^>]*>\s*([^<]+)/i)?.[1], 180);
    const websiteUrl = page.match(/https?:\\?\/\\?\/[^\s"'<>]+/i)?.[0]?.replace(/\\\//g, "/");
    const domain = sanitizeStartupDomain(websiteUrl);
    if (!company) return null;
    if (!domain) {
      recordSkipSample(skipSamples, websiteUrl, "invalid domain format");
      return null;
    }
    const ycFounders = extractYcFounderNames(page);
    return {
      company,
      domain,
      location: "India",
      industry: "Technology",
      tags: ["Y Combinator"],
      founders: (ycFounders.length > 0
        ? ycFounders
        : extractCompanyLeaders([{ html: page }]).map(({ name, role }) => ({ name, role, school: "" }))),
      ycSlug: slug,
      source: "Y Combinator directory",
    } satisfies IndianStartupTarget;
  });
  for (const target of companyTargets) {
    if (target && !targets.has(target.domain)) targets.set(target.domain, target);
  }
  return [...targets.values()];
}

async function dnsWithTimeout<T>(lookup: () => Promise<T[]>, fallback: T[]): Promise<T[]> {
  for (let attempt = 0; attempt <= MAX_RETRIES; attempt++) {
    const result = await withTimeout(lookup(), WEBSITE_TIMEOUT_MS, fallback);
    if (result.length > 0) return result;
    if (attempt < MAX_RETRIES) await delay(RETRY_DELAY_MS * (attempt + 1));
  }
  return fallback;
}

async function readCompanyPage(domain: string, address: string, path: string): Promise<string> {
  for (let attempt = 0; attempt <= MAX_RETRIES; attempt++) {
    const html = await readCompanyPageAttempt(domain, address, path);
    if (html !== null) return html;
    if (attempt < MAX_RETRIES) await delay(RETRY_DELAY_MS * (attempt + 1));
  }
  return "";
}

function readCompanyPageAttempt(domain: string, address: string, path: string): Promise<string | null> {
  const controller = new AbortController();

  return new Promise((resolve) => {
    let settled = false;
    const finish = (html: string | null) => {
      if (settled) return;
      settled = true;
      clearTimeout(timeout);
      resolve(html);
    };
    const timeout = setTimeout(() => {
      controller.abort();
      finish(null);
    }, WEBSITE_TIMEOUT_MS);

    const outgoingRequest = httpsRequest({
      hostname: address,
      family: 4,
      port: 443,
      servername: domain,
      method: "GET",
      path,
      signal: controller.signal,
      headers: { ...REQUEST_HEADERS, Host: domain },
    }, (response) => {
      const contentType = response.headers["content-type"]?.split(";")[0]?.trim().toLowerCase();
      if (response.statusCode !== 200 || !["text/html", "application/xhtml+xml", "text/plain"].includes(contentType ?? "")) {
        response.resume();
        finish(response.statusCode === 408 || response.statusCode === 429 || (response.statusCode ?? 0) >= 500 ? null : "");
        return;
      }

      const chunks: Buffer[] = [];
      let totalBytes = 0;
      response.on("data", (chunk: Buffer | string) => {
        const buffer = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
        totalBytes += buffer.length;
        if (totalBytes > MAX_COMPANY_PAGE_BYTES) {
          response.destroy();
          finish("");
          return;
        }
        chunks.push(buffer);
      });
      response.on("end", () => finish(Buffer.concat(chunks).toString("utf8")));
      response.on("error", () => finish(null));
    });
    outgoingRequest.on("error", () => finish(null));
    outgoingRequest.end();
  });
}

function normalizedName(value: string) {
  return value.normalize("NFKD").replace(/\p{M}/gu, "").toLowerCase().replace(/[^a-z0-9]/g, "");
}

function listedEmailForPerson(pages: string[], person: StartupPerson, domain: string) {
  const fullName = normalizedName(person.name);
  const [first = "", ...rest] = person.name.split(/\s+/);
  const last = rest.join(" ");
  const normalizedFirst = normalizedName(first);
  const normalizedLast = normalizedName(last);
  const acceptableLocals = new Set([
    fullName,
    normalizedFirst,
    `${normalizedFirst}.${normalizedLast}`,
    `${normalizedFirst}${normalizedLast}`,
    `${normalizedFirst[0] ?? ""}.${normalizedLast}`,
  ].filter(Boolean));
  const emails = new Set<string>();

  for (const html of pages) {
    for (const match of html.matchAll(/[A-Z0-9.!#$%&'*+/=?^_`{|}~-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi)) {
      const email = match[0].toLowerCase().replace(/[.,;:!?)}\]]+$/, "");
      if (isPublicProfessionalEmail(email, domain) && acceptableLocals.has(normalizedName(email.split("@")[0] ?? ""))) {
        emails.add(email);
      }
    }
  }
  return [...emails][0] ?? null;
}

async function hasGravatar(email: string) {
  const hash = createHash("md5").update(email.trim().toLowerCase()).digest("hex");
  for (let attempt = 0; attempt <= MAX_RETRIES; attempt++) {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), GRAVATAR_TIMEOUT_MS);
    try {
      const response = await fetch(`https://www.gravatar.com/avatar/${hash}?d=404`, {
        headers: { Accept: "image/*", "User-Agent": REQUEST_HEADERS["User-Agent"] },
        cache: "no-store",
        redirect: "error",
        signal: controller.signal,
      });
      await response.body?.cancel();
      if (response.status === 408 || response.status === 429 || response.status >= 500) {
        if (attempt < MAX_RETRIES) {
          await delay(RETRY_DELAY_MS * (attempt + 1));
          continue;
        }
      } else {
        return response.status === 200;
      }
    } catch {
      if (attempt === MAX_RETRIES) return false;
      await delay(RETRY_DELAY_MS * (attempt + 1));
    } finally {
      clearTimeout(timeout);
    }
  }
  return false;
}

async function verifyDomain(domain: string) {
  const [mxRecords, addresses] = await Promise.all([
    resolveMxWithFallback(domain, () => withTimeout(resolveMx(domain), WEBSITE_TIMEOUT_MS, [])),
    dnsWithTimeout(() => resolve4(domain), []),
  ]);
  const validMxRecords = mxRecords.filter((record) => record.exchange && record.exchange !== ".");
  return {
    valid: validMxRecords.length > 0,
    provider: detectMxProvider(validMxRecords.map(({ exchange }) => exchange)),
    addresses,
  };
}

function startupContact(person: StartupPerson, target: IndianStartupTarget, email: string, source: string, provider: string): ContactCandidate {
  return {
    name: person.name,
    email,
    bio: null,
    role: person.role,
    company: target.company,
    location: target.location || "India",
    school: person.school,
    interests: target.tags.slice(0, 8),
    tags: ["India", "Startup", target.source, source, ...(source.includes("MX Pattern") ? ["Verify address before outreach"] : [])],
    skills: target.tags.slice(0, 8),
    industry: target.industry,
    source,
    mxValid: true,
    domain: target.domain,
    provider,
  };
}

async function discoverStartupContacts(target: IndianStartupTarget): Promise<{ contacts: ContactCandidate[]; mxVerified: boolean; provider: string; skipReason?: string }> {
  const domain = sanitizeEmailDomain(target.domain);
  if (!domain) return { contacts: [], mxVerified: false, provider: "Unknown", skipReason: "invalid domain format" };
  const { valid, provider, addresses } = await verifyDomain(domain);
  if (!valid) return { contacts: [], mxVerified: false, provider, skipReason: "MX error or no MX records" };

  const publicAddresses = addresses.filter(isPublicIPv4);
  let pages: string[] = [];
  if (publicAddresses.length > 0 && publicAddresses.length === addresses.length) {
    const pageResults = await Promise.allSettled(COMPANY_PATHS.map((path) => readCompanyPage(domain, publicAddresses[0]!, path)));
    pages = pageResults.flatMap((result) => result.status === "fulfilled" && result.value ? [result.value] : []);
  }

  const pageRecords = pages.map((html) => ({ html }));
  const leadersByName = new Map(target.founders.map((person) => [normalizedName(person.name), person]));
  for (const leader of extractCompanyLeaders(pageRecords)) {
    const key = normalizedName(leader.name);
    if (key && !leadersByName.has(key)) {
      leadersByName.set(key, { name: leader.name, role: leader.role, school: "" });
    }
  }

  const contacts: ContactCandidate[] = extractCompanyContacts(pageRecords, {
    company: target.company,
    domain,
    industry: target.industry,
    leaderName: "",
    leaderRole: "",
  }).map((contact) => ({
    ...contact,
    bio: null,
    location: contact.location || target.location,
    interests: target.tags.slice(0, 8),
    tags: [...new Set(["India", "Startup", target.source, "Website (Publicly Listed)"])],
    skills: target.tags.slice(0, 8),
    source: "Website (Publicly Listed)",
    domain,
    provider,
  }));

  const ycFounders = target.ycSlug && contacts.length === 0
    ? extractYcFounderNames(await fetchYcCompanyPage(target.ycSlug) ?? "")
    : [];
  const ycFounderNames = new Set(ycFounders.map(({ name }) => normalizedName(name)));
  for (const founder of ycFounders) {
    const key = normalizedName(founder.name);
    if (key) leadersByName.set(key, { name: founder.name, role: "Founder", school: "" });
  }

  const leaders = [...leadersByName.values()].slice(0, 8);
  for (const person of leaders) {
    const isYcFounder = ycFounderNames.has(normalizedName(person.name));
    const publicEmail = listedEmailForPerson(pages, person, domain);
    if (publicEmail) {
      contacts.push(startupContact(person, target, publicEmail, "Website (Publicly Listed)", provider));
      continue;
    }

    const candidates = generateEmailCandidates(person.name.split(/\s+/)[0] ?? "", person.name.split(/\s+/).slice(1).join(" "), domain)
      .filter(({ pattern }) => pattern === "first" || pattern === "first.last");
    const avatarChecks = await Promise.allSettled(candidates.map(async ({ email }) => ({ email, found: await hasGravatar(email) })));
    const avatarEmails = new Set(avatarChecks.flatMap((result) => result.status === "fulfilled" && result.value.found ? [result.value.email] : []));
    const chosen = candidates.find(({ email }) => avatarEmails.has(email)) ?? candidates.find(({ pattern }) => pattern === "first.last") ?? candidates[0];
    if (chosen) {
      contacts.push(startupContact(person, target, chosen.email, isYcFounder ? "YC Founder + MX Pattern" : "YC / MX Pattern", provider));
    }
  }

  const skipReason = contacts.length > 0
    ? undefined
    : pages.length === 0
      ? "HTTP error or no accessible company pages"
      : "No public contacts or named leaders found";
  return { contacts, mxVerified: true, provider, ...(skipReason ? { skipReason } : {}) };
}

async function fetchGitHubJson(url: string, stats: GitHubDiscoveryStats): Promise<unknown> {
  const token = process.env.GITHUB_TOKEN?.trim();
  const text = await fetchText(url, {
    Accept: "application/vnd.github+json",
    "X-GitHub-Api-Version": "2022-11-28",
    "User-Agent": REQUEST_HEADERS["User-Agent"],
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
  }, API_TIMEOUT_MS, MAX_GITHUB_BODY_BYTES, MAX_RETRIES + 1, (status) => {
    if (status === 403 || status === 429) stats.rateLimited = true;
  });
  if (!text) return null;
  try {
    return JSON.parse(text) as unknown;
  } catch {
    return null;
  }
}

async function mapWithConcurrency<T, R>(values: readonly T[], concurrency: number, worker: (value: T) => Promise<R>): Promise<R[]> {
  const results: R[] = new Array(values.length);
  let nextIndex = 0;
  const workers = Array.from({ length: Math.min(concurrency, values.length) }, async () => {
    while (true) {
      const index = nextIndex++;
      if (index >= values.length) return;
      results[index] = await worker(values[index]!);
    }
  });
  await Promise.all(workers);
  return results;
}

async function discoverGitHubContacts(limit: number): Promise<ContactCandidate[]> {
  const token = process.env.GITHUB_TOKEN?.trim();
  if (!token) console.warn("GITHUB_TOKEN is not configured; unauthenticated API quotas may prevent reaching the requested contact limit.");
  const stats: GitHubDiscoveryStats = { usersFetched: 0, publicEmails: new Set<string>(), rateLimited: false };
  try {
    const pages = await mapWithConcurrency(buildGitHubIndiaSearches(), 5, async ({ query, page, perPage }) => {
      const url = new URL("/search/users", GITHUB_API);
      url.searchParams.set("q", query);
      url.searchParams.set("per_page", String(perPage));
      url.searchParams.set("page", String(page));
      const payload = await fetchGitHubJson(url.toString(), stats);
      const record = payload && typeof payload === "object" ? payload as { items?: unknown } : {};
      return Array.isArray(record.items) ? record.items : [];
    });
    const logins = deduplicateGitHubLogins(pages.flat().map((item) => (item as GitHubSearchUser)?.login));
    const searchWasRateLimited = stats.rateLimited;
    stats.rateLimited = false;
    const maxUsers = Math.min(limit * 3, MAX_GITHUB_USERS_PER_RUN);
    const selectedLogins = logins.slice(0, maxUsers);
    const mxCache = new Map<string, Promise<{ valid: boolean; provider: string }>>();
    const verifiedContacts = new Map<string, ContactCandidate>();
    let nextLoginIndex = 0;
    const worker = async () => {
      while (verifiedContacts.size < limit && !stats.rateLimited) {
        const login = selectedLogins[nextLoginIndex++];
        if (!login) return;

        const encodedLogin = encodeURIComponent(login);
        const [profileValue, eventsValue] = await Promise.all([
          fetchGitHubJson(`${GITHUB_API}/users/${encodedLogin}`, stats),
          fetchGitHubJson(`${GITHUB_API}/users/${encodedLogin}/events/public?per_page=20`, stats),
        ]);
        if (!profileValue || typeof profileValue !== "object") continue;
        stats.usersFetched++;
        const profile = profileValue as { email?: unknown; name?: string | null; login?: string };
        const publicEmails = new Set(extractGitHubIngestionEmails(profileValue, eventsValue, profile.login ?? login));
        for (const email of publicEmails) stats.publicEmails.add(email);

        const validEmails = (await Promise.all([...publicEmails].map(async (email) => {
          const emailDomain = sanitizeEmailDomain(email.split("@")[1]);
          if (!emailDomain) return null;
          let lookup = mxCache.get(emailDomain);
          if (!lookup) {
            lookup = resolveMxWithFallback(emailDomain, () => withTimeout(resolveMx(emailDomain), WEBSITE_TIMEOUT_MS, [])).then((records) => {
              const validRecords = records.filter(({ exchange }) => exchange && exchange !== ".");
              return validRecords.length > 0 ? [{ valid: true, provider: detectMxProvider(validRecords.map(({ exchange }) => exchange)) }] : [];
            }).then((records) => records[0] ?? { valid: false, provider: "Unknown" });
            mxCache.set(emailDomain, lookup);
          }
          const mx = await lookup;
          return mx.valid ? { email, provider: mx.provider } : null;
        }))).filter((candidate): candidate is { email: string; provider: string } => candidate !== null);

        for (const candidate of validEmails) {
          if (verifiedContacts.size >= limit) break;
          const contact = normalizeGitHubProfileContact(profileValue, candidate.email);
          if (!contact) continue;
          const normalizedEmail = normalizeIngestionEmail(contact.email);
          if (verifiedContacts.has(normalizedEmail)) continue;
          verifiedContacts.set(normalizedEmail, {
            name: contact.name,
            email: normalizedEmail,
            bio: contact.bio,
            role: contact.role,
            company: contact.company,
            location: contact.location,
            school: "",
            interests: contact.skills,
            tags: ["India", "GitHub public profile", "MX domain checked"],
            skills: contact.skills,
            industry: "Technology",
            source: "GitHub (Public Email)",
            mxValid: true,
            domain: normalizedEmail.split("@")[1] ?? "",
            provider: candidate.provider,
          });
        }
      }
    };
    await Promise.all(Array.from({ length: Math.min(8, selectedLogins.length) }, worker));
    stats.rateLimited ||= searchWasRateLimited;
    return [...verifiedContacts.values()];
  } finally {
    console.log(`GitHub India: fetched ${stats.usersFetched} users, found ${stats.publicEmails.size} public emails (rate-limited: ${stats.rateLimited})`);
  }
}

function mergeContactCandidates(candidates: ContactCandidate[]) {
  const unique = new Map<string, ContactCandidate>();
  for (const candidate of candidates) {
    const email = normalizeIngestionEmail(candidate.email);
    const domain = sanitizeEmailDomain(candidate.domain || email.split("@")[1]);
    const publicEmail = candidate.source.startsWith("GitHub")
      ? isIngestionPublicEmail(email)
      : isPublicProfessionalEmail(email);
    if (!domain || !publicEmail || !candidate.mxValid) continue;
    const current = unique.get(email);
    if (!current) {
      unique.set(email, { ...candidate, email, domain });
      continue;
    }
    unique.set(email, {
      ...current,
      bio: current.bio ?? candidate.bio,
      tags: [...new Set([...current.tags, ...candidate.tags])].slice(0, 12),
      interests: [...new Set([...current.interests, ...candidate.interests])].slice(0, 12),
    });
  }
  return [...unique.values()];
}

async function saveGlobalContacts(prisma: PrismaClient, candidates: ContactCandidate[], limit: number) {
  const saved: ContactCandidate[] = [];
  for (const contact of candidates.slice(0, limit)) {
    const existing = await prisma.contact.findFirst({
      where: { ownerUserId: null, email: { equals: contact.email, mode: "insensitive" } },
      select: { id: true },
    });
    if (existing) {
      await prisma.contact.update({
        where: { id: existing.id },
        data: {
          name: contact.name,
          ...(contact.bio ? { bio: contact.bio } : {}),
          role: contact.role,
          company: contact.company,
          location: contact.location,
          school: contact.school,
          interests: contact.interests,
          tags: contact.tags,
          skills: contact.skills,
          industry: contact.industry,
          source: contact.source,
          mxValid: true,
        },
      });
    } else {
      await prisma.contact.create({
        data: {
          name: contact.name,
          email: contact.email,
          ...(contact.bio ? { bio: contact.bio } : {}),
          role: contact.role,
          company: contact.company,
          location: contact.location,
          school: contact.school,
          interests: contact.interests,
          tags: contact.tags,
          skills: contact.skills,
          industry: contact.industry,
          source: contact.source,
          mxValid: true,
        },
      });
    }
    saved.push(contact);
  }
  return saved;
}

function printSummary(input: { requestedLimit: number; startupsProcessed: number; candidatesProcessed: number; skippedInvalidCount: number; saved: ContactCandidate[]; mxVerifiedContacts: number; providerCounts: Map<string, number>; removedDemoCount: number }) {
  const githubSavedCount = input.saved.filter(({ source }) => source.startsWith("GitHub")).length;
  const startupSavedCount = input.saved.length - githubSavedCount;
  console.log("\nIndian startup ingestion summary");
  console.log(`  Requested contact limit: ${input.requestedLimit}`);
  console.log(`  Startup domains processed: ${input.startupsProcessed}`);
  console.log(`  Contact candidates processed: ${input.candidatesProcessed}`);
  console.log(`  Startup-domain contacts saved or updated: ${startupSavedCount}`);
  console.log(`  GitHub India contacts saved or updated: ${githubSavedCount}`);
  console.log(`  Contacts saved or updated: ${input.saved.length}`);
  console.log(`  MX-verified contacts: ${input.mxVerifiedContacts}`);
  console.log(`  Skipped/invalid/duplicate domains or contacts: ${input.skippedInvalidCount}`);
  console.log(`  Unused global @example.com demo contacts removed: ${input.removedDemoCount}`);
  console.log("  Email service providers:");
  if (input.providerCounts.size === 0) console.log("    none");
  for (const [provider, count] of [...input.providerCounts].sort(([left], [right]) => left.localeCompare(right))) {
    console.log(`    ${provider}: ${count}`);
  }
  console.log("\nMX checks confirm only that a domain accepts mail; they do not prove an individual mailbox exists. Pattern-based addresses are labeled for manual verification.");
}

async function main() {
  if (process.argv.includes("--help") || process.argv.includes("-h")) {
    console.log("Usage: npm run db:ingest -- --limit=100\nDefault limit: 100 contacts. Limits up to 100000 are accepted.");
    return;
  }

  const limit = parseIngestLimit(process.argv.slice(2));
  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) throw new Error("DATABASE_URL must be set before ingestion.");
  const prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString }) });
  const providerCounts = new Map<string, number>();
  let startupsProcessed = 0;
  let mxVerifiedStartupCount = 0;
  let removedDemoCount = 0;
  let candidatesProcessed = 0;
  let skippedInvalidCount = 0;
  let saved: ContactCandidate[] = [];
  const skipSamples: string[] = [];

  try {
    const cleanup = await prisma.contact.deleteMany({
      where: {
        ownerUserId: null,
        email: { endsWith: "@example.com" },
        emailDrafts: { none: {} },
      },
    });
    removedDemoCount = cleanup.count;
    console.log(`Removed ${removedDemoCount} unused global @example.com demo contacts.`);

    const [ycResult, githubResult] = await Promise.allSettled([
      fetchYcTargets(skipSamples),
      discoverGitHubContacts(limit),
    ]);
    const ycTargets = ycResult.status === "fulfilled" ? ycResult.value : [];
    const githubContacts = githubResult.status === "fulfilled" ? githubResult.value : [];
    if (ycResult.status === "rejected") console.warn("YC public directory lookup failed; continuing with curated companies.");
    if (githubResult.status === "rejected") console.warn("GitHub public API lookup failed; continuing with startup directory results.");
    const targets = mergeStartupTargets(curatedStartups, ycTargets);
    console.log(`Loaded ${ycTargets.length} Y Combinator India targets and ${curatedStartups.length} curated startup records.`);

    const targetCount = Math.min(targets.length, limit);
    const startupResults = await mapWithConcurrency(targets.slice(0, targetCount), 8, discoverStartupContacts);
    startupResults.forEach((result, index) => {
      if (result.skipReason) recordSkipSample(skipSamples, targets[index]?.domain, result.skipReason);
    });
    if (skipSamples.length > 0) {
      console.warn("Sample skipped domains (up to 3):");
      for (const sample of skipSamples) console.warn(`  - ${sample}`);
    } else {
      console.log("No skipped-domain samples to report.");
    }
    startupsProcessed = startupResults.length;
    mxVerifiedStartupCount = startupResults.filter(({ mxVerified }) => mxVerified).length;
    const startupContacts = startupResults.flatMap(({ contacts }) => contacts);
    const rawCandidates = [...startupContacts, ...githubContacts];
    candidatesProcessed = rawCandidates.length;
    const candidates = mergeContactCandidates(rawCandidates);
    const startupCandidates = candidates.filter(({ source }) => !source.startsWith("GitHub"));
    const githubCandidates = candidates.filter(({ source }) => source.startsWith("GitHub"));
    const limitedCandidates = interleaveIngestionContacts(startupCandidates, githubCandidates, limit);
    saved = await saveGlobalContacts(prisma, limitedCandidates, limit);
    for (const contact of saved) {
      providerCounts.set(contact.provider, (providerCounts.get(contact.provider) ?? 0) + 1);
    }
    skippedInvalidCount = startupResults.filter(({ contacts }) => contacts.length === 0).length
      + (rawCandidates.length - candidates.length)
      + (candidates.length - saved.length);
    console.log(`Verified MX for ${mxVerifiedStartupCount} startup domains and found ${candidates.length} unique candidate contacts (${startupCandidates.length} startup-domain, ${githubCandidates.length} GitHub India).`);
  } finally {
    await prisma.$disconnect();
    printSummary({
      requestedLimit: limit,
      startupsProcessed,
      candidatesProcessed,
      skippedInvalidCount,
      saved,
      mxVerifiedContacts: saved.filter(({ mxValid }) => mxValid).length,
      providerCounts,
      removedDemoCount,
    });
  }
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : "Indian startup ingestion failed.");
  process.exitCode = 1;
});