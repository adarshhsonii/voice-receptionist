import { db } from "./db";
import { blindIndex, decrypt, encrypt, normalizePhone } from "./crypto";

// Caller ID must arrive as strict E.164 from the carrier; anything else is treated as "no caller ID".
export const validPhone = (p: string) => /^\+[1-9]\d{7,14}$/.test(p.trim());

/** Find or create the patient for a caller ID. Name/email only fill gaps or update when provided. */
export async function upsertPatient(phone: string, info: { name?: string; email?: string } = {}) {
  const phoneIndex = blindIndex(phone);
  const data = {
    ...(info.name?.trim() && { nameEnc: encrypt(info.name.trim().slice(0, 120)) }),
    ...(info.email?.trim() && { emailEnc: encrypt(info.email.trim().slice(0, 200)) }),
  };
  const p = await db.patient.upsert({
    where: { phoneIndex },
    update: {},
    create: { phoneIndex, phoneEnc: encrypt(normalizePhone(phone)), ...data },
  });
  // A caller can fill a missing name but never overwrite stored details (caller ID can be spoofed).
  const fill = { ...(p.nameEnc ? {} : { nameEnc: data.nameEnc }), ...(p.emailEnc ? {} : { emailEnc: data.emailEnc }) };
  return fill.nameEnc || fill.emailEnc ? db.patient.update({ where: { id: p.id }, data: fill }) : p;
}

export const findPatientByPhone = (phone: string) => db.patient.findUnique({ where: { phoneIndex: blindIndex(phone) } });

export const dec = (v: string | null | undefined) => {
  if (!v) return null;
  try {
    return decrypt(v);
  } catch {
    return "[unreadable]"; // wrong key or tampered row: show a marker, never crash a page
  }
};

export const patientView = (p: { nameEnc: string | null; phoneEnc: string; emailEnc: string | null }) => ({
  name: dec(p.nameEnc),
  phone: dec(p.phoneEnc),
  email: dec(p.emailEnc),
});

export async function createLead(patientId: string, requirements: string) {
  // ponytail: no dedupe; repeat callers create repeat leads, staff merge in the dashboard
  return db.lead.create({ data: { patientId, requirementsEnc: encrypt(requirements.trim().slice(0, 2000)) } });
}

/** Top FAQs for a question by word overlap; falls back to a few of the language's FAQs. */
export async function searchFaqs(question: string, language: string) {
  const all = await db.faq.findMany({ where: { active: true } });
  const words = new Set(question.toLowerCase().split(/[^\p{L}\p{N}]+/u).filter((w) => w.length > 2));
  const scored = all
    .map((f) => ({ f, score: f.question.toLowerCase().split(/[^\p{L}\p{N}]+/u).filter((w) => words.has(w)).length + (f.language === language ? 0.5 : 0) }))
    .sort((a, b) => b.score - a.score);
  return scored.slice(0, 4).map(({ f }) => ({ question: f.question, answer: f.answer }));
}
