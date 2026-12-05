import assert from "node:assert/strict";
import test from "node:test";
import { DEFAULT_EMAIL_TEMPLATE_SETTINGS, parseEmailTemplateSettings } from "../src/lib/email-template";

test("email template settings default safely for missing or invalid values", () => {
  assert.deepEqual(parseEmailTemplateSettings(null), DEFAULT_EMAIL_TEMPLATE_SETTINGS);
  assert.deepEqual(parseEmailTemplateSettings({ style: "unknown", signOff: 42 }), DEFAULT_EMAIL_TEMPLATE_SETTINGS);
});

test("email template settings retain a valid style and clean bounded custom closings", () => {
  const parsed = parseEmailTemplateSettings({
    style: "REFERRAL_ASK",
    signOff: "  Best,\nAlex\u0000 ",
    cta: "  Could we chat?  ",
  });

  assert.deepEqual(parsed, {
    style: "REFERRAL_ASK",
    signOff: "Best, Alex",
    cta: "Could we chat?",
  });
  assert.equal(parseEmailTemplateSettings({ cta: "x".repeat(200) }).cta.length, 160);
});