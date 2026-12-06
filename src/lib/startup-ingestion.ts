import { sanitizeEmailDomain } from "@/lib/email-discovery";

export type StartupPerson = {
  name: string;
  role: string;
  school: string;
};

export type IndianStartupTarget = {
  company: string;
  domain: string;
  location: string;
  industry: string;
  tags: string[];
  founders: StartupPerson[];
  ycSlug?: string;
  source: "Y Combinator directory" | "Curated Indian startup";
};

export type GitHubProfileContact = {
  name: string;
  email: string;
  role: string;
  company: string;
  location: string;
  bio: string;
  skills: string[];
};

export function sanitizeStartupDomain(value: unknown): string | null {
  if (typeof value !== "string") return null;
  for (const candidate of value.split(",")) {
    const domain = sanitizeEmailDomain(candidate);
    if (domain) return domain;
  }
  return null;
}

export type GitHubIndiaSearch = { location: string; page: number; perPage: 100; query: string };

export function buildGitHubIndiaSearches(): GitHubIndiaSearch[] {
  const searches = [
    { location: "Bengaluru", query: "location:Bengaluru followers:>15" },
    { location: "Mumbai", query: "location:Mumbai followers:>15" },
    { location: "Delhi", query: "location:Delhi followers:>15" },
    { location: "Hyderabad", query: "location:Hyderabad followers:>15" },
    { location: "Pune", query: "location:Pune followers:>15" },
    { location: "Gurgaon", query: "location:Gurgaon followers:>10" },
    { location: "India", query: "location:India language:TypeScript followers:>20" },
    { location: "India", query: "location:India language:Python followers:>20" },
  ];
  return searches.flatMap(({ location, query }) => [1, 2, 3].map((page) => ({
    location,
    page,
    perPage: 100 as const,
    query,
  })));
}

export function deduplicateGitHubLogins(logins: readonly unknown[]): string[] {
  const unique = new Map<string, string>();
  for (const value of logins) {
    if (typeof value !== "string" || !/^[a-z\d-]{1,39}$/i.test(value)) continue;
    const key = value.toLowerCase();
    if (!unique.has(key)) unique.set(key, value);
  }
  return [...unique.values()];
}

export function normalizeIngestionEmail(value: string): string {
  const email = value.trim().toLowerCase();
  const separator = email.lastIndexOf("@");
  if (separator < 1) return email;
  const domain = sanitizeEmailDomain(email.slice(separator + 1));
  return domain ? `${email.slice(0, separator)}@${domain}` : email;
}

export function isIngestionPublicEmail(value: unknown): value is string {
  if (typeof value !== "string") return false;
  const email = value.trim().toLowerCase();
  if (email.length > 254 || !/^[^\s@]{1,64}@[a-z0-9.-]+\.[a-z]{2,}$/i.test(email)) return false;

  const domain = sanitizeEmailDomain(email.slice(email.lastIndexOf("@") + 1));
  if (!domain) return false;
  return domain !== "example.com"
    && !domain.endsWith(".example.com")
    && domain !== "users.noreply.github.com"
    && !domain.endsWith(".users.noreply.github.com");
}

function normalizedGitHubIdentity(value: string) {
  return value.normalize("NFKD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]/g, "");
}

export function extractGitHubIngestionEmails(profileValue: unknown, eventsValue: unknown, login: string): string[] {
  const profile = asRecord(profileValue);
  if (!profile) return [];

  const found = new Set<string>();
  const profileEmail = typeof profile.email === "string" ? profile.email.trim().toLowerCase() : "";
  if (isIngestionPublicEmail(profileEmail)) found.add(profileEmail);

  if (!Array.isArray(eventsValue)) return [...found];
  const profileName = cleanText(profile.name, 120);
  const profileIdentity = normalizedGitHubIdentity(profileName || login);
  const loginIdentity = normalizedGitHubIdentity(login);

  for (const eventValue of eventsValue) {
    const event = asRecord(eventValue);
    if (event?.type !== "PushEvent") continue;
    const payload = asRecord(event.payload);
    if (!Array.isArray(payload?.commits)) continue;

    for (const commitValue of payload.commits) {
      const author = asRecord(asRecord(commitValue)?.author);
      if (!author || !isIngestionPublicEmail(author.email)) continue;
      const authorName = cleanText(author.name, 120);
      const email = author.email.trim().toLowerCase();
      const localIdentity = normalizedGitHubIdentity(email.split("@")[0] ?? "");
      if ((authorName && normalizedGitHubIdentity(authorName) === profileIdentity)
        || localIdentity === profileIdentity
        || localIdentity === loginIdentity) {
        found.add(email);
      }
    }
  }

  return [...found];
}

export function interleaveIngestionContacts<T>(startupContacts: readonly T[], githubContacts: readonly T[], limit: number): T[] {
  const selected: T[] = [];
  let startupIndex = 0;
  let githubIndex = 0;

  while (selected.length < limit && (startupIndex < startupContacts.length || githubIndex < githubContacts.length)) {
    if (startupIndex < startupContacts.length) selected.push(startupContacts[startupIndex++]!);
    if (selected.length < limit && githubIndex < githubContacts.length) selected.push(githubContacts[githubIndex++]!);
  }

  return selected;
}

function cleanText(value: unknown, maxLength: number) {
  return typeof value === "string"
    ? value.replace(/[\u0000-\u001f\u007f<>]/g, " ").replace(/\s+/g, " ").trim().slice(0, maxLength)
    : "";
}

function asRecord(value: unknown): Record<string, unknown> | null {
  return value && typeof value === "object" && !Array.isArray(value)
    ? value as Record<string, unknown>
    : null;
}

export type IngestionMxRecord = { exchange: string; priority: number };

function normalizeMxRecord(record: IngestionMxRecord): IngestionMxRecord | null {
  const exchange = record.exchange.trim().toLowerCase().replace(/\.$/, "");
  if (!Number.isInteger(record.priority) || record.priority < 0 || !exchange || exchange.length > 253) return null;
  const labels = exchange.split(".");
  if (labels.length < 2 || labels.some((label) =>
    label.length < 1 || label.length > 63 || !/^[a-z0-9](?:[a-z0-9-]*[a-z0-9])?$/.test(label),
  )) return null;
  return { exchange, priority: record.priority };
}

export function parseGoogleMxRecords(payload: unknown): IngestionMxRecord[] {
  const answers = asRecord(payload)?.Answer;
  if (!Array.isArray(answers)) return [];

  const records: IngestionMxRecord[] = [];
  for (const answerValue of answers) {
    const answer = asRecord(answerValue);
    if (!answer || (answer.type !== undefined && Number(answer.type) !== 15) || typeof answer.data !== "string") continue;
    const match = answer.data.trim().match(/^(\d{1,5})\s+([^\s]+)$/);
    if (!match) continue;
    const record = normalizeMxRecord({ priority: Number(match[1]), exchange: match[2]! });
    if (record) records.push(record);
  }
  return records;
}

export async function resolveMxWithFallback(
  domain: string,
  resolveSystemMx: (domain: string) => Promise<readonly IngestionMxRecord[]>,
  fetcher: typeof fetch = fetch,
): Promise<IngestionMxRecord[]> {
  try {
    const systemRecords = (await resolveSystemMx(domain))
      .map(normalizeMxRecord)
      .filter((record): record is IngestionMxRecord => Boolean(record));
    if (systemRecords.length > 0) return systemRecords;
  } catch {
    // Continue with the independent DNS-over-HTTPS resolver.
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 2_500);
  try {
    const url = `https://dns.google/resolve?name=${encodeURIComponent(domain)}&type=MX`;
    const response = await fetcher(url, {
      headers: { Accept: "application/dns-json" },
      cache: "no-store",
      redirect: "error",
      signal: controller.signal,
    });
    if (!response.ok) {
      await response.body?.cancel();
      return [];
    }
    return parseGoogleMxRecords(await response.json());
  } catch {
    return [];
  } finally {
    clearTimeout(timeout);
  }
}

function stringList(value: unknown, limit = 12) {
  const values = Array.isArray(value) ? value : typeof value === "string" ? [value] : [];
  return [...new Set(values.map((item) => cleanText(item, 80)).filter(Boolean))].slice(0, limit);
}

function parseFounder(value: unknown): StartupPerson | null {
  const record = asRecord(value);
  const name = cleanText(typeof value === "string" ? value : record?.name ?? record?.full_name ?? record?.fullName, 120);
  if (!name || name.split(/\s+/).length < 2) return null;
  return {
    name,
    role: cleanText(record?.role ?? record?.title, 100) || "Founder",
    school: cleanText(record?.school ?? record?.education, 120),
  };
}

function extractFounders(record: Record<string, unknown>): StartupPerson[] {
  const raw = record.founders ?? record.founder_names ?? record.founder;
  const founders = (Array.isArray(raw) ? raw : raw ? [raw] : [])
    .map(parseFounder)
    .filter((person): person is StartupPerson => Boolean(person));
  return [...new Map(founders.map((person) => [person.name.toLowerCase(), person])).values()].slice(0, 8);
}

function collectYcFounderValues(value: unknown, founders: Map<string, StartupPerson>, depth = 0, founderList = false) {
  if (depth > 10 || !value || typeof value !== "object") return;
  if (Array.isArray(value)) {
    for (const item of value.slice(0, 30)) {
      if (founderList) {
        const founder = parseFounder(item);
        if (founder) founders.set(founder.name.toLowerCase(), { ...founder, role: "Founder" });
      } else if (item && typeof item === "object") {
        collectYcFounderValues(item, founders, depth + 1);
      }
    }
    return;
  }

  for (const [key, nested] of Object.entries(value)) {
    if (/^(?:active[_ -]?)?founders?$/i.test(key)) {
      collectYcFounderValues(nested, founders, depth + 1, true);
    } else if (nested && typeof nested === "object") {
      collectYcFounderValues(nested, founders, depth + 1);
    }
  }
}

function stripHtml(value: string) {
  return value
    .replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, " ")
    .replace(/<style\b[^>]*>[\s\S]*?<\/style>/gi, " ")
    .replace(/<[^>]*>/g, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;/gi, "'")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&nbsp;/gi, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export function extractYcFounderNames(html: string): StartupPerson[] {
  const founders = new Map<string, StartupPerson>();

  for (const match of html.matchAll(/<script\b[^>]*>([\s\S]*?)<\/script>/gi)) {
    const script = match[1]?.trim();
    if (!script || script.length > 1_000_000) continue;
    try {
      collectYcFounderValues(JSON.parse(script) as unknown, founders);
    } catch {
      // Some scripts contain executable code rather than standalone JSON.
    }
  }

  const heading = /active founders?/i.exec(html);
  if (heading?.index !== undefined) {
    const sectionStart = heading.index + heading[0].length;
    const rest = html.slice(sectionStart);
    const nextHeading = /<h[1-6]\b/i.exec(rest);
    const section = rest.slice(0, nextHeading?.index ?? 30_000);
    for (const match of section.matchAll(/<a\b[^>]*href=["'][^"']*\/people\/[^"']*["'][^>]*>([\s\S]*?)<\/a>/gi)) {
      const name = stripHtml(match[1] ?? "");
      const founder = parseFounder(name);
      if (founder) founders.set(founder.name.toLowerCase(), { ...founder, role: "Founder" });
    }
  }

  return [...founders.values()].slice(0, 8);
}

function normalizeYcSlug(value: unknown): string | undefined {
  if (typeof value !== "string") return undefined;
  const trimmed = value.trim();
  const fromUrl = trimmed.match(/(?:^|\/)companies\/([a-z0-9-]+)(?:\/|$|[?#])/i)?.[1];
  const slug = (fromUrl ?? trimmed).toLowerCase();
  return /^[a-z0-9](?:[a-z0-9-]{0,118}[a-z0-9])?$/.test(slug) ? slug : undefined;
}

function isIndiaRegion(value: unknown) {
  const regions = Array.isArray(value) ? value : typeof value === "string" ? [value] : [];
  return regions.some((region) => typeof region === "string" && /\bindia\b/i.test(region));
}

function toStartupTarget(value: unknown, onInvalidDomain?: (domain: unknown) => void): IndianStartupTarget | null {
  const record = asRecord(value);
  if (!record || !isIndiaRegion(record.regions ?? record.region)) return null;

  const company = cleanText(record.name ?? record.company_name, 180);
  if (!company) return null;
  const rawDomain = record.website ?? record.website_url ?? record.domain;
  const domain = sanitizeStartupDomain(rawDomain);
  if (!domain) {
    onInvalidDomain?.(rawDomain);
    return null;
  }

  const industries = stringList(record.industries);
  const tags = stringList([...(Array.isArray(record.tags) ? record.tags : []), ...industries], 12);
  const industry = cleanText(record.industry ?? industries[0] ?? record.subindustry, 120) || "Technology";
  const location = cleanText(record.all_locations ?? record.location ?? record.city, 180) || "India";
  const ycSlug = normalizeYcSlug(record.slug ?? record.yc_slug ?? record.company_url ?? record.url);

  return {
    company,
    domain,
    location,
    industry,
    tags,
    founders: extractFounders(record),
    ...(ycSlug ? { ycSlug } : {}),
    source: "Y Combinator directory",
  };
}

export function normalizeYcCompanies(payload: unknown, onInvalidDomain?: (domain: unknown) => void): IndianStartupTarget[] {
  const root = asRecord(payload);
  const values = Array.isArray(payload)
    ? payload
    : Array.isArray(root?.companies)
      ? root.companies
      : Array.isArray(root?.hits)
        ? root.hits
        : [];
  const unique = new Map<string, IndianStartupTarget>();

  for (const value of values) {
    const target = toStartupTarget(value, onInvalidDomain);
    if (!target) continue;
    const existing = unique.get(target.domain);
    if (!existing) {
      unique.set(target.domain, target);
      continue;
    }

    unique.set(target.domain, {
      ...existing,
      ycSlug: existing.ycSlug ?? target.ycSlug,
      founders: [...new Map([...existing.founders, ...target.founders].map((person) => [person.name.toLowerCase(), person])).values()].slice(0, 8),
      tags: [...new Set([...existing.tags, ...target.tags])].slice(0, 12),
    });
  }

  return [...unique.values()];
}

export function mergeStartupTargets(...groups: IndianStartupTarget[][]): IndianStartupTarget[] {
  const unique = new Map<string, IndianStartupTarget>();
  for (const target of groups.flat()) {
    const existing = unique.get(target.domain);
    if (!existing) {
      unique.set(target.domain, target);
      continue;
    }

    const preferred = existing.source === "Curated Indian startup" ? existing : target;
    unique.set(target.domain, {
      ...preferred,
      ycSlug: preferred.ycSlug ?? existing.ycSlug ?? target.ycSlug,
      founders: [...new Map([...existing.founders, ...target.founders].map((person) => [person.name.toLowerCase(), person])).values()].slice(0, 8),
      tags: [...new Set([...existing.tags, ...target.tags])].slice(0, 12),
    });
  }
  return [...unique.values()];
}

export function parseIngestLimit(args: readonly string[]): number {
  const limitArgs = args.filter((arg) => arg === "--limit" || arg.startsWith("--limit="));
  if (limitArgs.length > 1) throw new Error("Use --limit once, for example --limit=100.");
  if (args.includes("--help") || args.includes("-h")) return 100;
  if (limitArgs.length === 0) return 100;

  const index = args.indexOf(limitArgs[0]!);
  const raw = limitArgs[0]!.includes("=") ? limitArgs[0]!.split("=", 2)[1] : args[index + 1];
  const limit = Number(raw);
  if (!Number.isSafeInteger(limit) || limit < 1 || limit > 100_000) {
    throw new Error("--limit must be a whole number from 1 to 100000.");
  }
  return limit;
}

function inferGitHubRole(bio: string) {
  if (/\b(?:recruiter|talent acquisition|technical recruiting)\b/i.test(bio)) return "Recruiter";
  if (/\b(?:chief technology officer|cto)\b/i.test(bio)) return "CTO";
  if (/\b(?:founder|co-founder|cofounder)\b/i.test(bio)) return "Founder";
  if (/\b(?:vp of engineering|engineering lead|head of engineering)\b/i.test(bio)) return "Engineering Lead";
  if (/\b(?:software|full[- ]stack|backend|front[- ]end|platform|site reliability|devops) engineer\b/i.test(bio)) return "Software Engineer";
  return "";
}

function isIndiaGitHubLocation(location: string) {
  return /\b(?:india|bengaluru|bangalore|mumbai|delhi|hyderabad|chennai|pune|gurugram|gurgaon|noida|kolkata)\b/i.test(location);
}

function inferGitHubSkills(bio: string) {
  const skillPatterns: Array<[string, RegExp]> = [
    ["TypeScript", /\btypescript\b/i],
    ["JavaScript", /\bjavascript\b/i],
    ["React", /\breact(?:\.js)?\b/i],
    ["Node.js", /\bnode(?:\.js)?\b/i],
    ["Python", /\bpython\b/i],
    ["Java", /\bjava\b/i],
    ["Go", /\bgolang\b|\bgo developer\b/i],
    ["Rust", /\brust\b/i],
    ["AWS", /\baws\b|amazon web services/i],
    ["Azure", /\bazure\b/i],
    ["Google Cloud", /\b(?:gcp|google cloud)\b/i],
    ["Kubernetes", /\bkubernetes\b|\bk8s\b/i],
    ["Docker", /\bdocker\b/i],
    ["AI", /\bartificial intelligence\b|\bai\b/i],
    ["Machine Learning", /\bmachine learning\b|\bml engineer\b/i],
    ["Software", /\bsoftware\b/i],
    ["Open Source", /\bopen[- ]source\b/i],
    ["Fintech", /\bfintech\b|financial technology/i],
  ];
  return skillPatterns.filter(([, pattern]) => pattern.test(bio)).map(([skill]) => skill).slice(0, 12);
}

export function normalizeGitHubProfileContact(profileValue: unknown, emailValue: string): GitHubProfileContact | null {
  const profile = asRecord(profileValue);
  if (!profile) return null;
  const name = cleanText(profile.name, 120);
  const company = cleanText(profile.company, 160).replace(/^@/, "") || "Not listed";
  const location = cleanText(profile.location, 160);
  const bio = cleanText(profile.bio, 500);
  const role = inferGitHubRole(bio) || "GitHub Contributor";
  const email = cleanText(emailValue, 254).toLowerCase();
  if (!name || name.split(/\s+/).length < 2 || !isIndiaGitHubLocation(location) || !email.includes("@")) {
    return null;
  }
  return { name, email, role, company, location, bio, skills: inferGitHubSkills(bio) };
}