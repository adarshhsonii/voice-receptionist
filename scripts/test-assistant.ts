// Creates (or updates) a saved assistant in Vapi so you can test by voice in the Vapi dashboard
// ("Talk to assistant") without a phone number. Re-run it daily: the prompt contains today's date.
import { buildAssistant } from "../src/lib/vapi";
import { getSettings } from "../src/lib/settings";
try { process.loadEnvFile(); } catch { /* env comes from the shell */ }

const { VAPI_API_KEY: key, APP_URL: app, VAPI_WEBHOOK_SECRET: secret, VAPI_TEST_ASSISTANT_ID: id } = process.env;
if (!key || !app?.startsWith("https://") || !secret) throw new Error("Set VAPI_API_KEY, VAPI_WEBHOOK_SECRET and a public https APP_URL first.");
if (!process.env.TEST_CALLER_NUMBER) console.warn("Warning: TEST_CALLER_NUMBER is empty, so booking tools will say caller ID is unavailable.");

const body = { ...buildAssistant(await getSettings(), `${app}/api/vapi/webhook`, secret), name: "receptionist-test" };
const res = await fetch(`https://api.vapi.ai/assistant${id ? `/${id}` : ""}`, {
  method: id ? "PATCH" : "POST",
  headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
  body: JSON.stringify(body),
});
if (!res.ok) throw new Error(`Vapi responded ${res.status}: ${(await res.text()).slice(0, 400)}`);
const out = (await res.json()) as { id: string };
console.log(id ? "Updated" : "Created", "test assistant:", out.id, id ? "" : "\nAdd VAPI_TEST_ASSISTANT_ID=" + out.id + " to .env, then open it in the Vapi dashboard and press Talk.");
process.exit(0);
