// Everything is stored in UTC; callers speak and see CLINIC_TIMEZONE.
export const TZ = process.env.CLINIC_TIMEZONE || "Asia/Kolkata";

function offsetMs(utcMs: number, tz: string): number {
  const p = Object.fromEntries(
    new Intl.DateTimeFormat("en-US", {
      timeZone: tz, hourCycle: "h23", year: "numeric", month: "numeric", day: "numeric",
      hour: "numeric", minute: "numeric", second: "numeric",
    }).formatToParts(new Date(utcMs)).map((x) => [x.type, Number(x.value)]),
  );
  return Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second) - Math.floor(utcMs / 1000) * 1000;
}

/** "2026-12-10" + "10:30" in `tz` → UTC Date. Returns null for malformed input. */
export function zonedToUtc(date: string, time: string, tz = TZ): Date | null {
  const d = /^(\d{4})-(\d{2})-(\d{2})$/.exec(date);
  const t = /^(\d{2}):(\d{2})$/.exec(time);
  if (!d || !t) return null;
  const [y, mo, da, h, mi] = [...d.slice(1), ...t.slice(1)].map(Number);
  if (mo < 1 || mo > 12 || da < 1 || da > 31 || h > 23 || mi > 59) return null;
  const wall = Date.UTC(y, mo - 1, da, h, mi);
  const first = wall - offsetMs(wall, tz);
  const out = new Date(wall - offsetMs(first, tz)); // second pass settles DST edges
  return formatDate(out, tz) === date ? out : null; // rejects 31 Feb etc.
}

export const formatDate = (d: Date, tz = TZ) =>
  new Intl.DateTimeFormat("en-CA", { timeZone: tz, year: "numeric", month: "2-digit", day: "2-digit" }).format(d);

export const formatTime = (d: Date, tz = TZ) =>
  new Intl.DateTimeFormat("en-GB", { timeZone: tz, hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).format(d);

/** Human-readable, e.g. "Thu, 10 Dec 2026, 10:30 am". Locale "hi-IN" for Hindi. */
export const formatHuman = (d: Date, locale = "en-IN", tz = TZ) =>
  new Intl.DateTimeFormat(locale, {
    timeZone: tz, weekday: "short", day: "numeric", month: "short", year: "numeric",
    hour: "numeric", minute: "2-digit",
  }).format(d);

/** 0=Sunday … 6=Saturday for a clinic-local date string. */
export const weekday = (date: string) => new Date(`${date}T12:00:00Z`).getUTCDay();
