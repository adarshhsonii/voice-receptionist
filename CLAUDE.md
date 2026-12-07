# AI Voice Receptionist

24/7 Hindi/English phone receptionist for a healthcare and medical tourism business, plus an admin dashboard.

## Stack

- Next.js 15 App Router + TypeScript (strict, ESM), Tailwind. One app serves the dashboard and webhooks.
- Postgres + Prisma. Local Postgres in dev; Supabase or Neon in production.
- Vapi for telephony bridging, speech-to-text, LLM loop, text-to-speech and barge-in.
- Indian phone number imported into Vapi from Exotel, Plivo or Twilio.
- Meta WhatsApp Cloud API, signed CRM webhook, OpenAI for call summaries (AI SDK 7).
- Deploy on Vercel, Node.js runtime (no Edge runtime in routes).

## Commands

```bash
npm run dev              # dashboard on :3000
npm test                 # unit tests (node:test via tsx)
npm run build            # prisma generate + next build
npm run prisma:migrate   # create/apply a migration in dev
npm run prisma:deploy    # apply migrations in production
npm run db:seed          # first admin + starter FAQs
npm run vapi:setup       # point the Vapi phone number at this app
```

## Layout

| Path | Holds |
|---|---|
| `prisma/` | schema, migrations, seed |
| `src/lib/` | domain logic: crypto, booking, patients, settings, voice agent, integrations, auth |
| `src/app/api/vapi/webhook/` | the only inbound integration endpoint |
| `src/app/(dash)/` | dashboard pages and their server actions |
| `scripts/` | one-off operational scripts |

## Call flow

1. Vapi sends `assistant-request`; the app builds the assistant from current DB settings, so dashboard edits apply to the next call.
2. During the call Vapi sends `tool-calls` (FAQs, services, slots, book, reschedule, cancel, lead capture). Human handoff uses Vapi's `transferCall` tool.
3. `end-of-call-report` stores the transcript and summary, then runs follow-ups after the response is sent.

## Rules that must not be broken

- **Patient data is encrypted at rest.** Names, phones, emails, requirements, notes, transcripts, summaries and recording URLs go through `encrypt()` in `src/lib/crypto.ts`. Look patients up by `blindIndex(phone)`, never by plaintext.
- **No PHI in logs**, error messages or URLs. Log ids only.
- **The AI never diagnoses, prescribes, or promises outcomes, prices or visa approval.** These guardrails live in code and are not editable from the dashboard.
- **Caller identity comes from caller ID, not from the model.** Viewing, rescheduling or cancelling appointments is limited to the calling number.
- **Every dashboard page and server action calls `requireUser()`.** Middleware is a first filter, not the only check.
- **Webhook requests are authenticated** with a constant-time compare against `VAPI_WEBHOOK_SECRET`. Fail closed if it is unset.
- **Validate all external input with zod** (webhook arguments, forms).
- Secrets only in `.env` (git-ignored). New variables go in `.env.example`.
- Access to transcripts and all changes by staff are written to the audit log.

## Conventions

- Smallest code that works: stdlib and platform first, no new dependency for a few lines.
- Server components and server actions; no separate REST layer for the dashboard.
- Times are stored in UTC and shown/spoken in `CLINIC_TIMEZONE`.
- Non-trivial logic gets a `*.test.ts` beside it.
- Deliberate shortcuts carry a `ponytail:` comment naming the ceiling.
