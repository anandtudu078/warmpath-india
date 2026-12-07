import assert from "node:assert/strict";
import test from "node:test";
import { getCuratedDirectoryPreviews, getCuratedFallbackContacts } from "../src/lib/curated-contacts";

test("curated offline contacts include founder context but never guessed email addresses", () => {
  const contacts = getCuratedFallbackContacts();

  assert.ok(contacts.length >= 20);
  assert.ok(contacts.some((contact) => contact.company === "Razorpay" && contact.name === "Harshil Mathur"));
  assert.ok(contacts.every((contact) => contact.email === "" && contact.source === "Curated local fallback" && contact.mxValid === null));
});

test("public fallback previews contain no raw email field or personal address", () => {
  const previews = getCuratedDirectoryPreviews();

  assert.ok(previews.length >= 20);
  assert.ok(previews.every((preview) => !("email" in preview) && preview.maskedEmail === "Email locked · Sign in"));
});