import assert from "node:assert/strict";
import test from "node:test";
import { parseProfileTraits } from "../src/lib/profile-traits";
import { applyUserPreferencesToTraits, DEFAULT_USER_PREFERENCES, parseStoredUserSettings, parseUserPreferences, userSettingsStorageKey } from "../src/lib/user-settings";
import { updateDefaultDraftSignature } from "../src/lib/draft-signature";

test("user preferences default safely and clamp weekly targets", () => {
  assert.deepEqual(parseUserPreferences(null), DEFAULT_USER_PREFERENCES);
  assert.equal(parseUserPreferences({ weeklyHours: 500, weeklyCoffeeChatGoal: -1 }).weeklyHours, 168);
  assert.equal(parseUserPreferences({ weeklyHours: 500, weeklyCoffeeChatGoal: -1 }).weeklyCoffeeChatGoal, 0);
});

test("account settings snapshots are scoped to a login and safely parse cached preferences", () => {
  assert.equal(userSettingsStorageKey(" Anand@Example.com "), "warmpath-account-settings:anand@example.com");
  assert.deepEqual(parseStoredUserSettings(JSON.stringify({
    account: {
      name: "Anand",
      email: "anand@example.com",
      schoolName: "BIT Sindri",
      preferences: { matchingEnabled: false, weeklyHours: 12 },
    },
    pendingSync: true,
  })), {
    account: {
      name: "Anand",
      email: "anand@example.com",
      schoolName: "BIT Sindri",
      preferences: { ...DEFAULT_USER_PREFERENCES, matchingEnabled: false, weeklyHours: 12 },
    },
    pendingSync: true,
  });
  assert.equal(parseStoredUserSettings("not-json"), null);
});

test("sender identity changes only refresh a matching default signature", () => {
  const body = "Hi Priya,\n\nCould we chat?\n\nBest,\nAnand Tudu";
  assert.equal(
    updateDefaultDraftSignature(body, "Anand Tudu", "", "Anand Kumar", "anand@example.org"),
    "Hi Priya,\n\nCould we chat?\n\nBest,\nAnand Kumar\nanand@example.org",
  );
  const customized = "Hi Priya,\n\nCould we chat?\n\nCheers,\nAnand";
  assert.equal(updateDefaultDraftSignature(customized, "Anand", "", "Anand Tudu", "anand@example.org"), customized);
});

test("matching preferences add the saved school and can disable all profile matching signals", () => {
  const traits = parseProfileTraits({ city: "Bengaluru", schools: ["BIT Sindri"], skills: ["Next.js"] });
  const withSchool = applyUserPreferencesToTraits(traits, { ...DEFAULT_USER_PREFERENCES, schoolName: "Birsa Institute of Technology, Sindri" });
  assert.deepEqual(withSchool.schools, ["BIT Sindri", "Birsa Institute of Technology, Sindri"]);
  const disabled = applyUserPreferencesToTraits(traits, { ...DEFAULT_USER_PREFERENCES, matchingEnabled: false });
  assert.deepEqual(disabled.schools, []);
  assert.deepEqual(disabled.skills, []);
  assert.equal(disabled.city, null);
});