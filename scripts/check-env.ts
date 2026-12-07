// Run before deploying: npm run doctor. Prints what is missing; never prints values.
try { process.loadEnvFile(); } catch { /* env comes from the shell */ }

const need: [string, (v: string) => string | null][] = [
  ["DATABASE_URL", (v) => (v.startsWith("postgres") ? null : "must be a postgres URL")],
  ["DIRECT_URL", (v) => (v.startsWith("postgres") ? null : "must be a postgres URL")],
  ["PHI_ENCRYPTION_KEY", (v) => (Buffer.from(v, "base64").length === 32 ? null : "must be 32 bytes, base64")],
  ["AUTH_SECRET", (v) => (v.length >= 32 ? null : "min 32 chars")],
  ["APP_URL", (v) => (v.startsWith("https://") ? null : "must be https in production")],
  ["VAPI_WEBHOOK_SECRET", (v) => (v.length >= 16 ? null : "min 16 chars")],
  ["VAPI_API_KEY", () => null],
  ["VAPI_PHONE_NUMBER_ID", () => null],
  ["HUMAN_TRANSFER_NUMBER", (v) => (/^\+\d{8,15}$/.test(v) ? null : "E.164, e.g. +919876543210")],
];
const optional = ["WHATSAPP_PHONE_NUMBER_ID", "WHATSAPP_ACCESS_TOKEN", "CRM_WEBHOOK_URL", "CRM_WEBHOOK_SECRET", "VAPI_VOICE_ID"];

let bad = 0;
if (!process.env.OPENAI_API_KEY && !process.env.GOOGLE_GENERATIVE_AI_API_KEY) { bad++; console.log("✗ Summaries need GOOGLE_GENERATIVE_AI_API_KEY (free) or OPENAI_API_KEY"); }
if (process.env.TEST_CALLER_NUMBER) { bad++; console.log("✗ TEST_CALLER_NUMBER must be empty in production (it lets anonymous calls act as that number)"); }
for (const [k, check] of need) {
  const v = process.env[k];
  const problem = !v ? "missing" : check(v);
  if (problem) { bad++; console.log(`✗ ${k}: ${problem}`); } else console.log(`✓ ${k}`);
}
for (const k of optional) console.log(`${process.env[k] ? "✓" : "-"} ${k} (optional: feature is skipped if unset)`);
if (process.env.PHI_ENCRYPTION_KEY && process.env.PHI_ENCRYPTION_KEY === process.env.AUTH_SECRET) { bad++; console.log("✗ PHI_ENCRYPTION_KEY and AUTH_SECRET must differ"); }
process.exit(bad ? 1 : 0);
