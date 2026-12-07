// Points your Vapi phone number at this app. Run after deploying: npm run vapi:setup
try { process.loadEnvFile(); } catch { /* env comes from the shell */ }

const { VAPI_API_KEY: key, VAPI_PHONE_NUMBER_ID: id, APP_URL: app, VAPI_CREDENTIAL_ID: credentialId } = process.env;
if (!key || !id || !app) throw new Error("Set VAPI_API_KEY, VAPI_PHONE_NUMBER_ID and APP_URL first.");
if (!app.startsWith("https://")) throw new Error("APP_URL must be a public https URL (use a tunnel for local testing).");

// No assistantId: Vapi then sends `assistant-request`, so dashboard edits apply to the next call.
const res = await fetch(`https://api.vapi.ai/phone-number/${id}`, {
  method: "PATCH",
  headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
  // ponytail: if Vapi rejects the unset assistantId, clear it in the dashboard. credentialId = the Bearer credential
  // (header X-Vapi-Secret, token = VAPI_WEBHOOK_SECRET) you created in Vapi > Integrations.
  body: JSON.stringify({ assistantId: null, server: { url: `${app}/api/vapi/webhook`, timeoutSeconds: 20, ...(credentialId && { credentialId }) } }),
});
if (!res.ok) throw new Error(`Vapi responded ${res.status}: ${(await res.text()).slice(0, 300)}`);
console.log("Phone number now sends events to", `${app}/api/vapi/webhook`);
export {};
