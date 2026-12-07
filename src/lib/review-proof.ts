import type { ProofArtifact } from "./profile-traits";
import { assessOutreachConfidence } from "./outreach-confidence";

export type ProofMatchContact = {
  role: string;
  company: string;
  industry: string | null;
  skills: string[];
  interests: string[];
  tags: string[];
};

export type ProofMatch = {
  artifact: ProofArtifact;
  score: number;
  signals: string[];
};

function normalize(value: string) {
  return value
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

function containsPhrase(text: string, phrase: string) {
  const normalizedText = normalize(text);
  const normalizedPhrase = normalize(phrase);
  return Boolean(normalizedPhrase) && ` ${normalizedText} `.includes(` ${normalizedPhrase} `);
}

const genericWords = new Set([
  "about", "after", "also", "and", "built", "code", "company", "for", "from", "have",
  "into", "my", "open", "project", "software", "that", "the", "this", "with", "work",
]);

function matchingWords(left: string, right: string) {
  const leftWords = new Set(normalize(left).split(" ").filter((word) => word.length >= 5 && !genericWords.has(word)));
  return normalize(right).split(" ").filter((word) => word.length >= 5 && !genericWords.has(word) && leftWords.has(word));
}

export function findBestProofMatch(artifacts: ProofArtifact[], contact: ProofMatchContact): ProofMatch | null {
  const descriptors = [
    ...contact.skills.map((value) => ({ value, type: "skill" })),
    ...contact.interests.map((value) => ({ value, type: "interest" })),
    ...contact.tags.map((value) => ({ value, type: "tag" })),
    { value: contact.industry, type: "industry" },
    { value: contact.role, type: "role" },
    { value: contact.company, type: "company" },
  ].filter((descriptor): descriptor is { value: string; type: string } => Boolean(descriptor.value?.trim()));

  const matches = artifacts.map((artifact, index) => {
    let score = 0;
    const signals = new Set<string>();
    const skillMatch = artifact.language && descriptors.some(({ value, type }) =>
      (type === "skill" || type === "tag") && containsPhrase(value, artifact.language!),
    );
    if (skillMatch) {
      score += 5;
      signals.add(`Language: ${artifact.language}`);
    }

    for (const topic of artifact.topics) {
      const descriptor = descriptors.find(({ value }) => containsPhrase(value, topic));
      if (descriptor) {
        score += 4;
        signals.add(`${descriptor.type}: ${descriptor.value}`);
      }
    }

    const artifactText = `${artifact.name} ${artifact.description}`;
    for (const field of [
      { value: contact.company, type: "company" },
      { value: contact.industry, type: "industry" },
      { value: contact.role, type: "role" },
    ]) {
      if (!field.value?.trim()) continue;
      if (containsPhrase(artifactText, field.value) || containsPhrase(field.value, artifact.name)) {
        score += 3;
        signals.add(`${field.type}: ${field.value}`);
      } else if (matchingWords(field.value, artifactText).length > 0) {
        score += 1;
        signals.add(`${field.type}: ${field.value}`);
      }
    }

    return { artifact, score, signals: [...signals], index };
  });
  const best = matches.sort((left, right) => right.score - left.score || left.index - right.index)[0];
  return best && best.score > 0 ? { artifact: best.artifact, score: best.score, signals: best.signals } : null;
}

export function createProofLine(artifact: ProofArtifact) {
  const language = artifact.language ? `, built with ${artifact.language}` : "";
  return `A relevant example of my work is ${artifact.name}${language}: ${artifact.url}.`;
}

export function appendProofLine(body: string, line: string, proofUrl: string) {
  if (body.toLowerCase().includes(proofUrl.toLowerCase())) return body;
  const currentBody = body.trimEnd();
  return `${currentBody}${currentBody ? "\n\n" : ""}${line}`;
}

const clichePhrases = [
  /\bi hope this email finds you well\b/i,
  /\bi came across your profile\b/i,
  /\bi wanted to reach out\b/i,
  /\bjust wanted to reach out\b/i,
  /\bpick your brain\b/i,
  /\bcircle back\b/i,
  /\btouch base\b/i,
  /\bat your earliest convenience\b/i,
  /\bsynergy\b/i,
];

export function createMobilePreviewSnippet(body: string, maxLength = 110) {
  const snippet = body.replace(/\s+/g, " ").trim();
  if (snippet.length <= maxLength) return snippet;
  if (maxLength <= 1) return "…";
  return `${snippet.slice(0, maxLength - 1).trimEnd()}…`;
}

export function assessReviewSignals({
  subject,
  body,
  badges,
  matchReason,
  proofUrl,
}: {
  subject: string;
  body: string;
  badges: string[];
  matchReason: string;
  proofUrl?: string;
}) {
  const wordCount = `${subject} ${body}`.split(/\s+/).filter(Boolean).length;
  const hasSharedSignal = assessOutreachConfidence({ subject, body, badges, matchReason }).checks.sharedHook;
  const hasLiveProof = Boolean(proofUrl && body.toLowerCase().includes(proofUrl.toLowerCase()));

  return {
    wordCount,
    concise: wordCount <= 95,
    clicheFree: !clichePhrases.some((pattern) => pattern.test(`${subject} ${body}`)),
    relevantContext: hasSharedSignal || hasLiveProof,
  };
}