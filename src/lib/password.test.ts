import assert from "node:assert/strict";
import { test } from "node:test";
import { hashPassword, verifyPassword } from "./password";

test("accepts the right password only", () => {
  const stored = hashPassword("correct horse battery");
  assert.ok(verifyPassword("correct horse battery", stored));
  assert.ok(!verifyPassword("wrong password", stored));
  assert.notEqual(stored, hashPassword("correct horse battery")); // salted
});

test("rejects malformed stored values", () => {
  for (const stored of ["", "nocolon", "a:", ":b", "c2FsdA==:c2hvcnQ="]) {
    assert.ok(!verifyPassword("anything", stored), stored);
  }
});
