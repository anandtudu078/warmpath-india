import { parseProfileTraits, type ProfileTraits } from "./profile-traits";

const skillKeywords = [
  "TypeScript", "JavaScript", "Next.js", "React", "Node.js", "Python", "Java", "C++", "C#", "Go", "Rust",
  "SQL", "PostgreSQL", "MySQL", "MongoDB", "Redis", "AWS", "Azure", "Google Cloud", "Docker", "Kubernetes",
  "Machine Learning", "TensorFlow", "PyTorch", "Data Analysis", "Product Management", "Financial Modeling",
];

const industryKeywords = [
  { label: "Fintech", pattern: /\bfintech\b|\bfinancial technology\b|\bpayments?\b/i },
  { label: "SaaS", pattern: /\bsaas\b|\bsoftware as a service\b/i },
  { label: "AI", pattern: /\bai\b|\bartificial intelligence\b|\bmachine learning\b/i },
  { label: "Developer Tools", pattern: /\bdeveloper tools?\b|\bdevtools?\b/i },
  { label: "E-commerce", pattern: /\be-?commerce\b|\bonline retail\b/i },
  { label: "Healthcare", pattern: /\bhealth(?:care|tech)\b|\bmedical\b/i },
  { label: "Education", pattern: /\bed(?:tech|ucation)\b/i },
  { label: "Climate Tech", pattern: /\bclimate tech\b|\bclean ?tech\b|\bsustainab(?:ility|le)\b/i },
  { label: "Cybersecurity", pattern: /\bcyber ?security\b|\binfosec\b/i },
  { label: "Enterprise Software", pattern: /\benterprise software\b|\bb2b software\b/i },
  { label: "Consumer Technology", pattern: /\bconsumer (?:tech|technology)\b/i },
];

const roleKeywords = [
  { label: "Software Engineer", pattern: /\bsoftware engineer(?:ing)?\b|\bfull[- ]stack developer\b|\bfrontend developer\b|\bbackend developer\b/i },
  { label: "Engineering Manager", pattern: /\bengineering manager\b|\bsoftware development manager\b/i },
  { label: "Founder", pattern: /\bco[- ]?founder\b|\bfounder\b|\bentrepreneur\b/i },
  { label: "CTO", pattern: /\bchief technology officer\b|\bcto\b/i },
  { label: "Product Manager", pattern: /\bproduct manager\b|\bproduct lead\b/i },
  { label: "Data Scientist", pattern: /\bdata scientist\b|\bdata science\b/i },
  { label: "Recruiter", pattern: /\brecruiter\b|\btalent acquisition\b/i },
  { label: "Product Designer", pattern: /\bproduct designer\b|\bux designer\b|\bui designer\b/i },
  { label: "Financial Analyst", pattern: /\bfinancial analyst\b|\binvestment analyst\b/i },
  { label: "Consultant", pattern: /\bconsultant\b|\bconsulting\b/i },
];

const cities = [
  { label: "Bengaluru", pattern: /\b(?:bengaluru|bangalore)\b/i },
  { label: "Mumbai", pattern: /\b(?:mumbai|bombay)\b/i },
  { label: "Delhi", pattern: /\b(?:new delhi|delhi)\b/i },
  { label: "Gurugram", pattern: /\b(?:gurugram|gurgaon)\b/i },
  { label: "Hyderabad", pattern: /\bhyderabad\b/i },
  { label: "Pune", pattern: /\bpune\b/i },
  { label: "Chennai", pattern: /\bchennai\b/i },
  { label: "Kolkata", pattern: /\bkolkata\b/i },
  { label: "Noida", pattern: /\bnoida\b/i },
  { label: "San Francisco", pattern: /\bsan francisco\b/i },
  { label: "New York", pattern: /\bnew york\b/i },
  { label: "London", pattern: /\blondon\b/i },
  { label: "Singapore", pattern: /\bsingapore\b/i },
];

const knownCompanies = [
  "Razorpay", "Groww", "Zerodha", "CRED", "Postman", "BrowserStack", "Flipkart", "Amazon", "Google", "Microsoft",
  "Infosys", "TCS", "Wipro", "Freshworks", "Swiggy", "PhonePe", "Paytm", "Meesho", "Atlassian", "Stripe",
];

const institutionPatterns = [
  /\bBirsa Institute of Technology(?:\s*,\s*Sindri)?\b/i,
  /\b(?:IIT|NIT|IIM|IIIT)\s+[A-Z][A-Za-z0-9&.'-]*(?:\s+[A-Z][A-Za-z0-9&.'-]*){0,3}\b/i,
  /\bBITS?\s+Pilani\b/i,
  /\bVIT\s+(?:Vellore|Chennai|Bhopal|AP)\b/i,
  /(?:^|\b(?:at|from)\s+|:\s*)((?:[A-Z][A-Za-z&.'-]*\s+){0,5}(?:University|Institute|College|Academy)(?:\s+of\s+[A-Z][A-Za-z&.'-]+){0,4}(?:\s*,\s*[A-Z][A-Za-z.'-]+(?:\s+[A-Z][A-Za-z.'-]+)?)?)/g,
];

function unique(values: string[]) {
  return [...new Map(values.map((value) => [value.toLocaleLowerCase(), value])).values()];
}

export function sanitizeResumeText(value: string) {
  return value
    .replace(/½/g, " ")
    .replace(/[•●▪◦‣∙·]/g, "\n")
    .normalize("NFKC")
    .replace(/[\uE000-\uF8FF\uFFFD\u00BD\u25A0-\u25FF\u2610-\u2612]/g, " ")
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, " ")
    .replace(/[ \t]+/g, " ")
    .replace(/ *\r?\n */g, "\n")
    .replace(/\n{2,}/g, "\n")
    .trim();
}

function firstNameLine(lines: string[]) {
  const excluded = /\b(?:resume|curriculum vitae|profile|summary|experience|education|skills|contact|email|phone|linkedin)\b/i;
  return lines.find((line) => {
    const candidate = line.trim();
    return candidate.length <= 70 && /^[A-Za-z][A-Za-z.'-]*(?:\s+[A-Za-z][A-Za-z.'-]*){1,3}$/.test(candidate) && !excluded.test(candidate);
  })?.trim() ?? null;
}

function extractCompanies(text: string, lines: string[]) {
  const results: string[] = [];
  for (const company of knownCompanies) {
    if (new RegExp(`\\b${company.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\b`, "i").test(text)) results.push(company);
  }

  for (const line of lines) {
    const labelled = line.match(/^(?:company|employer|organization)\s*:\s*(.+)$/i)?.[1];
    const afterAt = line.match(/\b(?:at|@)\s+([A-Z][A-Za-z0-9&.' -]{1,50}?)(?=\s*[|,;•]|\s+\d{4}\b|$)/)?.[1];
    for (const value of [labelled, afterAt]) {
      const company = value?.trim().replace(/[.]+$/, "").slice(0, 80);
      if (company && !/^(?:university|institute|college|school|the company)$/i.test(company)) results.push(company);
    }
  }
  return unique(results).slice(0, 20);
}

function extractSchools(lines: string[]) {
  const schools: string[] = [];

  for (const rawLine of lines) {
    const line = rawLine.replace(/^(?:education|school|university)\s*:\s*/i, "");
    const matches = institutionPatterns.flatMap((pattern) => {
      const matcher = new RegExp(pattern.source, pattern.flags.includes("g") ? pattern.flags : `${pattern.flags}g`);
      return [...line.matchAll(matcher)].map((match) => match[1] ?? match[0]);
    });
    const conciseMatches = matches.map((match) => match
      .replace(/\s*\([^)]*\)\s*/g, " ")
      .replace(/[\s,;:.]+$/, "")
      .trim());

    if (conciseMatches.length) {
      const fullName = conciseMatches.find((school) => /\b(?:university|institute|college|academy)\b/i.test(school));
      const selected = fullName ?? conciseMatches[0];
      schools.push(/^Birsa Institute of Technology(?:\s*,\s*Sindri)?$/i.test(selected)
        ? "Birsa Institute of Technology, Sindri"
        : selected);
      continue;
    }

  }

  return unique(schools).slice(0, 20);
}

function extractLabeledValues(lines: string[], labelPattern: RegExp) {
  return lines.flatMap((line) => {
    const value = line.match(labelPattern)?.[1];
    return value ? value.split(/[,;|•]/).map((item) => item.trim()).filter(Boolean) : [];
  });
}

export function parseResumeLocally(resumeText: string, bio = ""): { traits: ProfileTraits; identity: { name: string | null; email: string | null } } {
  const text = sanitizeResumeText(`${resumeText.slice(0, 60_000)}\n${bio.slice(0, 4_000)}`);
  const lines = text.split(/\r?\n/).map((line) => line.replace(/\s+/g, " ").trim()).filter(Boolean);
  const email = text.match(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/i)?.[0]?.toLowerCase() ?? null;
  const roleMatches = roleKeywords.filter(({ pattern }) => pattern.test(text)).map(({ label }) => label);
  const skillMatches = skillKeywords.filter((skill) => new RegExp(`(?:^|[^A-Za-z0-9])${skill.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}(?:$|[^A-Za-z0-9])`, "i").test(text));
  const industryMatches = industryKeywords.filter(({ pattern }) => pattern.test(text)).map(({ label }) => label);
  const city = cities.find(({ pattern }) => pattern.test(text))?.label ?? null;
  const interests = extractLabeledValues(lines, /^(?:interests?|focus areas?|hobbies)\s*:\s*(.+)$/i);
  const communities = extractLabeledValues(lines, /^(?:communities|clubs|organizations|memberships)\s*:\s*(.+)$/i);
  const highlights = lines.filter((line) =>
    line.length > 24 && /\b(?:built|launched|led|increased|reduced|delivered|designed|scaled|founded|created|improved|award(?:ed)?|achieved)\b|\b\d+\s*(?:%|x|users|customers|million|k\b)/i.test(line),
  ).slice(0, 10);

  const traits = parseProfileTraits({
    schools: extractSchools(lines),
    companies: extractCompanies(text, lines),
    clubs: communities,
    city,
    interests: [...interests, ...industryMatches],
    targetRoles: roleMatches,
    skills: skillMatches,
    industries: industryMatches,
    highlights,
  });

  return { traits, identity: { name: firstNameLine(lines), email } };
}