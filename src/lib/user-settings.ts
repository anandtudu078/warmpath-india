import type { ProfileTraits } from "@/lib/profile-traits";

export type UserPreferences = {
  schoolName: string;
  matchingEnabled: boolean;
  weeklyHours: number;
  weeklyCoffeeChatGoal: number;
  calendarEnabled: boolean;
  walkthroughCompleted: boolean;
  lastExportAt: string | null;
};

export type StoredUserSettings = {
  account: {
    name: string;
    email: string;
    schoolName: string;
    preferences: UserPreferences;
  };
  pendingSync: boolean;
};

const USER_SETTINGS_STORAGE_PREFIX = "warmpath-account-settings:";

export const DEFAULT_USER_PREFERENCES: UserPreferences = {
  schoolName: "",
  matchingEnabled: true,
  weeklyHours: 5,
  weeklyCoffeeChatGoal: 2,
  calendarEnabled: true,
  walkthroughCompleted: false,
  lastExportAt: null,
};

export function parseUserPreferences(value: unknown): UserPreferences {
  const record = value && typeof value === "object" && !Array.isArray(value)
    ? value as Record<string, unknown>
    : {};
  const weeklyHours = typeof record.weeklyHours === "number" && Number.isFinite(record.weeklyHours)
    ? Math.max(0, Math.min(168, Math.round(record.weeklyHours)))
    : DEFAULT_USER_PREFERENCES.weeklyHours;
  const weeklyCoffeeChatGoal = typeof record.weeklyCoffeeChatGoal === "number" && Number.isFinite(record.weeklyCoffeeChatGoal)
    ? Math.max(0, Math.min(30, Math.round(record.weeklyCoffeeChatGoal)))
    : DEFAULT_USER_PREFERENCES.weeklyCoffeeChatGoal;

  return {
    schoolName: typeof record.schoolName === "string" ? record.schoolName.trim().slice(0, 160) : "",
    matchingEnabled: typeof record.matchingEnabled === "boolean" ? record.matchingEnabled : true,
    weeklyHours,
    weeklyCoffeeChatGoal,
    calendarEnabled: typeof record.calendarEnabled === "boolean" ? record.calendarEnabled : true,
    walkthroughCompleted: typeof record.walkthroughCompleted === "boolean" ? record.walkthroughCompleted : false,
    lastExportAt: typeof record.lastExportAt === "string" && !Number.isNaN(Date.parse(record.lastExportAt))
      ? new Date(record.lastExportAt).toISOString()
      : null,
  };
}

export function applyUserPreferencesToTraits(traits: ProfileTraits, preferences: UserPreferences): ProfileTraits {
  if (!preferences.matchingEnabled) {
    return {
      schools: [],
      companies: [],
      clubs: [],
      city: null,
      interests: [],
      targetRoles: [],
      skills: [],
      industries: [],
      highlights: [],
    };
  }

  const schools = preferences.schoolName && !traits.schools.some((school) => school.toLowerCase() === preferences.schoolName.toLowerCase())
    ? [...traits.schools, preferences.schoolName]
    : traits.schools;
  return { ...traits, schools };
}

export function normalizeSettingsEmail(value: string) {
  return value.trim().toLowerCase();
}

export function userSettingsStorageKey(loginEmail: string) {
  return `${USER_SETTINGS_STORAGE_PREFIX}${normalizeSettingsEmail(loginEmail) || "unknown"}`;
}

export function parseStoredUserSettings(value: string | null): StoredUserSettings | null {
  if (!value) return null;
  try {
    const parsed: unknown = JSON.parse(value);
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) return null;
    const record = parsed as Record<string, unknown>;
    const account = record.account;
    if (!account || typeof account !== "object" || Array.isArray(account)) return null;
    const accountRecord = account as Record<string, unknown>;
    if (typeof accountRecord.name !== "string" || typeof accountRecord.email !== "string") return null;
    return {
      account: {
        name: accountRecord.name.slice(0, 100),
        email: accountRecord.email.slice(0, 254),
        schoolName: typeof accountRecord.schoolName === "string" ? accountRecord.schoolName.trim().slice(0, 160) : "",
        preferences: parseUserPreferences(accountRecord.preferences),
      },
      pendingSync: record.pendingSync === true,
    };
  } catch {
    return null;
  }
}