# AI Voice Receptionist

24/7 Hindi/English phone receptionist for healthcare and medical tourism, with an admin dashboard.
Callers are answered by Vapi (telephony + speech + LLM). This app supplies the brain: settings, FAQs, booking, leads, summaries, WhatsApp and CRM sync.

Testing without paying: see [FREE_SETUP.md](FREE_SETUP.md).

## What you must provide (nothing is hardcoded; all in `.env`, see `.env.example`)

| Need | Paid? | Variables |
|---|---|---|
| Postgres (Supabase, Neon, RDS…) | free tier ok | `DATABASE_URL`, `DIRECT_URL` |
| Two generated secrets | free | `PHI_ENCRYPTION_KEY` (`openssl rand -base64 32`), `AUTH_SECRET` (`openssl rand -base64 48`) |
| First admin | free | `ADMIN_EMAIL`, `ADMIN_PASSWORD` (12+ chars) |
| **Vapi** account | paid per minute | `VAPI_API_KEY`, `VAPI_WEBHOOK_SECRET`, `VAPI_PHONE_NUMBER_ID`, optional `VAPI_CREDENTIAL_ID`, `VAPI_VOICE_ID` |
| **Indian phone number** (Exotel, Plivo or Twilio) imported into Vapi | paid | via Vapi dashboard |
| **ElevenLabs** (voice) and **OpenAI** (LLM) keys added inside Vapi | paid | Vapi dashboard > Providers |
| Call summaries | Gemini free tier, or OpenAI paid | `GOOGLE_GENERATIVE_AI_API_KEY` or `OPENAI_API_KEY` |
| **WhatsApp Cloud API** + an approved template (3 body variables: name, date/time, status) | per conversation | `WHATSAPP_*` |
| CRM webhook endpoint (optional) | depends | `CRM_WEBHOOK_URL`, `CRM_WEBHOOK_SECRET` |
| Human receptionist number | n/a | `HUMAN_TRANSFER_NUMBER` |
| Hosting (Vercel) | free/paid | `APP_URL` = public https URL |

India: check TRAI/DLT and call-recording consent rules for your number type. The greeting discloses AI and recording.

## Run locally

```bash
npm install
cp .env.example .env        # fill in the required block
npm run prisma:migrate && npm run db:seed
npm run dev                 # http://localhost:3000, sign in with ADMIN_EMAIL
npm test
```

## Deploy

1. Create the database; set all variables in Vercel (`vercel env`), never in git.
2. `npm run prisma:deploy` against production (`DIRECT_URL`), then `npm run db:seed` once.
3. Deploy (`npm run build` runs `prisma generate`). Node.js runtime, no Edge.
4. In Vapi: import your number; optionally create a Bearer credential (header `X-Vapi-Secret`, token = `VAPI_WEBHOOK_SECRET`) and put its id in `VAPI_CREDENTIAL_ID`.
5. `npm run vapi:setup` points the number at `APP_URL/api/vapi/webhook`.
6. Sign in, set business name, hours, services and FAQs under *AI settings*, then place a test call.

## Operations

- `npm run doctor` checks required variables (never prints values); run it with production env before deploying.
- `GET /api/health` returns `{ok}` for uptime monitors.
- `npm run purge` deletes transcripts, summaries, recording links and phone numbers from calls older than `RETENTION_DAYS`; a Vercel cron runs it daily via `/api/cron/purge` (needs `CRON_SECRET`).
- `NEW_USER_EMAIL=… NEW_USER_PASSWORD=… npm run user:set` adds a staff user or resets a password.
- Use your database's **pooled** connection string for `DATABASE_URL` (e.g. Supabase pooler with `?pgbouncer=true`) and the direct one for `DIRECT_URL`.
- CI (`.github/workflows/ci.yml`) runs typecheck, tests and build on every push.

## Security model

- Patient names, phones, emails, requirements, notes, transcripts, summaries and recording URLs are AES-256-GCM encrypted; lookups use an HMAC blind index. **Back up `PHI_ENCRYPTION_KEY`: losing it makes the data unreadable.**
- Webhook requires the shared secret (constant-time compare, fails closed). Callers can only see or change appointments for the number they call from.
- Dashboard: signed 12 h cookie, every page/action re-checks the user, login throttled (5 failures / 15 min), transcript views and all changes are in the audit log, security headers set.
- The AI's safety rules (no diagnosis, no promises, emergency to 112) are fixed in `src/lib/vapi.ts` and cannot be edited from the dashboard.
- Logs contain ids and error names only.

## Not verified against live services (no keys yet)

Test on the first real call and adjust `buildAssistant` in `src/lib/vapi.ts` if Vapi rejects a field: Deepgram `nova-3` with `language: "multi"` for Hindi/English, the ElevenLabs voice, the inline `transferCall` tool shape, `stopSpeakingPlan`, and clearing `assistantId` in `vapi:setup`. WhatsApp delivery and CRM posting are implemented to Meta's and the signed-JSON spec but untested live.

## Known limits

No UI to erase one patient (delete rows in the database on request); 5 failed logins lock that email for 15 min (a stranger can lock the admin out; add IP limiting at the firewall); lists show the latest 100-200 rows; One booking per start time (no capacity > 1); India (+91) assumed for 10-digit numbers; no CSP header; `npm audit` still lists build-time issues in the Prisma CLI and Next's bundled PostCSS (not reachable at runtime).
