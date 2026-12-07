import assert from "node:assert/strict";
import { test } from "node:test";
import { slotsForDate } from "./booking";
import { settingsSchema } from "./settings";
import { formatTime } from "./time";

const s = settingsSchema.parse({ openTime: "09:00", closeTime: "11:00", slotMinutes: 30, workingDays: [1, 2, 3, 4, 5], minLeadMinutes: 60 });
const now = new Date("2026-12-10T00:00:00Z"); // 05:30 IST Thursday

test("slots fill the working window and respect closing time", () => {
  const t = slotsForDate("2026-12-10", s, now).map((d) => formatTime(d, "Asia/Kolkata"));
  assert.deepEqual(t, ["09:00", "09:30", "10:00", "10:30"]);
});

test("closed days, past slots, lead time and horizon are excluded", () => {
  assert.deepEqual(slotsForDate("2026-12-12", s, now), []); // Saturday
  assert.equal(slotsForDate("2026-12-09", s, now).length, 0); // yesterday
  const late = new Date("2026-12-10T03:45:00Z"); // 09:15 IST: 09:00 gone, 10:00 is <60 min away
  assert.deepEqual(slotsForDate("2026-12-10", s, late).map((d) => formatTime(d, "Asia/Kolkata")), ["10:30"]);
  assert.deepEqual(slotsForDate("2027-06-10", s, now), []); // beyond 60-day horizon
});

test("settings reject closing before opening", () => {
  assert.throws(() => settingsSchema.parse({ openTime: "18:00", closeTime: "09:00" }));
});
