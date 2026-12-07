import assert from "node:assert/strict";
import test from "node:test";
import {
  DEFAULT_EMAIL_TEMPLATE_SETTINGS,
  emailWordCount,
  parseEmailTemplateSettings,
  renderEmailTemplate,
} from "../src/lib/email-template";

test("email template settings default safely for missing or invalid values", () => {
  assert.deepEqual(parseEmailTemplateSettings(null), DEFAULT_EMAIL_TEMPLATE_SETTINGS);
  assert.deepEqual(parseEmailTemplateSettings({ style: "unknown", signOff: 42 }), DEFAULT_EMAIL_TEMPLATE_SETTINGS);
});

test("email template settings retain valid style, custom closings, and editable templates", () => {
  const parsed = parseEmailTemplateSettings({
    style: "REFERRAL_ASK",
    signOff: "  Best,\nAlex\u0000 ",
    cta: "  Could we chat?  ",
    templates: { REFERRAL_ASK: { subject: "Advice from {{company}}", body: "Hi {{firstName}},\n\n{{connectionLine}}" } },
  });

  assert.equal(parsed.style, "REFERRAL_ASK");
  assert.equal(parsed.signOff, "Best,\nAlex");
  assert.equal(parsed.cta, "Could we chat?");
  assert.deepEqual(parsed.templates.REFERRAL_ASK, { subject: "Advice from {{company}}", body: "Hi {{firstName}},\n\n{{connectionLine}}" });
  assert.deepEqual(parsed.templates.COFFEE_CHAT, DEFAULT_EMAIL_TEMPLATE_SETTINGS.templates.COFFEE_CHAT);
  assert.equal(parseEmailTemplateSettings({ cta: "x".repeat(200) }).cta.length, 160);
});

test("email templates render grounded contact details and custom closings", () => {
  const settings = parseEmailTemplateSettings({
    ...DEFAULT_EMAIL_TEMPLATE_SETTINGS,
    style: "COFFEE_CHAT",
    cta: "Could we chat next week?",
    signOff: "Best,\n{{senderName}}",
    templates: {
      ...DEFAULT_EMAIL_TEMPLATE_SETTINGS.templates,
      COFFEE_CHAT: { subject: "Hello {{firstName}} at {{company}}", body: "{{connectionLine}}\n\n{{cta}}\n\n{{signOff}}" },
    },
  });
  const rendered = renderEmailTemplate({
    settings,
    contactName: "Priya Nair",
    company: "Razorpay",
    sharedSignals: ["Industry · Fintech"],
    senderName: "Anand",
    senderEmail: "anand@example.org",
  });

  assert.equal(rendered.subject, "Hello Priya at Razorpay");
  assert.match(rendered.body, /share a thread around Fintech/);
  assert.match(rendered.body, /Could we chat next week\?/);
  assert.match(rendered.body, /Best,\nAnand/);
  assert.doesNotMatch(rendered.body, /\{\{/);
  const defaultSignature = renderEmailTemplate({
    settings: DEFAULT_EMAIL_TEMPLATE_SETTINGS,
    contactName: "Priya Nair",
    company: "Razorpay",
    sharedSignals: ["Fintech"],
    senderName: "Anand",
    senderEmail: "anand@example.org",
  });
  assert.match(defaultSignature.body, /Best,\nAnand\nanand@example\.org/);
});

test("follow-up templates render distinct Day 4 and Day 9 messages without requiring AI", () => {
  const dayFour = renderEmailTemplate({
    settings: DEFAULT_EMAIL_TEMPLATE_SETTINGS,
    contactName: "Maya Shah",
    company: "CRED",
    sharedSignals: ["Fintech"],
    senderName: "Anand",
    kind: "FOLLOW_UP",
    followUpStep: 2,
  });
  const dayNine = renderEmailTemplate({
    settings: DEFAULT_EMAIL_TEMPLATE_SETTINGS,
    contactName: "Maya Shah",
    company: "CRED",
    sharedSignals: ["Fintech"],
    senderName: "Anand",
    kind: "FOLLOW_UP",
    followUpStep: 3,
  });

  assert.match(dayFour.body, /briefly follow up/);
  assert.match(dayNine.body, /One last note/);
  assert.ok(emailWordCount(dayFour.subject) + emailWordCount(dayFour.body) < 60);
  assert.ok(emailWordCount(dayNine.subject) + emailWordCount(dayNine.body) < 60);
});