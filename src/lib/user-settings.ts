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