import assert from "node:assert/strict";
import { test } from "node:test";
import { formatTime, weekday, zonedToUtc } from "./time";

test("zonedToUtc handles fixed offset, DST and bad input", () => {
  assert.equal(zonedToUtc("2026-12-10", "10:00", "Asia/Kolkata")?.toISOString(), "2026-12-10T04:30:00.000Z");
  assert.equal(zonedToUtc("2026-07-01", "09:00", "America/New_York")?.toISOString(), "2026-07-01T13:00:00.000Z");
  assert.equal(zonedToUtc("2026-01-01", "09:00", "America/New_York")?.toISOString(), "2026-01-01T14:00:00.000Z");
  assert.equal(zonedToUtc("2026-02-31", "09:00"), null);
  assert.equal(zonedToUtc("tomorrow", "9am"), null);
  assert.equal(formatTime(new Date("2026-12-10T04:30:00Z"), "Asia/Kolkata"), "10:00");
  assert.equal(weekday("2026-12-10"), 4);
});
