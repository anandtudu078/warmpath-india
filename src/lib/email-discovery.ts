import { isIP } from "node:net";
import { domainToASCII } from "node:url";

export type EmailProvider = "Google Workspace" | "Microsoft 365" | "Zoho" | "Custom SMTP" | "Unknown";
export type EmailPattern = "first" | "first.last" | "f.last" | "firstlast";
export type GeneratedEmailCandidate = { email: string; pattern: EmailPattern };

function normalizeNamePart(value: string) {
  return value.normalize("NFKD").replace(/\p{M}/gu, "").toLowerCase().replace(/[^a-z0-9]/g, "");
}

export function sanitizeEmailDomain(value: unknown): string | null {
  if (typeof value !== "string" || value.length > 2048) {
    return null;
  }

  let hostname = value.trim();

  if (!hostname || /[\u0000-\u0020\u007f]/.test(hostname)) {
    return null;
  }

  if (/^https?:\/\//i.test(hostname)) {
    try {
      const url = new URL(hostname);

      if (!(["http:", "https:"].includes(url.protocol)) || url.username || url.password || url.port) {
        return null;
      }

      hostname = url.hostname;
    } catch {
      return null;
    }
  } else {
    if (hostname.includes("://") || hostname.includes("@")) {
      return null;
    }

    hostname = hostname.split(/[/?#]/, 1)[0] ?? "";
  }

  hostname = hostname.replace(/\.$/, "").toLowerCase();
  if (hostname.startsWith("www.")) {
    hostname = hostname.slice(4);
  }

  const asciiHostname = domainToASCII(hostname);

  if (!asciiHostname || asciiHostname.length > 253 || isIP(asciiHostname)) {
    return null;
  }

  const labels = asciiHostname.split(".");
  const reservedSuffixes = ["localhost", "local", "internal", "test", "invalid", "example"];

  if (labels.length < 2 || labels.some((label) =>
    label.length < 1 || label.length > 63 || !/^[a-z0-9](?:[a-z0-9-]*[a-z0-9])?$/.test(label),
  ) || (labels.at(-1)?.length ?? 0) < 2 || reservedSuffixes.includes(labels.at(-1) ?? "")) {
    return null;
  }

  return asciiHostname;
}

export function generateEmailCandidates(firstName: string, lastName: string, domain: string): GeneratedEmailCandidate[] {
  const safeDomain = sanitizeEmailDomain(domain);
  const first = normalizeNamePart(firstName);
  const last = normalizeNamePart(lastName);

  if (!safeDomain || !first || !last) {
    return [];
  }

  const variants: GeneratedEmailCandidate[] = [
    { email: `${first}@${safeDomain}`, pattern: "first" },
    { email: `${first}.${last}@${safeDomain}`, pattern: "first.last" },
    { email: `${first[0]}.${last}@${safeDomain}`, pattern: "f.last" },
    { email: `${first}${last}@${safeDomain}`, pattern: "firstlast" },
  ];
  const unique = new Map<string, GeneratedEmailCandidate>();

  for (const candidate of variants) {
    const localPart = candidate.email.split("@")[0] ?? "";
    if (localPart.length <= 64 && candidate.email.length <= 254 && !unique.has(candidate.email)) {
      unique.set(candidate.email, candidate);
    }
  }

  return [...unique.values()];
}

export function generateEmailPermutations(firstName: string, lastName: string, domain: string): string[] {
  return generateEmailCandidates(firstName, lastName, domain).map(({ email }) => email);
}

function mxHostMatches(host: string, suffix: string) {
  return host === suffix || host.endsWith(`.${suffix}`);
}

export function detectMxProvider(hostnames: readonly string[]): EmailProvider {
  const hosts = hostnames.map((hostname) => hostname.trim().toLowerCase().replace(/\.$/, ""));

  if (hosts.some((host) =>
    mxHostMatches(host, "aspmx.l.google.com") ||
    mxHostMatches(host, "googlemail.com") ||
    mxHostMatches(host, "smtp.google.com"),
  )) {
    return "Google Workspace";
  }

  if (hosts.some((host) =>
    mxHostMatches(host, "mail.protection.outlook.com") || mxHostMatches(host, "outlook.com"),
  )) {
    return "Microsoft 365";
  }

  if (hosts.some((host) =>
    mxHostMatches(host, "zoho.com") || mxHostMatches(host, "zoho.eu") ||
    mxHostMatches(host, "zoho.in") || mxHostMatches(host, "zohomail.com"),
  )) {
    return "Zoho";
  }

  return hosts.length > 0 ? "Custom SMTP" : "Unknown";
}

export function isPublicIPv4(address: string) {
  if (isIP(address) !== 4) {
    return false;
  }

  const [first, second, third] = address.split(".").map(Number);

  if (first === 0 || first === 10 || first === 127 || first >= 224) return false;
  if (first === 100 && second >= 64 && second <= 127) return false;
  if (first === 169 && second === 254) return false;
  if (first === 172 && second >= 16 && second <= 31) return false;
  if (first === 192 && (second === 0 || second === 168)) return false;
  if (first === 192 && second === 88 && third === 99) return false;
  if (first === 198 && (second === 18 || second === 19)) return false;
  if (first === 198 && second === 51 && third === 100) return false;
  if (first === 203 && second === 0 && third === 113) return false;

  return true;
}