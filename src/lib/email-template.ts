export const EMAIL_TEMPLATE_STORAGE_KEY = "warmpath.email-template.v1";

export const EMAIL_TEMPLATE_STYLES = ["COFFEE_CHAT", "REFERRAL_ASK", "DIRECT_INTRO"] as const;

export type EmailTemplateStyle = (typeof EMAIL_TEMPLATE_STYLES)[number];
export const EMAIL_TEMPLATE_KINDS = [...EMAIL_TEMPLATE_STYLES, "FOLLOW_UP"] as const;
export type EmailTemplateKind = (typeof EMAIL_TEMPLATE_KINDS)[number];

export const EMAIL_TEMPLATE_VARIABLES = [
  "{{firstName}}",
  "{{company}}",
  "{{sharedSignal}}",
  "{{connectionLine}}",
  "{{senderName}}",
  "{{senderEmail}}",
  "{{cta}}",
  "{{signOff}}",
  "{{followUpContext}}",
] as const;

export type EmailTemplateContent = { subject: string; body: string };

export type EmailTemplateSettings = {
  style: EmailTemplateStyle;
  signOff: string;
  cta: string;
  templates: Record<EmailTemplateKind, EmailTemplateContent>;
};

export const DEFAULT_EMAIL_TEMPLATE_SETTINGS: EmailTemplateSettings = {
  style: "COFFEE_CHAT",
  signOff: "",
  cta: "",
  templates: {
    COFFEE_CHAT: {
      subject: "A quick chat about {{sharedSignal}}",
      body: "Hi {{firstName}},\n\n{{connectionLine}} I would value your perspective on {{sharedSignal}}. Would you be open to a brief coffee chat? {{cta}}\n\n{{signOff}}",
    },
    REFERRAL_ASK: {
      subject: "A perspective on {{sharedSignal}}",
      body: "Hi {{firstName}},\n\n{{connectionLine}} I would appreciate your advice on {{sharedSignal}} and your perspective on getting started in this space. If you feel comfortable, guidance on relevant opportunities would also be helpful. {{cta}}\n\n{{signOff}}",
    },
    DIRECT_INTRO: {
      subject: "A brief introduction — {{sharedSignal}}",
      body: "Hi {{firstName}},\n\nI am {{senderName}}, and {{connectionLine}} I am reaching out to introduce myself and ask one concise question about your work at {{company}}. {{cta}}\n\n{{signOff}}",
    },
    FOLLOW_UP: {
      subject: "A brief follow-up",
      body: "Hi {{firstName}},\n\n{{followUpContext}} {{cta}}\n\n{{signOff}}",
    },
  },
};

export const EMAIL_TEMPLATE_STYLE_GUIDANCE: Record<EmailTemplateStyle, string> = {
  COFFEE_CHAT: "Warm and conversational; invite the recipient to a brief coffee chat.",
  REFERRAL_ASK: "Respectful and low-pressure; ask for advice or a referral only without assuming an opportunity exists.",
  DIRECT_INTRO: "Direct and concise; clearly introduce the sender and the reason for reaching out.",
};

function cleanOptionalText(value: unknown) {
  if (typeof value !== "string") {
    return "";
  }

  return value.replace(/\r\n?/g, "\n").replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/g, " ")
    .split("\n").map((line) => line.replace(/[\t ]+/g, " ").trim()).join("\n").trim().slice(0, 160);
}

function cleanTemplateText(value: unknown, kind: "subject" | "body", fallback: string) {
  if (typeof value !== "string") return fallback;
  const cleaned = value.replace(/\r\n?/g, "\n").replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/g, " ");
  if (kind === "subject") return cleaned.replace(/\s+/g, " ").trim().slice(0, 200);
  return cleaned.split("\n").map((line) => line.replace(/[\t ]+/g, " ").trim()).join("\n")
    .replace(/\n{3,}/g, "\n\n").trim().slice(0, 4_000);
}

function copyDefaultSettings(): EmailTemplateSettings {
  return {
    ...DEFAULT_EMAIL_TEMPLATE_SETTINGS,
    templates: Object.fromEntries(EMAIL_TEMPLATE_KINDS.map((kind) => [kind, { ...DEFAULT_EMAIL_TEMPLATE_SETTINGS.templates[kind] }])) as Record<EmailTemplateKind, EmailTemplateContent>,
  };
}

export function parseEmailTemplateSettings(value: unknown): EmailTemplateSettings {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    return copyDefaultSettings();
  }

  const settings = value as Record<string, unknown>;
  const templates = settings.templates && typeof settings.templates === "object" && !Array.isArray(settings.templates)
    ? settings.templates as Record<string, unknown>
    : {};

  return {
    style: EMAIL_TEMPLATE_STYLES.includes(settings.style as EmailTemplateStyle)
      ? settings.style as EmailTemplateStyle
      : DEFAULT_EMAIL_TEMPLATE_SETTINGS.style,
    signOff: cleanOptionalText(settings.signOff),
    cta: cleanOptionalText(settings.cta),
    templates: Object.fromEntries(EMAIL_TEMPLATE_KINDS.map((kind) => {
      const current = templates[kind] && typeof templates[kind] === "object" && !Array.isArray(templates[kind])
        ? templates[kind] as Record<string, unknown>
        : {};
      const defaults = DEFAULT_EMAIL_TEMPLATE_SETTINGS.templates[kind];
      return [kind, {
        subject: cleanTemplateText(current.subject, "subject", defaults.subject),
        body: cleanTemplateText(current.body, "body", defaults.body),
      }];
    })) as Record<EmailTemplateKind, EmailTemplateContent>,
  };
}

function renderTokens(template: string, values: Record<string, string>) {
  return template.replace(/\{\{\s*([a-zA-Z]+)\s*\}\}/g, (_match, name: string) => values[name] ?? "");
}

export function renderEmailTemplate({
  settings: rawSettings,
  contactName,
  company,
  sharedSignals = [],
  matchReason = "",
  senderName = "",
  senderEmail = "",
  kind,
  followUpStep = 2,
}: {
  settings: EmailTemplateSettings;
  contactName: string;
  company: string;
  sharedSignals?: string[];
  matchReason?: string;
  senderName?: string;
  senderEmail?: string;
  kind?: EmailTemplateKind;
  followUpStep?: 2 | 3;
}): EmailTemplateContent {
  const settings = parseEmailTemplateSettings(rawSettings);
  const templateKind = kind ?? settings.style;
  const signalsFromReason = matchReason.replace(/^Shared signals:\s*/i, "").replace(/\.$/, "").split(";");
  const sharedSignal = [...sharedSignals, ...signalsFromReason]
    .map((signal) => signal.trim().replace(/^(?:(?:shared|same)\s+)?(?:school|city|interest|company|community|role|skill|industry)\s*[·:]\s*/i, ""))
    .find(Boolean);
  const safeCompany = company.trim() || "your organization";
  const signalText = sharedSignal || `your work at ${safeCompany}`;
  const safeSenderName = senderName.trim() || "Your name";
  const safeSenderEmail = senderEmail.trim();
  const coreValues: Record<string, string> = {
    firstName: contactName.trim().split(/\s+/)[0] || "there",
    company: safeCompany,
    sharedSignal: signalText,
    connectionLine: sharedSignal
      ? `I noticed we share a thread around ${signalText}.`
      : `I am reaching out for a brief introduction about your work at ${safeCompany}.`,
    senderName: safeSenderName,
    senderEmail: safeSenderEmail,
    followUpContext: followUpStep === 3
      ? `One last note in case a conversation about ${signalText} would be useful. If not, I completely understand.`
      : `I wanted to briefly follow up on my note about ${signalText}. No rush if now is not a good time.`,
  };
  const cta = settings.cta ? renderTokens(settings.cta, coreValues) : "";
  const signOff = settings.signOff
    ? renderTokens(settings.signOff, coreValues)
    : `Best,\n${safeSenderName}${safeSenderEmail ? `\n${safeSenderEmail}` : ""}`;
  const values = { ...coreValues, cta, signOff };
  const template = settings.templates[templateKind];
  const bodyTemplate = template.body;
  const bodyWithClosing = [
    bodyTemplate,
    !bodyTemplate.includes("{{cta}}") && cta ? cta : "",
    !bodyTemplate.includes("{{signOff}}") && signOff ? signOff : "",
  ].filter(Boolean).join("\n\n");

  return {
    subject: renderTokens(template.subject, values).replace(/\s+/g, " ").trim(),
    body: renderTokens(bodyWithClosing, values).replace(/[ \t]+\n/g, "\n").replace(/\n{3,}/g, "\n\n").trim(),
  };
}

export function emailWordCount(value: string) {
  return value.trim().split(/\s+/).filter(Boolean).length;
}