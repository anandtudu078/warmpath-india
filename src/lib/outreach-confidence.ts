export type OutreachConfidenceInput = {
  subject: string;
  body: string;
  badges: string[];
  matchReason?: string;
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

const genericSignalWords = new Set([
  "a", "about", "an", "and", "are", "as", "at", "be", "been", "but", "by",
  "city", "club", "clubs", "company", "connection", "connections", "confirmed",
  "direct", "for", "from", "in", "industry", "industries", "interest", "interests",
  "introduction", "is", "it", "location", "neutral", "no", "of", "on", "or",
  "overlap", "school", "schools", "shared", "signal", "signals", "skill", "skills",
  "the", "this", "to", "trait", "traits", "with", "you", "your",
]);

function normalized(value: string) {
  return value
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

export function assessOutreachConfidence({ subject, body, badges, matchReason = "" }: OutreachConfidenceInput) {
  const content = `${subject} ${body}`.trim();
  const wordCount = content.split(/\s+/).filter(Boolean).length;
  const normalizedContent = normalized(content);
  const contentTokens = new Set(normalizedContent.split(" "));
  const signalTokens = [...badges.map((badge) => badge.split(" · ").slice(1).join(" ")), matchReason]
    .flatMap((signal) => normalized(signal).split(" "))
    .filter((token) => token && !genericSignalWords.has(token));
  const sharedHook = signalTokens.some((token) => contentTokens.has(token));
  const spamWords = [...new Set(spamTriggers.flatMap((pattern) => [...content.matchAll(pattern)].map(([match]) => match.toLowerCase())))];
  const checks = {
    concise: wordCount <= 95,
    sharedHook,
    cleanLanguage: spamWords.length === 0,
  };
  const score = Math.round(Object.values(checks).filter(Boolean).length / 3 * 100);

  return { wordCount, checks, spamWords, score };
}