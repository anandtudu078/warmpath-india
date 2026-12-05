export const EMAIL_TEMPLATE_STORAGE_KEY = "warmpath.email-template.v1";

export const EMAIL_TEMPLATE_STYLES = ["COFFEE_CHAT", "REFERRAL_ASK", "DIRECT_INTRO"] as const;

export type EmailTemplateStyle = (typeof EMAIL_TEMPLATE_STYLES)[number];

export type EmailTemplateSettings = {
  style: EmailTemplateStyle;
  signOff: string;
  cta: string;
};

export const DEFAULT_EMAIL_TEMPLATE_SETTINGS: EmailTemplateSettings = {
  style: "COFFEE_CHAT",
  signOff: "",
  cta: "",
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

  return value.replace(/[\u0000-\u001f\u007f]/g, " ").replace(/\s+/g, " ").trim().slice(0, 160);
}

export function parseEmailTemplateSettings(value: unknown): EmailTemplateSettings {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    return { ...DEFAULT_EMAIL_TEMPLATE_SETTINGS };
  }

  const settings = value as Record<string, unknown>;

  return {
    style: EMAIL_TEMPLATE_STYLES.includes(settings.style as EmailTemplateStyle)
      ? settings.style as EmailTemplateStyle
      : DEFAULT_EMAIL_TEMPLATE_SETTINGS.style,
    signOff: cleanOptionalText(settings.signOff),
    cta: cleanOptionalText(settings.cta),
  };
}