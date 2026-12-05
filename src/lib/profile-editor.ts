import { parseProfileTraits, type ProfileTraits } from "@/lib/profile-traits";

const traitLists = ["schools", "companies", "clubs", "interests", "targetRoles", "skills", "industries", "highlights"] as const;

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value && typeof value === "object" && !Array.isArray(value));
}

export function parseEditableProfile(value: unknown): { bio: string; traits: ProfileTraits } | null {
  if (!isRecord(value) || typeof value.bio !== "string" || value.bio.length > 4_000 || !isRecord(value.traits)) {
    return null;
  }

  const rawTraits = value.traits;
  if (rawTraits.city !== null && typeof rawTraits.city !== "string") {
    return null;
  }
  if (typeof rawTraits.city === "string" && rawTraits.city.length > 120) {
    return null;
  }

  for (const key of traitLists) {
    const list = rawTraits[key];
    if (!Array.isArray(list) || list.length > 20 || list.some((item) => typeof item !== "string" || item.length > 120)) {
      return null;
    }
  }

  return {
    bio: value.bio.trim(),
    traits: parseProfileTraits(rawTraits),
  };
}