import assert from "node:assert/strict";
import test from "node:test";
import { parseContactsCsv } from "../src/lib/contact-csv";

test("parses quoted CSV fields and delimited interests, skills, and tags", () => {
  const result = parseContactsCsv([
    "\uFEFFname,email,role,company,location,school,interests,tags,skills,industry",
    '"Rao, Anika",anika@example.com,Investor,"North, Star",Mumbai,INSEAD,"fintech; climate","alumni|founder","Python, financial modeling",Fintech',
  ].join("\r\n"));

  assert.deepEqual(result.invalidRows, []);
  assert.equal(result.contacts.length, 1);
  assert.equal(result.contacts[0].name, "Rao, Anika");
  assert.equal(result.contacts[0].company, "North, Star");
  assert.deepEqual(result.contacts[0].interests, ["fintech", "climate"]);
  assert.deepEqual(result.contacts[0].tags, ["alumni", "founder"]);
  assert.deepEqual(result.contacts[0].skills, ["Python", "financial modeling"]);
  assert.equal(result.contacts[0].industry, "Fintech");
});

test("reports invalid rows and rejects malformed CSV headers or quotes", () => {
  const result = parseContactsCsv("name,email\nValid Person,valid@example.com\nMissing Email,");

  assert.equal(result.contacts.length, 1);
  assert.deepEqual(result.invalidRows, [3]);
  assert.throws(() => parseContactsCsv("name,role\nAlex,Investor"), /name and email/);
  assert.throws(() => parseContactsCsv('name,email\n"Alex,alex@example.com'), /unclosed quoted/);
});