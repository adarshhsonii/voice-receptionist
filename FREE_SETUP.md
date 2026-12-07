# Free test setup

Everything here is free or trial-based, enough to test every feature end to end. A real phone number answering real callers is the only part that costs money (see the end). Free limits change; check each provider's current page.

Put every key in `.env` yourself. Never paste keys in chat, issues or commits.

## 1. Database (Neon or Supabase, free tier)
Create a project, copy the **pooled** URL into `DATABASE_URL` and the **direct** URL into `DIRECT_URL`. Then:
```bash
npm run prisma:deploy && npm run db:seed
```

## 2. Local secrets
```bash
openssl rand -base64 32   # PHI_ENCRYPTION_KEY
openssl rand -base64 48   # AUTH_SECRET
openssl rand -hex 24      # VAPI_WEBHOOK_SECRET
```
Set `ADMIN_EMAIL`, `ADMIN_PASSWORD` (12+ chars), `HUMAN_TRANSFER_NUMBER` (your own mobile is fine for testing).

## 3. Call summaries (Google Gemini, free tier)
Create a key at https://aistudio.google.com/apikey and set `GOOGLE_GENERATIVE_AI_API_KEY`. Leave `OPENAI_API_KEY` empty.

## 4. Public URL
Free option: deploy to Vercel (Hobby is for non-commercial use only) and set `APP_URL` to the `https://` URL. Add the same variables in the Vercel project settings.

## 5. Voice (Vapi trial credits)
1. Create a Vapi account; set `VAPI_API_KEY`.
2. In Vapi, add your ElevenLabs and OpenAI (or other LLM) provider keys (free trial credits exist for new accounts).
3. Set `TEST_CALLER_NUMBER` to a fake E.164 number such as `+919999900000` (testing only).
4. `npm run vapi:test-assistant`, add the printed id as `VAPI_TEST_ASSISTANT_ID`.
5. In the Vapi dashboard open the assistant and press **Talk**. Try: "book a consultation tomorrow at 11", "what are your services", "I want to speak to a person", then speak Hindi.
6. Re-run step 4 daily (the prompt contains today's date).

Check the dashboard afterwards: the call, transcript, summary, appointment and lead should appear.

## 6. WhatsApp (Meta test number, free)
In developers.facebook.com create a Business app, add WhatsApp, use the free test number. Add up to 5 recipient numbers, create and get approved a template named `appointment_update` with body `Hi {{1}}, your appointment on {{2}} is {{3}}.` Set `WHATSAPP_PHONE_NUMBER_ID`, `WHATSAPP_ACCESS_TOKEN` (the temporary token expires daily; create a system-user token for longer tests).

## 7. CRM (optional, free)
Open https://webhook.site, copy your unique URL into `CRM_WEBHOOK_URL`, set any long `CRM_WEBHOOK_SECRET`. Bookings and leads appear there as signed JSON.

## 8. Check, then go live
```bash
npm run doctor
```
**Before real callers:** empty `TEST_CALLER_NUMBER`, import a paid Indian number into Vapi (Exotel, Plivo or Twilio), set `VAPI_PHONE_NUMBER_ID`, run `npm run vapi:setup`, and move hosting off Hobby if this is a business.
