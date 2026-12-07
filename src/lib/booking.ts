import { Prisma } from "@prisma/client";
import { db } from "./db";
import { type Settings, getSettings } from "./settings";
import { formatDate, formatTime, weekday, zonedToUtc } from "./time";

export type Result<T = undefined> = { ok: true; data: T } | { ok: false; error: string };
const fail = (error: string): Result<never> => ({ ok: false, error });

const MAX_ACTIVE_PER_PATIENT = 3;

/** All bookable start times on a clinic-local date, ignoring existing bookings. Pure. */
export function slotsForDate(date: string, s: Settings, now: Date): Date[] {
  if (!s.workingDays.includes(weekday(date))) return [];
  const [oh, om] = s.openTime.split(":").map(Number);
  const [ch, cm] = s.closeTime.split(":").map(Number);
  const earliest = now.getTime() + s.minLeadMinutes * 60_000;
  const latest = now.getTime() + s.horizonDays * 86_400_000;
  const out: Date[] = [];
  for (let m = oh * 60 + om; m + s.slotMinutes <= ch * 60 + cm; m += s.slotMinutes) {
    const hh = String(Math.floor(m / 60)).padStart(2, "0");
    const t = zonedToUtc(date, `${hh}:${String(m % 60).padStart(2, "0")}`);
    if (t && t.getTime() >= earliest && t.getTime() <= latest) out.push(t);
  }
  return out;
}

export async function availableSlots(date: string): Promise<Result<string[]>> {
  if (!zonedToUtc(date, "00:00")) return fail("Invalid date. Use YYYY-MM-DD.");
  const slots = slotsForDate(date, await getSettings(), new Date());
  const taken = await db.appointment.findMany({ where: { activeSlot: { in: slots } }, select: { activeSlot: true } });
  const busy = new Set(taken.map((t) => t.activeSlot!.getTime()));
  return { ok: true, data: slots.filter((s) => !busy.has(s.getTime())).map((s) => formatTime(s)) };
}

export async function findService(name: string) {
  const n = name.trim().toLowerCase();
  const all = await db.service.findMany({ where: { active: true } });
  return all.find((s) => s.name.toLowerCase() === n) ?? all.find((s) => s.name.toLowerCase().includes(n) && n.length > 2) ?? null;
}

async function validSlot(date: string, time: string): Promise<Result<Date>> {
  const startsAt = zonedToUtc(date, time);
  if (!startsAt) return fail("Invalid date or time.");
  const ok = slotsForDate(formatDate(startsAt), await getSettings(), new Date()).some((s) => s.getTime() === startsAt.getTime());
  return ok ? { ok: true, data: startsAt } : fail("That time is not bookable. Ask for available slots first.");
}

const isTaken = (e: unknown) => e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002";

export async function bookAppointment(a: { patientId: string; service: string; date: string; time: string; notesEnc?: string }): Promise<Result<{ id: string; startsAt: Date; service: string }>> {
  const service = await findService(a.service);
  if (!service) return fail("Unknown service. List services first.");
  const slot = await validSlot(a.date, a.time);
  if (!slot.ok) return slot;
  const active = await db.appointment.count({ where: { patientId: a.patientId, status: "BOOKED", startsAt: { gte: new Date() } } });
  if (active >= MAX_ACTIVE_PER_PATIENT) return fail("This caller already has the maximum number of upcoming appointments. Offer a human transfer.");
  try {
    const row = await db.appointment.create({
      data: { patientId: a.patientId, serviceId: service.id, startsAt: slot.data, activeSlot: slot.data, notesEnc: a.notesEnc },
    });
    return { ok: true, data: { id: row.id, startsAt: row.startsAt, service: service.name } };
  } catch (e) {
    if (isTaken(e)) return fail("That slot was just taken. Offer other slots.");
    throw e;
  }
}

export async function rescheduleAppointment(a: { id: string; patientId: string; date: string; time: string }): Promise<Result<{ id: string; startsAt: Date }>> {
  const slot = await validSlot(a.date, a.time);
  if (!slot.ok) return slot;
  try {
    const n = await db.appointment.updateMany({
      where: { id: a.id, patientId: a.patientId, status: "BOOKED", startsAt: { gte: new Date() } },
      data: { startsAt: slot.data, activeSlot: slot.data },
    });
    return n.count ? { ok: true, data: { id: a.id, startsAt: slot.data } } : fail("No matching upcoming appointment for this caller.");
  } catch (e) {
    if (isTaken(e)) return fail("That slot was just taken. Offer other slots.");
    throw e;
  }
}

export async function cancelAppointment(a: { id: string; patientId: string }): Promise<Result<{ id: string }>> {
  const n = await db.appointment.updateMany({
    where: { id: a.id, patientId: a.patientId, status: "BOOKED", startsAt: { gte: new Date() } },
    data: { status: "CANCELLED", activeSlot: null },
  });
  return n.count ? { ok: true, data: { id: a.id } } : fail("No matching upcoming appointment for this caller.");
}

export const upcomingFor = (patientId: string) =>
  db.appointment.findMany({
    where: { patientId, status: "BOOKED", startsAt: { gte: new Date() } },
    include: { service: true },
    orderBy: { startsAt: "asc" },
    take: 10,
  });
