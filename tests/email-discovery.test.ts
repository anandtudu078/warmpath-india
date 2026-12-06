import assert from "node:assert/strict";
import test from "node:test";
import {
  detectMxProvider,
  generateEmailPermutations,
  isPublicIPv4,
  sanitizeEmailDomain,
} from "../src/lib/email-discovery";

test("generates ranked common address permutations from normalized names", () => {
  assert.deepEqual(generateEmailPermutations("Ada", "Lovelace", "example.org"), [
    "ada@example.org",
    "ada.lovelace@example.org",
    "a.lovelace@example.org",
    "adalovelace@example.org",
  ]);
  assert.deepEqual(generateEmailPermutations(" Anne-Marie ", "O'Neil", "https://WWW.Example.org/contact"), [
    "annemarie@example.org",
    "annemarie.oneil@example.org",
    "a.oneil@example.org",
    "annemarieoneil@example.org",
  ]);
});

test("omits candidate addresses that exceed email local-part limits", () => {
  const longFirstName = "a".repeat(65);
  assert.deepEqual(generateEmailPermutations(longFirstName, "Lovelace", "example.org"), [
    "a.lovelace@example.org",
  ]);
});

test("sanitizes website input and rejects unsafe or malformed domains", () => {
  assert.equal(sanitizeEmailDomain("HTTPS://www.Example.org/contact?source=test"), "example.org");
  assert.equal(sanitizeEmailDomain("example.org/path"), "example.org");
  assert.equal(sanitizeEmailDomain("127.0.0.1"), null);
  assert.equal(sanitizeEmailDomain("https://user@example.org"), null);
  assert.equal(sanitizeEmailDomain("localhost"), null);
});

test("detects common MX providers and treats unknown MX hosts as custom SMTP", () => {
  assert.equal(detectMxProvider(["alt1.aspmx.l.google.com."]), "Google Workspace");
  assert.equal(detectMxProvider(["company-com.mail.protection.outlook.com"]), "Microsoft 365");
  assert.equal(detectMxProvider(["mx.zoho.in"]), "Zoho");
  assert.equal(detectMxProvider(["mx.mailhost.example.net"]), "Custom SMTP");
  assert.equal(detectMxProvider([]), "Unknown");
});

test("public IPv4 validation excludes private, local, and documentation ranges", () => {
  assert.equal(isPublicIPv4("8.8.8.8"), true);
  assert.equal(isPublicIPv4("10.0.0.1"), false);
  assert.equal(isPublicIPv4("169.254.10.1"), false);
  assert.equal(isPublicIPv4("192.0.2.10"), false);
  assert.equal(isPublicIPv4("::1"), false);
});