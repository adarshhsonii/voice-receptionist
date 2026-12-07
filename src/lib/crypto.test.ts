import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import { test } from "node:test";

process.env.PHI_ENCRYPTION_KEY = randomBytes(32).toString("base64");
const { blindIndex, decrypt, encrypt, normalizePhone } = await import("./crypto");

test("encrypt round-trips, is randomised, and detects tampering", () => {
  const a = encrypt("राहुल +91 98765 43210");
  assert.equal(decrypt(a), "राहुल +91 98765 43210");
  assert.notEqual(a, encrypt("राहुल +91 98765 43210"));
  const bad = Buffer.from(a, "base64");
  bad[bad.length - 1] ^= 1;
  assert.throws(() => decrypt(bad.toString("base64")));
});

test("phone normalisation and blind index agree across formats", () => {
  for (const p of ["+91 98765-43210", "09876543210", "9876543210", "0091 9876543210"])
    assert.equal(normalizePhone(p), "+919876543210", p);
  assert.equal(blindIndex("98765 43210"), blindIndex("+919876543210"));
  assert.notEqual(blindIndex("+919876543211"), blindIndex("+919876543210"));
});
