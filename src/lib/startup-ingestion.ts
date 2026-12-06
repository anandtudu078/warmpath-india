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
  source: "Y Combinator directory" | "Curated Indian startup";
};

export type GitHubProfileContact = {
  name: string;
  email: string;
  role: string;
  company: string;
  location: string;
};

export function normalizeIngestionEmail(value: string): string {
  const email = value.trim().toLowerCase();
  const separator = email.lastIndexOf("@");
  if (separator < 1) return email;
  const domain = sanitizeEmailDomain(email.slice(separator + 1));
  return domain ? `${email.slice(0, separator)}@${domain}` : email;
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

function stringList(value: unknown, limit = 12) {
  const values = Array.isArray(value) ? value : typeof value === "string" ? [value] : [];
  return [...new Set(values.map((item) => cleanText(item, 80)).filter(Boolean))].slice(0, limit);
}

function parseFounder(value: unknown): StartupPerson | null {
  const record = asRecord(value);
  const name = cleanText(typeof value === "string" ? value : record?.name ?? record?.full_name, 120);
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

function isIndiaRegion(value: unknown) {
  const regions = Array.isArray(value) ? value : typeof value === "string" ? [value] : [];
  return regions.some((region) => typeof region === "string" && /\bindia\b/i.test(region));
}

function toStartupTarget(value: unknown): IndianStartupTarget | null {
  const record = asRecord(value);
  if (!record || !isIndiaRegion(record.regions ?? record.region)) return null;

  const company = cleanText(record.name ?? record.company_name, 180);
  const domain = sanitizeEmailDomain(record.website ?? record.website_url ?? record.domain);
  if (!company || !domain) return null;

  const industries = stringList(record.industries);
  const tags = stringList([...(Array.isArray(record.tags) ? record.tags : []), ...industries], 12);
  const industry = cleanText(record.industry ?? industries[0] ?? record.subindustry, 120) || "Technology";
  const location = cleanText(record.all_locations ?? record.location ?? record.city, 180) || "India";

  return {
    company,
    domain,
    location,
    industry,
    tags,
    founders: extractFounders(record),
    source: "Y Combinator directory",
  };
}

export function normalizeYcCompanies(payload: unknown): IndianStartupTarget[] {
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
    const target = toStartupTarget(value);
    if (!target) continue;
    const existing = unique.get(target.domain);
    if (!existing) {
      unique.set(target.domain, target);
      continue;
    }

    unique.set(target.domain, {
      ...existing,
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

export function normalizeGitHubProfileContact(profileValue: unknown, emailValue: string): GitHubProfileContact | null {
  const profile = asRecord(profileValue);
  if (!profile) return null;
  const name = cleanText(profile.name, 120);
  const company = cleanText(profile.company, 160).replace(/^@/, "");
  const location = cleanText(profile.location, 160);
  const bio = cleanText(profile.bio, 500);
  const role = inferGitHubRole(bio);
  const email = cleanText(emailValue, 254).toLowerCase();
  if (!name || name.split(/\s+/).length < 2 || !company || !role || !/\bindia\b/i.test(location) || !email.includes("@")) {
    return null;
  }
  return { name, email, role, company, location };
}