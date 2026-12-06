import type { MatchableContact } from "@/lib/contact-matching";
import type { ProfileTraits } from "@/lib/profile-traits";

function concise(value: string) {
  return value.trim().replace(/\s+/g, " ").slice(0, 60);
}

function cleanSharedSignal(value: string) {
  return concise(value.replace(/^(?:school|city|interest|company|community|role|skill|industry)\s*[·:]\s*/i, ""));
}

export function generateGroundedDraft({
  contact,
  traits,
  sharedConnections,
  sharedSkills,
  sharedIndustries,
}: {
  contact: Pick<MatchableContact, "name">;
  traits: ProfileTraits;
  sharedConnections: string[];
  sharedSkills: string[];
  sharedIndustries: string[];
}) {
  const sharedSignal = [...sharedConnections, ...sharedSkills.map((value) => `Skill · ${value}`), ...sharedIndustries.map((value) => `Industry · ${value}`)]
    .map(cleanSharedSignal)
    .find(Boolean);
  const profileContext = [...traits.skills, ...traits.industries].map(concise).filter(Boolean).slice(0, 2);
  const firstName = contact.name.trim().split(/\s+/)[0] || "there";
  const subject = sharedSignal ? `A shared thread: ${sharedSignal}` : "A brief introduction";
  const opening = sharedSignal
    ? `I’m reaching out because we share a connection around ${sharedSignal}.`
    : "I’m reaching out to introduce myself and ask a brief question.";
  const background = profileContext.length > 0 ? `My background includes ${profileContext.join(" and ")}.` : "I’m exploring thoughtful ways to connect with people in this field.";

  return {
    subject,
    body: `Hi ${firstName},\n\n${opening} ${background}\n\nIf you’re open to it, I’d appreciate a short conversation.\n\nBest,\n[Your name]`,
  };
}