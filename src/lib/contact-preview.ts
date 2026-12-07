export type ContactPreviewSource = {
  name: string;
  email: string;
  role: string;
  company: string;
  location: string;
  school: string;
  interests: string[];
  tags: string[];
};

export type ContactPreviewCard = Omit<ContactPreviewSource, "email" | "interests" | "tags"> & {
  initials: string;
  maskedEmail: string;
  signals: string[];
};

export type GlobalDirectoryContactSource = {
  id: string;
  name: string;
  role: string;
  company: string;
  location: string;
  industry: string | null;
  skills: string[];
  email: string;
  mxValid: boolean | null;
};

export type GlobalDirectoryContactPreview = Omit<GlobalDirectoryContactSource, "email"> & {
  initials: string;
  maskedEmail: string;
};

const consumerEmailDomains = new Set([
  "gmail.com", "gmail.co.in", "googlemail.com", "yahoo.com", "yahoo.co.in", "outlook.com", "hotmail.com",
  "live.com", "icloud.com", "me.com", "proton.me", "protonmail.com", "aol.com", "gmx.com",
]);

const canonicalDisplayWords: Record<string, string> = {
  ai: "AI", api: "API", b2b: "B2B", b2c: "B2C", bit: "BIT", bits: "BITS", ceo: "CEO", cfo: "CFO", cto: "CTO",
  cred: "CRED", github: "GitHub", hr: "HR", iiit: "IIIT", iim: "IIM", iisc: "IISc", isb: "ISB", iit: "IIT", mba: "MBA",
  ml: "ML", nit: "NIT", "next.js": "Next.js", tcs: "TCS", vp: "VP", yc: "YC",
};

const lowSignalValues = new Set(["", "-", "n/a", "na", "none", "not listed", "unknown", "unspecified"]);
const lowSignalIndianDirectoryRole = /^(?:github contributor|public profile|member)$/i;
const lowSignalIndianDirectoryCompany = /^(?:github|not listed|unknown|unspecified|independent)$/i;
const excludedDirectoryTerms = /investor|venture capital|private equity|investment banking|investment director/i;
const indianLocationTerms = /\b(?:india|bengaluru|bangalore|mumbai|delhi|new delhi|gurgaon|gurugram|hyderabad|pune|chennai|kolkata|noida|ahmedabad|jaipur|kochi|cochin|chandigarh|indore|bhopal|lucknow|surat|nagpur|thiruvananthapuram|trivandrum|visakhapatnam|vizag)\b/i;

export function isConsumerEmailAddress(email: string) {
  const parts = email.trim().toLowerCase().split("@");
  const domain = parts[parts.length - 1];
  return domain ? consumerEmailDomains.has(domain) : false;
}

export function formatContactDisplayText(value: string) {
  const normalized = value.normalize("NFKC").trim().replace(/\s+/g, " ");
  return normalized.replace(/[A-Za-z0-9][A-Za-z0-9'.-]*/g, (word) => {
    const canonical = canonicalDisplayWords[word.toLowerCase()];
    if (canonical) return canonical;
    const chars = Array.from(word.toLowerCase());
    chars[0] = chars[0]?.toUpperCase() ?? "";
    return chars.join("");
  });
}

export function getContactMonogram(name: string) {
  return name
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0].toUpperCase())
    .join("");
}

export function maskContactEmail(email: string) {
  if (isConsumerEmailAddress(email)) {
    return "Email locked";
  }

  const separator = email.lastIndexOf("@");
  const localPart = email.slice(0, separator);
  const domain = email.slice(separator + 1);

  if (separator <= 0 || !domain) {
    return "Email locked";
  }

  return `${localPart[0]}***@${domain}`;
}

function normalizedIdentity(value: string) {
  return value.normalize("NFKC").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
}

function isIndianDirectoryContact(contact: GlobalDirectoryContactSource) {
  const name = normalizedIdentity(contact.name);
  const company = normalizedIdentity(contact.company);
  const role = contact.role.trim();
  const location = contact.location.trim();

  return name.length >= 3
    && !lowSignalValues.has(name)
    && company.length >= 2
    && !lowSignalValues.has(company)
    && !lowSignalIndianDirectoryCompany.test(contact.company.trim())
    && role.length >= 3
    && !lowSignalValues.has(normalizedIdentity(role))
    && !lowSignalIndianDirectoryRole.test(role)
    && !excludedDirectoryTerms.test(`${role} ${contact.company}`)
    && location.length > 0
    && indianLocationTerms.test(location);
}

function globalPreviewQuality(contact: GlobalDirectoryContactSource) {
  return (contact.mxValid ? 4 : 0)
    + (contact.industry?.trim() ? 2 : 0)
    + Math.min(contact.skills.length, 2)
    + (contact.role.trim().length > 8 ? 1 : 0);
}

export function buildGlobalDirectoryPreviews(contacts: readonly GlobalDirectoryContactSource[], limit = 8): GlobalDirectoryContactPreview[] {
  const maxPreviews = Math.max(0, Math.min(8, limit));
  if (maxPreviews === 0) return [];

  const seenEmails = new Set<string>();
  const seenPeople = new Set<string>();
  const previews: GlobalDirectoryContactPreview[] = [];

  const rankedContacts = [...contacts]
    .filter(isIndianDirectoryContact)
    .filter(({ email }) => {
      const normalizedEmail = email.trim().toLowerCase();
      return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail)
        && !normalizedEmail.endsWith("@example.com")
        && !isConsumerEmailAddress(normalizedEmail);
    })
    .sort((left, right) => globalPreviewQuality(right) - globalPreviewQuality(left));

  for (const { email, ...contact } of rankedContacts) {
    const normalizedEmail = email.trim().toLowerCase();
    const person = normalizedIdentity(contact.name);
    if (!normalizedEmail || seenEmails.has(normalizedEmail) || seenPeople.has(person)) continue;

    seenEmails.add(normalizedEmail);
    seenPeople.add(person);
    previews.push({
      ...contact,
      name: formatContactDisplayText(contact.name),
      role: formatContactDisplayText(contact.role),
      company: formatContactDisplayText(contact.company),
      location: formatContactDisplayText(contact.location),
      industry: contact.industry ? formatContactDisplayText(contact.industry) : null,
      skills: contact.skills.map(formatContactDisplayText),
      initials: getContactMonogram(formatContactDisplayText(contact.name)),
      maskedEmail: maskContactEmail(normalizedEmail),
    });
    if (previews.length >= maxPreviews) break;
  }

  return previews;
}

function toPreviewCard(contact: ContactPreviewSource): ContactPreviewCard {
  const signals = [...new Set([
    contact.school,
    ...contact.tags.slice(0, 1),
    ...contact.interests.slice(0, 1),
  ].filter((signal) => signal.trim()))].slice(0, 3);

  return {
    name: formatContactDisplayText(contact.name),
    role: formatContactDisplayText(contact.role),
    company: formatContactDisplayText(contact.company),
    location: formatContactDisplayText(contact.location),
    school: formatContactDisplayText(contact.school),
    initials: getContactMonogram(contact.name),
    maskedEmail: maskContactEmail(contact.email),
    signals,
  };
}

export function buildContactPreviewRows(contacts: ContactPreviewSource[]) {
  const uniqueContacts = [...new Map(contacts.map((contact) => [contact.email.trim().toLowerCase() || normalizedIdentity(contact.name), contact])).values()]
    .filter((contact) => /\bindia\b/i.test(contact.location))
    .filter((contact) => !lowSignalValues.has(normalizedIdentity(contact.company)) && !lowSignalValues.has(normalizedIdentity(contact.role)))
    .filter((contact) => !lowSignalIndianDirectoryRole.test(contact.role.trim()))
    .filter((contact) => !/investor|venture capital|private equity|investment banking|investment director/i.test([contact.role, contact.company, ...contact.tags].join(" ")));
  const usedEmails = new Set<string>();
  const usedPeople = new Set<string>();
  const take = (candidates: ContactPreviewSource[], limit: number) => {
    const selected: ContactPreviewSource[] = [];
    if (limit <= 0) return selected;

    for (const contact of candidates) {
      const email = contact.email.trim().toLowerCase();
      const person = normalizedIdentity(contact.name);
      if (usedEmails.has(email) || usedPeople.has(person)) continue;
      usedEmails.add(email);
      usedPeople.add(person);
      selected.push(contact);
      if (selected.length === limit) break;
    }
    return selected;
  };

  const recruiters = uniqueContacts.filter((contact) => /recruit/i.test(contact.role));
  const founders = uniqueContacts.filter((contact) => /founder/i.test(contact.role));
  const technologyLeaders = uniqueContacts.filter((contact) => /chief technology officer|\bcto\b/i.test(contact.role));
  const directors = uniqueContacts.filter((contact) => /director/i.test(contact.role));

  const rowOneContacts = [...take(recruiters, 1), ...take(founders, 1), ...take(directors, 2)];
  rowOneContacts.push(...take(uniqueContacts, Math.max(0, 4 - rowOneContacts.length)));
  const rowTwoContacts = [...take(technologyLeaders, 1), ...take(directors, 3)];
  rowTwoContacts.push(...take(uniqueContacts, Math.max(0, 4 - rowTwoContacts.length)));

  return [rowOneContacts.map(toPreviewCard), rowTwoContacts.map(toPreviewCard)] as const;
}