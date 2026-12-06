import type { ProfileTraits } from "@/lib/profile-traits";

export type MatchableContact = {
  id: string;
  name: string;
  email: string;
  role: string;
  company: string;
  location: string;
  school: string;
  interests: string[];
  tags: string[];
  skills: string[];
  industry: string | null;
  source?: string | null;
  mxValid?: boolean | null;
};

export type RankedContact = MatchableContact & {
  score: number;
  badges: string[];
  sharedSkills: string[];
  sharedIndustries: string[];
};

function normalize(value: string) {
  return value
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

const glueWords = new Set(["and", "at", "in", "of", "on", "the"]);
const locationAliases = [
  ["new york", "new york city", "nyc"],
  ["san francisco", "sf", "san fran"],
  ["us", "usa", "united states", "united states of america"],
  ["uk", "britain", "great britain", "united kingdom"],
  ["bengaluru", "bangalore"],
  ["mumbai", "bombay"],
  ["chennai", "madras"],
  ["kolkata", "calcutta"],
];

function tokens(value: string) {
  return normalize(value).split(" ").filter((token) => token && !glueWords.has(token));
}

function acronym(value: string) {
  return tokens(value).map((token) => token[0]).join("");
}

function matches(left: string, right: string) {
  const normalizedLeft = normalize(left);
  const normalizedRight = normalize(right);

  if (!normalizedLeft || !normalizedRight) {
    return false;
  }

  if (normalizedLeft === normalizedRight) {
    return true;
  }

  if (locationAliases.some((aliases) =>
    aliases.includes(normalizedLeft) && aliases.includes(normalizedRight),
  )) {
    return true;
  }

  if (Math.min(normalizedLeft.length, normalizedRight.length) >= 4 &&
    (normalizedLeft.includes(normalizedRight) || normalizedRight.includes(normalizedLeft))) {
    return true;
  }

  const leftTokens = tokens(left);
  const rightTokens = tokens(right);
  const hasSharedKeyword = leftTokens.some((leftToken) => rightTokens.some((rightToken) =>
    leftToken === rightToken || (
      Math.min(leftToken.length, rightToken.length) >= 5 &&
      (leftToken.startsWith(rightToken) || rightToken.startsWith(leftToken))
    ),
  ));

  return hasSharedKeyword || acronym(left) === normalizedRight || acronym(right) === normalizedLeft;
}

function findShared(contactValues: string[], profileValues: string[]) {
  return [...new Set(contactValues.filter((contactValue) =>
    profileValues.some((profileValue) => matches(contactValue, profileValue)),
  ))];
}

export function rankContacts(contacts: MatchableContact[], traits: ProfileTraits): RankedContact[] {
  return contacts
    .map((contact) => {
      const schoolMatch = traits.schools.some((school) => matches(contact.school, school));
      const locationParts = contact.location.split(/[,/|]/).map((part) => part.trim());
      const profileLocationParts = (traits.city ?? "").split(/[,/|]/).map((part) => part.trim());
      const cityMatch = profileLocationParts.some((profilePart) =>
        locationParts.some((contactPart) => matches(contactPart, profilePart)),
      );
      const sharedInterests = findShared(contact.interests, traits.interests);
      const sharedCompanies = findShared([contact.company], traits.companies);
      const sharedCommunities = findShared(contact.tags, traits.clubs);
      const sharedRoles = findShared([contact.role], traits.targetRoles);
      const sharedSkills = findShared(contact.skills, traits.skills);
      const sharedIndustries = findShared(contact.industry ? [contact.industry] : [], traits.industries);
      const badges = [
        ...(schoolMatch ? [`School · ${contact.school}`] : []),
        ...(cityMatch ? [`City · ${traits.city}`] : []),
        ...sharedInterests.map((interest) => `Interest · ${interest}`),
        ...sharedCompanies.map((company) => `Company · ${company}`),
        ...sharedCommunities.map((community) => `Community · ${community}`),
        ...sharedRoles.map((role) => `Role · ${role}`),
        ...sharedSkills.map((skill) => `Skill · ${skill}`),
        ...sharedIndustries.map((industry) => `Industry · ${industry}`),
      ];
      const score = Math.min(
        100,
        (schoolMatch ? 25 : 0) +
          (cityMatch ? 15 : 0) +
          Math.min(sharedInterests.length, 3) * 10 +
          Math.min(sharedSkills.length, 3) * 8 +
          (sharedIndustries.length ? 10 : 0) +
          (sharedCompanies.length ? 10 : 0) +
          (sharedCommunities.length ? 10 : 0) +
          (sharedRoles.length ? 10 : 0),
      );

      return { ...contact, score, badges, sharedSkills, sharedIndustries };
    })
    .sort((left, right) => right.score - left.score || left.name.localeCompare(right.name));
}