export type OutreachConfidenceInput = {
  subject: string;
  body: string;
  badges: string[];
};

const spamTriggers = [
  /\bfree\b/gi,
  /\bguarantee(?:d)?\b/gi,
  /\bact now\b/gi,
  /\bclick here\b/gi,
  /\bmake money\b/gi,
  /\bno obligation\b/gi,
  /\blimited time\b/gi,
  /\burgent\b/gi,
];

function normalized(value: string) {
  return value
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

export function assessOutreachConfidence({ subject, body, badges }: OutreachConfidenceInput) {
  const content = `${subject} ${body}`.trim();
  const wordCount = content.split(/\s+/).filter(Boolean).length;
  const normalizedContent = normalized(content);
  const sharedHook = badges
    .map((badge) => badge.split(" · ").slice(1).join(" "))
    .filter(Boolean)
    .some((signal) => normalizedContent.includes(normalized(signal)));
  const spamWords = [...new Set(spamTriggers.flatMap((pattern) => [...content.matchAll(pattern)].map(([match]) => match.toLowerCase())))];
  const checks = {
    concise: wordCount <= 95,
    sharedHook,
    cleanLanguage: spamWords.length === 0,
  };
  const score = Math.round(Object.values(checks).filter(Boolean).length / 3 * 100);

  return { wordCount, checks, spamWords, score };
}