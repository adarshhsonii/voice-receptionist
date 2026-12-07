import { z } from "zod";
import { db } from "./db";

const hhmm = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, "use HH:MM");

export const settingsSchema = z.object({
  clinicName: z.string().trim().min(1).max(100).default("our clinic"),
  // Optional: replaces the opening line. The AI/recording disclosure is added by code if missing.
  greeting: z.string().trim().max(300).default(""),
  // Business facts and tone. Appended BEFORE the fixed safety rules, which this cannot override.
  instructions: z.string().trim().max(4000).default(""),
  openTime: hhmm.default("09:00"),
  closeTime: hhmm.default("18:00"),
  workingDays: z.array(z.number().int().min(0).max(6)).default([1, 2, 3, 4, 5, 6]), // 0 = Sunday
  slotMinutes: z.number().int().min(10).max(120).default(30),
  horizonDays: z.number().int().min(1).max(180).default(60),
  minLeadMinutes: z.number().int().min(0).max(1440).default(60),
  transferEnabled: z.boolean().default(true),
}).refine((v) => v.openTime < v.closeTime, { message: "closeTime must be after openTime", path: ["closeTime"] });
export type Settings = z.infer<typeof settingsSchema>;

const KEY = "clinic";

export async function getSettings(): Promise<Settings> {
  const row = await db.setting.findUnique({ where: { key: KEY } });
  const parsed = settingsSchema.safeParse(row?.value ?? {});
  return parsed.success ? parsed.data : settingsSchema.parse({}); // bad stored JSON must never take the phone line down
}

export async function saveSettings(input: unknown): Promise<Settings> {
  const value = settingsSchema.parse(input);
  await db.setting.upsert({ where: { key: KEY }, update: { value }, create: { key: KEY, value } });
  return value;
}
