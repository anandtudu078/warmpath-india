import { parseProfileTraits, type ProfileTraits } from "./profile-traits";

const PROFILE_STORAGE_PREFIX = "warmpath-profile:";

export type LocalProfileSnapshot = {
  bio: string;
  resumeFileName: string | null;
  traits: ProfileTraits;
  savedToDatabase: boolean;
};

export function createSampleBuilderProfile(): LocalProfileSnapshot {
  return {
    bio: "Sample builder profile for trying WarmPath's matching flow. These are demo signals, not saved resume details.",
    resumeFileName: null,
    savedToDatabase: false,
    traits: parseProfileTraits({
      city: "Bengaluru",
      schools: ["Birsa Institute of Technology, Sindri"],
      skills: ["TypeScript", "Next.js", "React"],
      industries: ["Fintech", "Developer Tools"],
      interests: ["Building useful products", "Early-stage startups"],
      targetRoles: ["Software Engineer", "Founder"],
      highlights: ["Sample project: a small payments dashboard built with Next.js"],
    }),
  };
}

export function profileStorageKey(userId: string) {
  return `${PROFILE_STORAGE_PREFIX}${userId}`;
}

export function parseLocalProfileSnapshot(value: unknown): LocalProfileSnapshot | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  const record = value as Record<string, unknown>;
  if (typeof record.bio !== "string") return null;

  return {
    bio: record.bio.slice(0, 4_000),
    resumeFileName: typeof record.resumeFileName === "string" ? record.resumeFileName.slice(0, 255) : null,
    traits: parseProfileTraits(record.traits),
    savedToDatabase: record.savedToDatabase === true,
  };
}

export function readLocalProfileSnapshot(key: string): LocalProfileSnapshot | null {
  if (typeof window === "undefined") return null;

  return parseLocalProfileSnapshotValue(readLocalProfileSnapshotValue(key));
}

export function readLocalProfileSnapshotValue(key: string) {
  if (typeof window === "undefined") return null;

  try {
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
}

export function parseLocalProfileSnapshotValue(value: string | null) {
  if (!value) return null;

  try {
    return parseLocalProfileSnapshot(JSON.parse(value));
  } catch {
    return null;
  }
}

export function subscribeToLocalProfileSnapshot(key: string, callback: () => void) {
  if (typeof window === "undefined") return () => {};

  const onStorage = (event: StorageEvent) => {
    if (event.key === key || event.key === null) callback();
  };
  const onLocalUpdate = (event: Event) => {
    if ((event as CustomEvent<{ key?: string }>).detail?.key === key) callback();
  };

  window.addEventListener("storage", onStorage);
  window.addEventListener("warmpath-profile-updated", onLocalUpdate);
  return () => {
    window.removeEventListener("storage", onStorage);
    window.removeEventListener("warmpath-profile-updated", onLocalUpdate);
  };
}

export function writeLocalProfileSnapshot(key: string, snapshot: LocalProfileSnapshot) {
  if (typeof window === "undefined") return false;

  try {
    window.localStorage.setItem(key, JSON.stringify(snapshot));
    window.dispatchEvent(new CustomEvent("warmpath-profile-updated", { detail: { key } }));
    return true;
  } catch {
    return false;
  }
}