export type DraftTone = "warmer" | "shorter" | "builder";

export function refineDraftLocally({
  tone,
  subject,
  body,
  sharedSignals,
}: {
  tone: DraftTone;
  subject: string;
  body: string;
  sharedSignals: string[];
}) {
  const signal = sharedSignals
    .map((value) => value.replace(/^(?:school|city|interest|company|community|role|skill|industry)\s*[·:]\s*/i, "").trim())
    .find(Boolean);
  let refinedBody = body.trim();

  if (tone === "warmer" && !/^hope your week is going well\b/i.test(refinedBody)) {
    refinedBody = `I hope your week is going well.\n\n${refinedBody}`;
  } else if (tone === "shorter") {
    const sentences = refinedBody.match(/[^.!?]+[.!?]+|[^.!?]+$/g)?.map((sentence) => sentence.trim()).filter(Boolean) ?? [];
    if (sentences.length > 2) {
      const sharedSentence = signal && sentences.find((sentence) => sentence.toLowerCase().includes(signal.toLowerCase()));
      refinedBody = [...new Set([sentences[0], sharedSentence, sentences[sentences.length - 1]].filter((sentence): sentence is string => Boolean(sentence)))].join(" ");
    }
  } else if (tone === "builder") {
    const opener = signal
      ? `I noticed we share a connection around ${signal}.`
      : "I’d value a practical perspective on this work.";
    if (!refinedBody.toLowerCase().includes(opener.toLowerCase())) {
      refinedBody = `${opener}\n\n${refinedBody}`;
    }
  }

  return { subject: subject.trim(), body: refinedBody };
}