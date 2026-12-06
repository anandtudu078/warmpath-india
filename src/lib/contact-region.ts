export const DISCOVERY_REGIONS = ["India", "US", "Global"] as const;
export type DiscoveryRegion = (typeof DISCOVERY_REGIONS)[number];

export const DISCOVERY_FOCUSES = ["All", "Founders & CTOs", "Engineers", "Recruiters"] as const;
export type DiscoveryFocus = (typeof DISCOVERY_FOCUSES)[number];

export type ContactRegionFilter = "All Regions" | "India" | "Global";

const INDIAN_LOCATIONS = [
  "Ahmedabad", "Bengaluru", "Bangalore", "Bhopal", "Bhubaneswar", "Chandigarh", "Chennai", "Coimbatore",
  "Cochin", "Dehradun", "Delhi", "Faridabad", "Goa", "Gurgaon", "Gurugram", "Guwahati", "Hyderabad",
  "Indore", "Jaipur", "Kanpur", "Kochi", "Kolkata", "Lucknow", "Mangalore", "Mumbai", "Mysore", "Nagpur",
  "Nashik", "Noida", "Patna", "Pune", "Raipur", "Rajkot", "Ranchi", "Surat", "Thane", "Vadodara", "Varanasi",
  "Visakhapatnam",
];

const US_LOCATIONS = [
  "Atlanta", "Austin", "Boston", "Berkeley", "Cambridge", "Charlotte", "Chicago", "Columbus", "Dallas", "Denver",
  "Detroit", "Houston", "Jersey City", "Las Vegas", "Los Angeles", "Miami", "Minneapolis", "Mountain View",
  "Nashville", "New York", "New York City", "Palo Alto", "Philadelphia", "Phoenix", "Pittsburgh", "Portland",
  "Raleigh", "San Diego", "San Francisco", "San Jose", "Seattle", "Washington DC",
];

function normalizedLocation(value: string) {
  return value.normalize("NFKD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
}

function hasLocation(value: string, candidates: string[]) {
  const normalized = ` ${normalizedLocation(value)} `;
  return candidates.some((candidate) => normalized.includes(` ${normalizedLocation(candidate)} `));
}

function getKnownRegion(location: string): "India" | "US" | "Global" | null {
  const normalized = normalizedLocation(location);
  if (/\b(india|bharat)\b/.test(normalized) || hasLocation(location, INDIAN_LOCATIONS)) return "India";
  if (/\b(united states|usa)\b/.test(normalized) || normalized === "us" || hasLocation(location, US_LOCATIONS)) return "US";
  if (!normalized) return null;
  return "Global";
}

export function defaultDiscoveryRegion(city: string | null | undefined): DiscoveryRegion {
  const location = city?.trim() ?? "";
  if (!location) return "India";
  const region = getKnownRegion(location);
  return region === "India" || region === "US" ? region : "Global";
}

export function isDiscoveryRegion(value: unknown): value is DiscoveryRegion {
  return typeof value === "string" && DISCOVERY_REGIONS.includes(value as DiscoveryRegion);
}

export function isDiscoveryFocus(value: unknown): value is DiscoveryFocus {
  return typeof value === "string" && DISCOVERY_FOCUSES.includes(value as DiscoveryFocus);
}

export function buildGitHubUserSearchQuery(
  keyword: string,
  region: DiscoveryRegion,
  focus: DiscoveryFocus = "All",
) {
  const safeKeyword = keyword.replace(/[^\p{L}\p{N} .+#-]/gu, " ").replace(/\s+/g, " ").trim().slice(0, 70);
  const focusTerms: Record<Exclude<DiscoveryFocus, "All">, string[]> = {
    "Founders & CTOs": ["founder", "co-founder", "cto", "chief technology officer", "engineering"],
    Engineers: ["engineer", "developer", "software", "engineering"],
    Recruiters: ["recruiter", "recruiting", "talent acquisition", "talent partner"],
  };
  const terms = focus === "All" ? [] : focusTerms[focus];
  if (safeKeyword) terms.push(`"${safeKeyword}"`);
  const query = terms.length ? `(${terms.join(" OR ")})` : "";
  const regionQualifier = region === "Global" ? "" : `location:${region}`;
  return [regionQualifier, query].filter(Boolean).join(" ");
}

export function matchesContactRegion(location: string, filter: ContactRegionFilter) {
  if (filter === "All Regions") return true;
  const region = getKnownRegion(location);
  return filter === "India" ? region === "India" : region === "Global" || region === "US";
}

export function matchesContactRole(role: string, focus: DiscoveryFocus) {
  if (focus === "All") return true;
  const normalized = role.toLowerCase();
  if (focus === "Founders & CTOs") {
    return /\b(co[- ]?founder|founder|cto|chief technology officer|chief technical officer)\b/.test(normalized);
  }
  if (focus === "Engineers") {
    return /\b(engineer|engineering|developer|programmer|architect|software|frontend|backend|full[- ]stack)\b/.test(normalized);
  }
  return /\b(recruiter|recruiting|talent acquisition|talent partner|sourcer|human resources|hr manager|people operations|people partner)\b/.test(normalized);
}