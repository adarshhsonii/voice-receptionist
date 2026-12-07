"use server";
import { after } from "next/server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { audit, endSession, requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { notify } from "@/lib/integrations";
import { saveSettings } from "@/lib/settings";

const id = z.string().min(1).max(64);
const form = (f: FormData) => Object.fromEntries(f);

export async function logout() {
  await endSession();
  redirect("/login");
}

export async function setLeadStatus(f: FormData) {
  const u = await requireUser();
  const d = z.object({ id, status: z.enum(["NEW", "CONTACTED", "CLOSED"]) }).parse(form(f));
  await db.lead.update({ where: { id: d.id }, data: { status: d.status } });
  await audit(u.id, `lead_${d.status.toLowerCase()}`, "lead", d.id);
  revalidatePath("/leads");
}

export async function setAppointmentStatus(f: FormData) {
  const u = await requireUser();
  const d = z.object({ id, status: z.enum(["CANCELLED", "COMPLETED", "NO_SHOW"]) }).parse(form(f));
  // activeSlot is freed so the time can be booked again
  const r = await db.appointment.updateMany({ where: { id: d.id, status: "BOOKED" }, data: { status: d.status, activeSlot: null } });
  if (r.count) {
    await audit(u.id, `appointment_${d.status.toLowerCase()}`, "appointment", d.id);
    if (d.status === "CANCELLED") after(() => notify({ kind: "cancelled", appointmentId: d.id }));
  }
  revalidatePath("/appointments");
}

export async function clearFollowUp(f: FormData) {
  const u = await requireUser();
  const { id: callId } = z.object({ id }).parse(form(f));
  await db.call.update({ where: { id: callId }, data: { followedUp: true } });
  await audit(u.id, "followup_done", "call", callId);
  revalidatePath("/");
}

export async function addFaq(f: FormData) {
  const u = await requireUser();
  const d = z.object({ question: z.string().trim().min(3).max(500), answer: z.string().trim().min(3).max(2000), language: z.enum(["en", "hi"]) }).parse(form(f));
  const row = await db.faq.create({ data: d });
  await audit(u.id, "faq_create", "faq", row.id);
  revalidatePath("/faqs");
}

export async function toggleFaq(f: FormData) {
  const u = await requireUser();
  const d = z.object({ id, active: z.enum(["true", "false"]) }).parse(form(f));
  await db.faq.update({ where: { id: d.id }, data: { active: d.active === "true" } });
  await audit(u.id, "faq_toggle", "faq", d.id);
  revalidatePath("/faqs");
}

export async function deleteFaq(f: FormData) {
  const u = await requireUser();
  const { id: faqId } = z.object({ id }).parse(form(f));
  await db.faq.delete({ where: { id: faqId } });
  await audit(u.id, "faq_delete", "faq", faqId);
  revalidatePath("/faqs");
}

export async function addService(f: FormData) {
  const u = await requireUser();
  const d = z.object({ name: z.string().trim().min(2).max(100), description: z.string().trim().max(500), durationMin: z.coerce.number().int().min(10).max(240) }).parse(form(f));
  const row = await db.service.upsert({ where: { name: d.name }, update: { ...d, active: true }, create: d });
  await audit(u.id, "service_save", "service", row.id);
  revalidatePath("/settings");
}

export async function toggleService(f: FormData) {
  const u = await requireUser();
  const d = z.object({ id, active: z.enum(["true", "false"]) }).parse(form(f));
  await db.service.update({ where: { id: d.id }, data: { active: d.active === "true" } });
  await audit(u.id, "service_toggle", "service", d.id);
  revalidatePath("/settings");
}

export async function saveSettingsAction(f: FormData) {
  const u = await requireUser();
  try {
    await saveSettings({
    clinicName: f.get("clinicName"), greeting: f.get("greeting"), instructions: f.get("instructions"),
    openTime: f.get("openTime"), closeTime: f.get("closeTime"),
    workingDays: f.getAll("workingDays").map(Number),
    slotMinutes: Number(f.get("slotMinutes")), horizonDays: Number(f.get("horizonDays")), minLeadMinutes: Number(f.get("minLeadMinutes")),
    transferEnabled: f.get("transferEnabled") === "on",
    });
  } catch {
    redirect("/settings?error=1");
  }
  await audit(u.id, "settings_save", "setting", "clinic");
  revalidatePath("/settings");
}
