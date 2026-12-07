import assert from "node:assert/strict";
import test from "node:test";
import { withAuthDatabaseFallback } from "../src/lib/auth-database-fallback";

test("auth database fallback logs Prisma errors and allows OAuth callbacks to continue", async () => {
  for (const code of ["P1001", "P2022"]) {
    const warnings: string[] = [];
    const result = await withAuthDatabaseFallback(
      async () => {
        throw Object.assign(new Error("database details should not be logged"), { code });
      },
      "Google user upsert",
      (message) => warnings.push(message),
    );

    assert.equal(result, undefined);
    assert.deepEqual(warnings, [`[auth] Google user upsert failed (${code}); continuing without database-backed auth data.`]);
  }
});

test("auth database fallback returns successful persistence results", async () => {
  const result = await withAuthDatabaseFallback(async () => ({ id: "database-user-id" }), "Google user lookup");
  assert.deepEqual(result, { id: "database-user-id" });
});