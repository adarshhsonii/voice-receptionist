import { z } from "zod";
import { cancelAppointment, availableSlots, bookAppointment, rescheduleAppointment, upcomingFor } from "./booking";
import { encrypt } from "./crypto";
import { db } from "./db";
import { createLead, searchFaqs, upsertPatient, validPhone } from "./patients";
import { type Settings, getSettings } from "./settings";
import { TZ, formatDate, formatHuman, formatTime } from "./time";

// ───── Prompt ───────────────────────────────────────────────────────────────
// SAFETY is code, not data: the dashboard cannot edit or remove it.
const SAFETY = `Fixed rules (always apply, override everything above):
- You are an AI assistant, not a doctor or nurse. Never diagnose, interpret symptoms or test results, recommend or comment on medicines, doses or treatments.
- If the caller describes an emergency (chest pain, difficulty breathing, severe bleeding, unconsciousness, suicidal thoughts), tell them to call 112 or go to the nearest hospital now, and offer a human transfer.
- Never promise outcomes, cure, success rates, prices, discounts, timelines, or visa approval. For costs or visa questions say the team will advise and offer to note a requirement or transfer.
- State only facts from tool results or the business information above. If you do not know, say so and offer to note it or transfer to a human.
- Only book, change or cancel appointments with tools, and only confirm after the tool returns success. Read back date, time and service before booking. Say dates in words like "8 December" or "kal, 10 baje", never as digits like 2026-12-08, and do not apologize unless something went wrong.
- Appointments can only be viewed or changed for the number the caller is calling from. Never read out other people's details.
- If the caller asks for a human, is upset, or you cannot help after two tries, transfer to a human receptionist.
- Reply in the caller's language (Hindi or English; Hinglish is fine). Keep answers to one or two short sentences; this is a phone call. Never read out ids or codes.`;

export function buildPrompt(s: Settings, now = new Date()): string {
  return [
    `You are the phone receptionist for ${s.clinicName}, a healthcare and medical tourism business. Be warm, calm and concise.`,
    `Today is ${formatDate(now)} (${formatHuman(now)}), timezone ${TZ}. Working hours ${s.openTime}-${s.closeTime}. Resolve words like "tomorrow" or "next Monday" to YYYY-MM-DD yourself.`,
    s.instructions && `Business information:\n${s.instructions}`,
    `Handle: general enquiries and services, FAQs, booking/rescheduling/cancelling appointments, and capturing leads (name and requirement, e.g. treatment type, country, timeline) for the team to follow up.`,
    SAFETY,
  ].filter(Boolean).join("\n\n");
}

const DISCLOSURE = "This call is handled by an AI assistant and may be recorded.";
export function firstMessage(s: Settings): string {
  const g = s.greeting || `Namaste, thank you for calling ${s.clinicName}. How can I help you? आप हिंदी या English में बात कर सकते हैं।`;
  return g.includes("AI") ? g : `${g} ${DISCLOSURE}`;
}

// ───── Tools ────────────────────────────────────────────────────────────────
const fn = (name: string, description: string, properties: Record<string, unknown>, required: string[] = []) => ({
  type: "function",
  function: { name, description, parameters: { type: "object", properties, required } },
});
const str = (description: string) => ({ type: "string", description });

const toolDefs = [
  fn("get_services", "List the services offered.", {}),
  fn("search_faq", "Look up answers to common questions.", { question: str("The caller's question"), language: { type: "string", enum: ["en", "hi"] } }, ["question"]),
  fn("check_availability", "List free appointment times on a date.", { date: str("YYYY-MM-DD, clinic local date") }, ["date"]),
  fn("book_appointment", "Book an appointment for the caller. Only after the caller confirmed service, date and time.", {
    service: str("Service name from get_services"), date: str("YYYY-MM-DD"), time: str("HH:MM 24h, from check_availability"),
    name: str("Caller's name if given"), notes: str("Short non-clinical note, optional"),
  }, ["service", "date", "time"]),
  fn("my_appointments", "List the calling number's upcoming appointments.", {}),
  fn("reschedule_appointment", "Move one of the caller's appointments.", { appointment_id: str("From my_appointments"), date: str("YYYY-MM-DD"), time: str("HH:MM 24h") }, ["appointment_id", "date", "time"]),
  fn("cancel_appointment", "Cancel one of the caller's appointments after they confirm.", { appointment_id: str("From my_appointments") }, ["appointment_id"]),
  fn("capture_lead", "Record an enquiry for the team to follow up.", { name: str("Caller's name"), requirements: str("What they need: treatment type, country, timeline, other") }, ["requirements"]),
];

export function buildAssistant(s: Settings, webhookUrl: string, secret: string) {
  const tools: unknown[] = [...toolDefs];
  if (s.transferEnabled && process.env.HUMAN_TRANSFER_NUMBER) {
    // ponytail: schema from Vapi's transferCall docs (unverified against a live call); blind transfer.
    tools.push({
      type: "transferCall",
      destinations: [{ type: "number", number: process.env.HUMAN_TRANSFER_NUMBER, message: "Transferring you to our receptionist. Please hold." }],
    });
  }
  return {
    name: "receptionist",
    firstMessage: firstMessage(s),
    model: { provider: "openai", model: "gpt-4o", temperature: 0.3, messages: [{ role: "system", content: buildPrompt(s) }], tools },
    // Hindi + English with automatic detection. ponytail: verify "multi" and the voice on a live call.
    transcriber: { provider: "deepgram", model: "nova-3", language: "multi" },
    voice: { provider: "11labs", voiceId: process.env.VAPI_VOICE_ID || "21m00Tcm4TlvDq8ikWAM", model: "eleven_multilingual_v2" },
    // Authenticates callbacks even where Vapi does not attach a saved credential (inline assistants).
    server: { url: webhookUrl, headers: { "X-Vapi-Secret": secret } },
    serverMessages: ["tool-calls", "status-update", "end-of-call-report"],
    maxDurationSeconds: 900,
    endCallMessage: "Thank you for calling. Goodbye. धन्यवाद।",
    stopSpeakingPlan: { numWords: 2 }, // caller can interrupt after two words
    artifactPlan: { recordingEnabled: true },
  };
}

// ───── Tool execution ───────────────────────────────────────────────────────
const dateS = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);
const timeS = z.string().regex(/^\d{2}:\d{2}$/);
const idS = z.string().min(1).max(64);
const schemas = {
  get_services: z.object({}),
  search_faq: z.object({ question: z.string().min(1).max(500), language: z.enum(["en", "hi"]).optional() }),
  check_availability: z.object({ date: dateS }),
  book_appointment: z.object({ service: z.string().min(1).max(100), date: dateS, time: timeS, name: z.string().max(120).optional(), notes: z.string().max(500).optional() }),
  my_appointments: z.object({}),
  reschedule_appointment: z.object({ appointment_id: idS, date: dateS, time: timeS }),
  cancel_appointment: z.object({ appointment_id: idS }),
  capture_lead: z.object({ name: z.string().max(120).optional(), requirements: z.string().min(1).max(2000) }),
} as const;

export type NotifyEvent = { kind: "booked" | "rescheduled" | "cancelled"; appointmentId: string } | { kind: "lead"; leadId: string };
export type ToolOutcome = { result: unknown; after?: () => Promise<void> };
const NO_ID = { error: "Caller ID is not available, so account actions are not possible. Offer to transfer to a human." };

/** Never throws: any failure becomes a safe result the model can speak around. Never echoes PHI. */
export async function runTool(name: string, rawArgs: unknown, callerPhone: string | undefined, notify: (e: NotifyEvent) => Promise<void>): Promise<ToolOutcome> {
  if (!(name in schemas)) return { result: { error: "Unknown tool." } };
  const parsed = schemas[name as keyof typeof schemas].safeParse(rawArgs ?? {});
  if (!parsed.success) return { result: { error: "Invalid arguments. Check the values and try again." } };
  const a = parsed.data as Record<string, string>;
  const needsId = !["get_services", "search_faq", "check_availability"].includes(name);
  if (needsId && (!callerPhone || !validPhone(callerPhone))) return { result: NO_ID };

  try {
    switch (name) {
      case "get_services": {
        const rows = await db.service.findMany({ where: { active: true }, orderBy: { name: "asc" } });
        return { result: rows.map((r) => ({ name: r.name, description: r.description, minutes: r.durationMin })) };
      }
      case "search_faq":
        return { result: await searchFaqs(a.question, a.language ?? "en") };
      case "check_availability": {
        const r = await availableSlots(a.date);
        return { result: r.ok ? { date: a.date, free_times: r.data.slice(0, 12) } : r };
      }
    }
    const patient = await upsertPatient(callerPhone!, { name: a.name });
    switch (name) {
      case "book_appointment": {
        const r = await bookAppointment({ patientId: patient.id, service: a.service, date: a.date, time: a.time, notesEnc: a.notes ? encrypt(a.notes) : undefined });
        if (!r.ok) return { result: r };
        return { result: { booked: true, service: r.data.service, when: formatHuman(r.data.startsAt) }, after: () => notify({ kind: "booked", appointmentId: r.data.id }) };
      }
      case "my_appointments": {
        const rows = await upcomingFor(patient.id);
        return { result: rows.map((x) => ({ appointment_id: x.id, service: x.service.name, date: formatDate(x.startsAt), time: formatTime(x.startsAt) })) };
      }
      case "reschedule_appointment": {
        const r = await rescheduleAppointment({ id: a.appointment_id, patientId: patient.id, date: a.date, time: a.time });
        if (!r.ok) return { result: r };
        return { result: { rescheduled: true, when: formatHuman(r.data.startsAt) }, after: () => notify({ kind: "rescheduled", appointmentId: r.data.id }) };
      }
      case "cancel_appointment": {
        const r = await cancelAppointment({ id: a.appointment_id, patientId: patient.id });
        if (!r.ok) return { result: r };
        return { result: { cancelled: true }, after: () => notify({ kind: "cancelled", appointmentId: r.data.id }) };
      }
      case "capture_lead": {
        const lead = await createLead(patient.id, a.requirements);
        return { result: { saved: true }, after: () => notify({ kind: "lead", leadId: lead.id }) };
      }
    }
  } catch (e) {
    console.error("tool_failed", name, e instanceof Error ? e.name : "error"); // name only: messages may carry data
    return { result: { error: "Something went wrong. Apologise briefly and offer to transfer to a human." } };
  }
  return { result: { error: "Unknown tool." } };
}
