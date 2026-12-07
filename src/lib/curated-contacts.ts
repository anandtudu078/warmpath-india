import { getContactMonogram, formatContactDisplayText, type GlobalDirectoryContactPreview } from "@/lib/contact-preview";
import type { MatchableContact } from "@/lib/contact-matching";
import { CURATED_INDIAN_STARTUPS } from "@/lib/curated-startups";

export type CuratedFallbackContact = MatchableContact & {
  ownerUserId: null;
  emailDrafts: [];
};

export function getCuratedFallbackContacts(): CuratedFallbackContact[] {
  return CURATED_INDIAN_STARTUPS.flatMap((startup) => startup.founders.map((founder, index) => ({
    id: `local-${startup.domain}-${index}`,
    ownerUserId: null,
    emailDrafts: [] as [],
    name: founder.name,
    email: "",
    role: founder.role,
    company: startup.company,
    location: startup.location,
    school: founder.school,
    interests: [...startup.tags],
    tags: [startup.industry, ...startup.tags],
    skills: [...startup.tags],
    industry: startup.industry,
    source: "Curated local fallback",
    mxValid: null,
  })));
}

export function getCuratedDirectoryPreviews(): GlobalDirectoryContactPreview[] {
  return getCuratedFallbackContacts().map((contact) => ({
    id: contact.id,
    name: formatContactDisplayText(contact.name),
    role: formatContactDisplayText(contact.role),
    company: formatContactDisplayText(contact.company),
    location: formatContactDisplayText(contact.location),
    industry: contact.industry ? formatContactDisplayText(contact.industry) : null,
    skills: contact.skills.map(formatContactDisplayText),
    mxValid: null,
    initials: getContactMonogram(contact.name),
    maskedEmail: "Email locked · Sign in",
  }));
}