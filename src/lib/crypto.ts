import {
  createCipheriv,
  createDecipheriv,
  createHmac,
  randomBytes,
} from "node:crypto";

// AES-256-GCM encryption for PHI at rest + deterministic HMAC blind index for lookups.
// Key: PHI_ENCRYPTION_KEY, 32 bytes base64 (openssl rand -base64 32). Fail closed if absent/wrong length.

const ALGO = "aes-256-gcm";
const IV_LEN = 12; // GCM standard nonce
const TAG_LEN = 16;

let cachedKey: Buffer | null = null;

function key(): Buffer {
  if (cachedKey) return cachedKey;
  const raw = process.env.PHI_ENCRYPTION_KEY;
  if (!raw) throw new Error("PHI_ENCRYPTION_KEY is not set");
  const buf = Buffer.from(raw, "base64");
  if (buf.length !== 32)
    throw new Error("PHI_ENCRYPTION_KEY must decode to 32 bytes");
  cachedKey = buf;
  return buf;
}

/** Encrypt plaintext. Output: base64(iv | tag | ciphertext). */
export function encrypt(plaintext: string): string {
  const iv = randomBytes(IV_LEN);
  const cipher = createCipheriv(ALGO, key(), iv);
  const ct = Buffer.concat([cipher.update(plaintext, "utf8"), cipher.final()]);
  const tag = cipher.getAuthTag();
  return Buffer.concat([iv, tag, ct]).toString("base64");
}

/** Decrypt what encrypt() produced. Throws on tampering (bad auth tag). */
export function decrypt(payload: string): string {
  const buf = Buffer.from(payload, "base64");
  const iv = buf.subarray(0, IV_LEN);
  const tag = buf.subarray(IV_LEN, IV_LEN + TAG_LEN);
  const ct = buf.subarray(IV_LEN + TAG_LEN);
  const decipher = createDecipheriv(ALGO, key(), iv);
  decipher.setAuthTag(tag);
  return Buffer.concat([decipher.update(ct), decipher.final()]).toString("utf8");
}

/**
 * Deterministic lookup key for a phone number. Same input → same output, so we
 * can index/query without storing plaintext. Normalizes to digits (keeping a
 * leading +) before hashing, so "+91 98765 43210" and "+919876543210" match.
 */
export function blindIndex(phone: string): string {
  const normalized = normalizePhone(phone);
  // separate subkey so the encryption key itself never signs anything
  const sub = createHmac("sha256", key()).update("blind-index-v1").digest();
  return createHmac("sha256", sub).update(normalized).digest("hex");
}

/** E.164-ish: "+" and digits only. 10 digits → India (+91); "00"/"0" prefixes handled. */
export function normalizePhone(phone: string): string {
  const t = phone.trim();
  let digits = t.replace(/\D/g, "");
  if (t.startsWith("+")) return "+" + digits;
  if (digits.startsWith("00")) return "+" + digits.slice(2);
  if (digits.length === 11 && digits.startsWith("0")) digits = digits.slice(1);
  if (digits.length === 10) return "+91" + digits; // ponytail: India default; make configurable if you serve other countries
  return "+" + digits;
}
