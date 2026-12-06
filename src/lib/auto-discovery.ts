import { generateEmailCandidates, sanitizeEmailDomain } from "@/lib/email-discovery";

export type AutoDiscoveryTarget = {
  company: string;
  domain: string;
  industry: string;
  leaderName: string;
  leaderRole: string;
};

export type AutoDiscoveredContact = {
  name: string;
  email: string;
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
};

type CompanyPage = { html: string };
export type AutoDiscoveryLeader = { name: string; role: string; email?: string; location?: string };

const EMAIL_PATTERN = /[a-z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-z0-9](?:[a-z0-9.-]*[a-z0-9])?\.[a-z]{2,}/gi;
const LEADERSHIP_TITLE = /\b(?:co[- ]?founder|founder|chief\s+(?:executive|technology|technical|financial|operating|product|marketing|people|revenue|information|investment|strategy|legal)\s+officer|ceo|cto|cfo|coo|cpo|cmo|cio|president|managing director|executive director|vice president(?:\s+of\s+[a-z][a-z &/-]{1,35})?|vp(?:\s+of\s+[a-z][a-z &/-]{1,35})?|director|head of\s+[a-z][a-z &/-]{1,35}|partner|principal)\b/i;
const GENERIC_EMAIL_PARTS = new Set([
  "abuse", "admin", "careers", "contact", "enquiries", "hello", "help", "hr", "info", "jobs", "legal",
  "marketing", "no-reply", "noreply", "office", "press", "privacy", "recruiting", "sales", "security",
  "support", "team", "webmaster",
]);

function cleanText(value: unknown, maxLength: number) {
  return typeof value === "string"
    ? value.replace(/[\u0000-\u001f\u007f<>]/g, " ").replace(/\s+/g, " ").trim().slice(0, maxLength)
    : "";
}

export function normalizeGitHubKeyword(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const keyword = value.trim().replace(/\s+/g, " ");
  return keyword.length >= 2 && keyword.length <= 70 && /^[\p{L}\p{N}][\p{L}\p{N} .+#-]*$/u.test(keyword)
    ? keyword
    : null;
}

export function isPublicProfessionalEmail(value: unknown, allowedDomain?: string) {
  if (typeof value !== "string") return false;
  const email = value.trim().toLowerCase();
  if (email.length > 254 || !/^[^\s@]{1,64}@[a-z0-9.-]+\.[a-z]{2,}$/i.test(email)) return false;

  const [localPart, emailDomain] = email.split("@");
  if (!localPart || !emailDomain || GENERIC_EMAIL_PARTS.has(localPart.replace(/[._+-].*$/, ""))) return false;
  if (/^(?:no[._-]?reply|noreply|mailer[._-]?daemon)(?:[._+-]|$)/i.test(localPart)) return false;

  if (allowedDomain) {
    const domain = sanitizeEmailDomain(allowedDomain);
    if (!domain || !(emailDomain === domain || emailDomain.endsWith(`.${domain}`))) return false;
  }

  return true;
}

export function isPublicGitHubEmail(value: unknown) {
  if (!isPublicProfessionalEmail(value) || typeof value !== "string") return false;
  return !value.trim().toLowerCase().endsWith("@users.noreply.github.com");
}

function normalizedIdentity(value: string) {
  return value.normalize("NFKD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]/g, "");
}

export function extractGitHubCommitEmails(events: unknown, user: { name?: string | null; login: string }) {
  if (!Array.isArray(events)) return [];
  const identity = normalizedIdentity(user.name || user.login);
  const login = normalizedIdentity(user.login);
  const found = new Set<string>();

  for (const event of events) {
    if (!event || typeof event !== "object") continue;
    const record = event as Record<string, unknown>;
    if (record.type !== "PushEvent" || !record.payload || typeof record.payload !== "object") continue;
    const payload = record.payload as Record<string, unknown>;
    if (!Array.isArray(payload.commits)) continue;

    for (const commit of payload.commits) {
      if (!commit || typeof commit !== "object") continue;
      const author = (commit as Record<string, unknown>).author;
      if (!author || typeof author !== "object") continue;
      const authorRecord = author as Record<string, unknown>;
      const name = cleanText(authorRecord.name, 120);
      const email = isPublicGitHubEmail(authorRecord.email) ? String(authorRecord.email).trim().toLowerCase() : "";
      const localPart = email.split("@")[0] ?? "";
      if (email && ((name && normalizedIdentity(name) === identity) || normalizedIdentity(localPart) === identity || normalizedIdentity(localPart) === login)) {
        found.add(email);
      }
    }
  }

  return [...found];
}

function decodeHtml(value: string) {
  return value
    .replace(/&commat;|&#64;|&#x40;/gi, "@")
    .replace(/&period;|&#46;|&#x2e;/gi, ".")
    .replace(/&amp;/gi, "&")
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;/gi, "'")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">");
}

function htmlToText(value: string) {
  return decodeHtml(value
    .replace(/<(script|style|noscript)\b[^>]*>[\s\S]*?<\/\1>/gi, " ")
    .replace(/<\/(?:address|article|div|h[1-6]|li|p|section|tr)>/gi, "\n")
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<[^>]+>/g, " "))
    .replace(/[\t\r ]+/g, " ")
    .replace(/\n\s+/g, "\n")
    .trim();
}

function personName(value: unknown) {
  const name = cleanText(value, 120);
  const words = name.split(/\s+/).filter(Boolean);
  return words.length >= 2 && words.length <= 5 && !/^(?:about|contact|leadership|our team|the team)\b/i.test(name)
    ? name
    : "";
}

function jsonLdPeople(html: string): AutoDiscoveryLeader[] {
  const people: AutoDiscoveryLeader[] = [];
  const scripts = html.matchAll(/<script\b[^>]*type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi);

  function visit(value: unknown, depth: number) {
    if (depth > 8 || !value || typeof value !== "object") return;
    if (Array.isArray(value)) {
      value.slice(0, 100).forEach((item) => visit(item, depth + 1));
      return;
    }

    const record = value as Record<string, unknown>;
    const types = Array.isArray(record["@type"]) ? record["@type"] : [record["@type"]];
    if (types.some((type) => typeof type === "string" && type.toLowerCase() === "person")) {
      const address = record.address && typeof record.address === "object"
        ? record.address as Record<string, unknown>
        : {};
      const email = typeof record.email === "string" ? record.email.replace(/^mailto:/i, "").split("?")[0] : "";
      const name = personName(record.name);
      const role = cleanText(record.jobTitle, 160);
      if (name && role && LEADERSHIP_TITLE.test(role)) {
        people.push({
          name,
          role,
          ...(email ? { email: email.toLowerCase() } : {}),
          location: cleanText(address.addressLocality, 120),
        });
      }
    }

    Object.values(record).slice(0, 100).forEach((item) => visit(item, depth + 1));
  }

  for (const match of scripts) {
    try {
      visit(JSON.parse(match[1] ?? ""), 0);
    } catch {
      // Ignore malformed public structured data and continue with visible page text.
    }
  }

  return people;
}

function leadershipMentions(text: string): AutoDiscoveryLeader[] {
  const mentions: AutoDiscoveryLeader[] = [];
  const capitalizedName = /[\p{Lu}][\p{L}\p{M}'’.-]*(?:\s+[\p{Lu}][\p{L}\p{M}'’.-]*){1,4}/gu;

  for (const line of text.split(/[\n|•]+/).slice(0, 2_000)) {
    const title = LEADERSHIP_TITLE.exec(line);
    if (!title) continue;

    const before = [...line.slice(0, title.index).matchAll(capitalizedName)].map((match) => match[0]);
    const after = [...line.slice(title.index + title[0].length).matchAll(capitalizedName)].map((match) => match[0]);
    const name = personName(before.at(-1) ?? after[0]);
    if (name) mentions.push({ name, role: cleanText(title[0], 160) });
  }

  return mentions;
}

export function extractCompanyLeaders(pages: CompanyPage[]): AutoDiscoveryLeader[] {
  const leaders = new Map<string, AutoDiscoveryLeader>();
  for (const { html } of pages) {
    for (const leader of [...jsonLdPeople(html), ...leadershipMentions(htmlToText(html))]) {
      const key = normalizedName(leader.name);
      if (key && !leaders.has(key)) leaders.set(key, leader);
    }
  }
  return [...leaders.values()];
}

function normalizedName(value: string) {
  return value.normalize("NFKD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]/g, "");
}

function contactFromLeader(leader: AutoDiscoveryLeader, email: string, target: AutoDiscoveryTarget): AutoDiscoveredContact {
  return {
    name: leader.name,
    email: email.toLowerCase(),
    role: cleanText(leader.role, 160),
    company: cleanText(target.company, 200),
    location: cleanText(leader.location, 200),
    school: "",
    interests: [],
    tags: ["Auto-discovered", "Company website"],
    skills: [],
    industry: cleanText(target.industry, 120) || null,
    source: "Website",
    mxValid: true,
  };
}

export function createMxPatternContacts(target: AutoDiscoveryTarget): AutoDiscoveredContact[] {
  const domain = sanitizeEmailDomain(target.domain);
  const nameParts = cleanText(target.leaderName, 120).split(/\s+/).filter(Boolean);
  if (!domain || nameParts.length < 2 || !cleanText(target.leaderRole, 160)) return [];

  const [firstName, ...lastNames] = nameParts;
  const lastName = lastNames.join(" ");
  return generateEmailCandidates(firstName!, lastName, domain).map(({ email }) => ({
    name: cleanText(target.leaderName, 120),
    email,
    role: cleanText(target.leaderRole, 160),
    company: cleanText(target.company, 200),
    location: "",
    school: "",
    interests: [],
    tags: ["Auto-discovered", "MX pattern · verify address before outreach"],
    skills: [],
    industry: cleanText(target.industry, 120) || null,
    source: "MX Pattern (Verified Domain)",
    mxValid: true,
  }));
}

export function selectMxPatternContact(
  candidates: readonly AutoDiscoveredContact[],
  gravatarVerifiedEmails: ReadonlySet<string>,
) {
  return candidates.find((candidate) => gravatarVerifiedEmails.has(candidate.email.toLowerCase())) ?? candidates[0] ?? null;
}

export function extractCompanyContacts(pages: CompanyPage[], target: AutoDiscoveryTarget): AutoDiscoveredContact[] {
  const domain = sanitizeEmailDomain(target.domain);
  if (!domain) return [];

  const discovered = new Map<string, AutoDiscoveredContact>();
  for (const { html } of pages) {
    const people = jsonLdPeople(html);
    const text = htmlToText(html);
    const visibleLeaders = leadershipMentions(text);
    const allLeaders = [...people, ...visibleLeaders];
    const emails = new Set<string>();

    for (const match of html.matchAll(EMAIL_PATTERN)) {
      const email = match[0].toLowerCase().replace(/[.,;:!?)}\]]+$/, "");
      if (isPublicProfessionalEmail(email, domain)) emails.add(email);
    }

    for (const email of emails) {
      const localPart = email.split("@")[0] ?? "";
      const directPerson = people.find((person) => person.email?.toLowerCase() === email);
      const nameMatchedPerson = allLeaders.find((person) => normalizedName(person.name) === normalizedName(localPart));
      let contextLeader: AutoDiscoveryLeader | undefined;

      if (!directPerson && !nameMatchedPerson) {
        const index = html.toLowerCase().indexOf(email);
        const before = htmlToText(html.slice(Math.max(0, index - 350), index));
        const after = htmlToText(html.slice(index + email.length, index + email.length + 350));
        contextLeader = leadershipMentions(before).at(-1) ?? leadershipMentions(after)[0];
      }

      const leader = directPerson ?? nameMatchedPerson ?? contextLeader;
      if (!leader || !personName(leader.name) || !leader.role || !LEADERSHIP_TITLE.test(leader.role)) continue;
      discovered.set(email, contactFromLeader(leader, email, target));
    }
  }

  return [...discovered.values()];
}

export function normalizeDiscoveredContactEmail(value: unknown) {
  return isPublicProfessionalEmail(value) ? (value as string).trim().toLowerCase() : null;
}