import { timingSafeEqual } from "node:crypto";
import { after } from "next/server";
import { z } from "zod";
import { blindIndex, encrypt } from "@/lib/crypto";
import { db } from "@/lib/db";
import { notify, summarize } from "@/lib/integrations";
import { upsertPatient, validPhone } from "@/lib/patients";
import { getSettings } from "@/lib/settings";
import { buildAssistant, runTool } from "@/lib/vapi";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

const MAX_BODY = 2_000_000;

function authorized(req: Request): boolean {
  const secret = process.env.VAPI_WEBHOOK_SECRET;
  if (!secret || secret.length < 16) return false; // fail closed
  const given = req.headers.get("x-vapi-secret") ?? req.headers.get("authorization")?.replace(/^Bearer\s+/i, "") ?? "";
  const a = Buffer.from(given), b = Buffer.from(secret);
  return a.length === b.length && timingSafeEqual(a, b);
}

const json = (body: unknown, status = 200) => Response.json(body, { status });

const callSchema = z.object({ id: z.string().min(1).max(100), customer: z.object({ number: z.string().max(40).optional() }).partial().optional() }).passthrough();
const toolCall = z.object({ id: z.string(), name: z.string().optional(), function: z.object({ name: z.string(), arguments: z.unknown() }).optional() }).passthrough();
const msgSchema = z.object({
  type: z.string(),
  call: callSchema.optional(),
  customer: z.object({ number: z.string().max(40).optional() }).partial().optional(),
  toolCallList: z.array(toolCall).optional(),
  toolWithToolCallList: z.array(z.object({ toolCall: toolCall })).optional(),
  endedReason: z.string().max(100).optional(),
  startedAt: z.string().optional(),
  endedAt: z.string().optional(),
  artifact: z.object({ transcript: z.string().optional(), recordingUrl: z.string().url().optional() }).passthrough().optional(),
  analysis: z.object({ summary: z.string().optional() }).passthrough().optional(),
}).passthrough();

// TEST_CALLER_NUMBER stands in for calls with no caller ID (browser test calls). Must be unset in production; `npm run doctor` flags it.
const callerOf = (m: z.infer<typeof msgSchema>) => m.call?.customer?.number ?? m.customer?.number ?? process.env.TEST_CALLER_NUMBER;

const parseArgs = (a: unknown) => {
  if (typeof a !== "string") return a;
  try { return JSON.parse(a); } catch { return null; }
};

const FOLLOW_UP = new Set(["assistant-forwarded-call", "assistant-request-returned-error", "pipeline-error", "silence-timed-out"]);
const date = (s?: string) => { const d = s ? new Date(s) : null; return d && !isNaN(+d) ? d : null; };

export async function POST(req: Request) {
  if (!authorized(req)) return json({ error: "unauthorized" }, 401);
  const raw = await req.text();
  if (raw.length > MAX_BODY) return json({ error: "too large" }, 413);
  let body: unknown;
  try { body = JSON.parse(raw); } catch { return json({ error: "bad json" }, 400); }
  const parsed = z.object({ message: msgSchema }).safeParse(body);
  if (!parsed.success) return json({ error: "bad request" }, 400);
  const m = parsed.data.message;

  try {
    switch (m.type) {
      case "assistant-request": { // 7.5 s budget: one cheap query
        const app = process.env.APP_URL;
        if (!app?.startsWith("https://")) return json({ error: "Sorry, the service is not configured. Please call again later." });
        return json({ assistant: buildAssistant(await getSettings(), `${app}/api/vapi/webhook`, process.env.VAPI_WEBHOOK_SECRET!) });
      }
      case "tool-calls": {
        const phone = callerOf(m);
        const results = await Promise.all((m.toolCallList ?? m.toolWithToolCallList?.map((x) => x.toolCall) ?? []).map(async (t) => {
          const name = t.function?.name ?? t.name ?? "";
          const out = await runTool(name, parseArgs(t.function?.arguments), phone, notify);
          const run = out.after;
          if (run) after(() => run().catch(() => console.error("after_failed", name)));
          return { name, toolCallId: t.id, result: JSON.stringify(out.result) };
        }));
        return json({ results });
      }
      case "end-of-call-report": {
        if (!m.call) return json({ error: "bad request" }, 400);
        await saveCall(m);
        return json({ ok: true });
      }
      default: // status-update and anything else: acknowledge
        return json({ ok: true });
    }
  } catch (e) {
    console.error("webhook_failed", m.type, e instanceof Error ? e.name : "error");
    return json({ error: "internal" }, 500); // 500 lets Vapi retry where it retries
  }
}

async function saveCall(m: z.infer<typeof msgSchema>) {
  const vapiCallId = m.call!.id;
  const phone = callerOf(m);
  const patient = phone && validPhone(phone) ? await upsertPatient(phone) : null;
  const startedAt = date(m.startedAt), endedAt = date(m.endedAt);
  const transcript = m.artifact?.transcript;
  const data = {
    phoneIndex: phone && validPhone(phone) ? blindIndex(phone) : null,
    phoneEnc: phone ? encrypt(phone) : null,
    patientId: patient?.id ?? null,
    startedAt, endedAt,
    durationSec: startedAt && endedAt ? Math.max(0, Math.round((+endedAt - +startedAt) / 1000)) : null,
    endedReason: m.endedReason ?? null,
    transcriptEnc: transcript ? encrypt(transcript) : null,
    recordingUrlEnc: m.artifact?.recordingUrl ? encrypt(m.artifact.recordingUrl) : null,
  };
  // followedUp is create-only so a retried report never resets what staff already cleared
  const row = await db.call.upsert({ where: { vapiCallId }, update: data, create: { vapiCallId, ...data, followedUp: !FOLLOW_UP.has(m.endedReason ?? "") } });
  after(async () => {
    try {
      const summary = (await summarize(transcript ?? "")) ?? m.analysis?.summary ?? null;
      if (summary) await db.call.update({ where: { id: row.id }, data: { summaryEnc: encrypt(summary) } });
    } catch {
      console.error("summary_failed", row.id);
    }
  });
}
