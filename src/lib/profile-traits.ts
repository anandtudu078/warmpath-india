export type ProfileTraits = {
  schools: string[];
  companies: string[];
  clubs: string[];
  city: string | null;
  interests: string[];
  targetRoles: string[];
  skills: string[];
  industries: string[];
  highlights: string[];
};

function cleanList(value: unknown) {
  if (!Array.isArray(value)) {
    return [];
  }

  return [...new Set(value.filter((item): item is string => typeof item === "string")
    .map((item) => item.trim().slice(0, 120))
    .filter(Boolean))].slice(0, 20);
}

export function parseProfileTraits(value: unknown): ProfileTraits {
  const record = value && typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : {};
  const city = typeof record.city === "string" && record.city.trim()
    ? record.city.trim().slice(0, 120)
    : null;

  return {
    schools: cleanList(record.schools),
    companies: cleanList(record.companies),
    clubs: cleanList(record.clubs),
    city,
    interests: cleanList(record.interests),
    targetRoles: cleanList(record.targetRoles),
    skills: cleanList(record.skills),
    industries: cleanList(record.industries),
    highlights: cleanList(record.highlights),
  };
}