import assert from "node:assert/strict";
import test from "node:test";
import { parseDirectoryProfileRequest } from "../src/lib/directory-profile-request";

const validRequest = {
  requestType: "REMOVE",
  name: "Asha Rao",
  email: "Asha.Rao@example.com",
  profileUrl: "https://example.com/profile/asha",
  message: "Please remove the profile listed for Asha Rao at Sample Labs.",
};

test("validates and normalizes directory profile requests", () => {
  assert.deepEqual(parseDirectoryProfileRequest(validRequest), {
    ...validRequest,
    email: "asha.rao@example.com",
  });
});

test("rejects unsafe URLs and incomplete or oversized request fields", () => {
  assert.equal(parseDirectoryProfileRequest({ ...validRequest, profileUrl: "http://example.com/profile" }), null);
  assert.equal(parseDirectoryProfileRequest({ ...validRequest, profileUrl: "https://user:pass@example.com/profile" }), null);
  assert.equal(parseDirectoryProfileRequest({ ...validRequest, email: "not-an-email" }), null);
  assert.equal(parseDirectoryProfileRequest({ ...validRequest, message: "short" }), null);
  assert.equal(parseDirectoryProfileRequest({ ...validRequest, name: "A".repeat(121) }), null);
});

test("silently accepts the honeypot case without producing a request", () => {
  assert.equal(parseDirectoryProfileRequest({ ...validRequest, website: "bot-filled-value" }), "spam");
});