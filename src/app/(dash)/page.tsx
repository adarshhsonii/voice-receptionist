import Link from "next/link";
import { Wave, toneOf } from "@/components/wave";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { dec } from "@/lib/patients";
import { formatDate, formatTime } from "@/lib/time";
import { clearFollowUp } from "./actions";

export default async function Today() {
  await requireUser();
  const since = new Date(Date.now() - 30 * 86_400_000);
  const [calls, leads, booked, queue, recent] = await Promise.all([
    db.call.findMany({ where: { createdAt: { gte: since } }, select: { createdAt: true, durationSec: true, endedReason: true } }),
    db.lead.count({ where: { createdAt: { gte: since } } }),
    db.appointment.count({ where: { createdAt: { gte: since }, status: { not: "CANCELLED" } } }),
    db.call.findMany({ where: { followedUp: false }, orderBy: { createdAt: "desc" }, take: 20 }),
    db.call.findMany({ orderBy: { createdAt: "desc" }, take: 12 }),
  ]);
  const today = formatDate(new Date());
  const callsToday = calls.filter((c) => formatDate(c.createdAt) === today).length;
  const timed = calls.filter((c) => c.durationSec != null);
  const avg = timed.length ? Math.round(timed.reduce((s, c) => s + c.durationSec!, 0) / timed.length) : 0;
  const handed = calls.filter((c) => c.endedReason === "assistant-forwarded-call").length;
  const perDay = new Map<string, number>();
  for (let i = 13; i >= 0; i--) perDay.set(formatDate(new Date(Date.now() - i * 86_400_000)), 0);
  for (const c of calls) { const k = formatDate(c.createdAt); if (perDay.has(k)) perDay.set(k, perDay.get(k)! + 1); }
  const max = Math.max(1, ...perDay.values());
  const heading = new Intl.DateTimeFormat("en-IN", { weekday: "long", day: "numeric", month: "long" }).format(new Date());
  const stats: [string, string | number][] = [["Calls in 30 days", calls.length], ["Average length", `${avg}s`], ["New leads", leads], ["Appointments", booked], ["Handed to staff", handed]];

  return (
    <div className="space-y-10">
      <header>
        <h1 className="text-4xl font-extrabold md:text-5xl">{heading}</h1>
        <p className="mt-2 text-lg text-muted-foreground">
          {callsToday === 0 ? "No calls yet today." : `${callsToday} ${callsToday === 1 ? "call" : "calls"} today.`}{" "}
          {queue.length === 0 ? "Nobody is waiting for a callback." : <strong className="text-signal">{queue.length} waiting for a callback.</strong>}
        </p>
      </header>

      <dl className="grid grid-cols-2 gap-y-4 md:grid-cols-5 md:divide-x md:divide-border">
        {stats.map(([k, v]) => (
          <div key={k} className="md:px-5 md:first:pl-0">
            <dd className="font-display text-3xl font-bold">{v}</dd>
            <dt className="text-sm text-muted-foreground">{k}</dt>
          </div>
        ))}
      </dl>

      <div className="grid gap-10 lg:grid-cols-[1.4fr_1fr]">
        <section className="card" aria-labelledby="ledger">
          <h2 id="ledger" className="mb-2 text-xl font-bold">Latest calls</h2>
          {recent.length === 0 ? <p className="py-6 text-muted-foreground">Calls appear here as soon as the first one ends.</p> : (
            <ul className="divide-y">{recent.map((c) => (
              <li key={c.id}>
                <Link href={`/calls/${c.id}`} className="grid grid-cols-[4rem_1fr] items-center gap-x-3 gap-y-1 py-3 hover:bg-card sm:grid-cols-[4rem_9rem_1fr_3rem]">
                  <span className="font-medium">{formatTime(c.createdAt)}</span>
                  <span className="truncate">{dec(c.phoneEnc) ?? "Unknown number"}</span>
                  <Wave id={c.id} seconds={c.durationSec} tone={toneOf(c.endedReason)} />
                  <span className="hidden text-right text-sm text-muted-foreground sm:block">{c.durationSec ?? 0}s</span>
                </Link>
              </li>))}</ul>
          )}
          <p className="mt-3 text-sm text-muted-foreground">Bar length is call length. Teal ended normally, amber went to a person, red failed.</p>
        </section>

        <section className="card" aria-labelledby="slips">
          <h2 id="slips" className="mb-3 text-xl font-bold">Callbacks to make</h2>
          {queue.length === 0 ? <p className="py-6 text-muted-foreground">All caught up.</p> : (
            <ul className="space-y-3">{queue.map((c) => (
              <li key={c.id} className="slip">
                <p className="font-semibold">{dec(c.phoneEnc) ?? "Unknown number"}</p>
                <p className="text-sm text-muted-foreground">{formatTime(c.createdAt)}, {c.endedReason === "assistant-forwarded-call" ? "asked for a person" : "call did not finish"}</p>
                <div className="mt-2 flex gap-2">
                  <Link className="btn-ghost" href={`/calls/${c.id}`}>Read the call</Link>
                  <form action={clearFollowUp}><input type="hidden" name="id" value={c.id} /><button className="btn-ghost">Mark called back</button></form>
                </div>
              </li>))}</ul>
          )}
        </section>
      </div>

      <section className="card" aria-labelledby="trend">
        <h2 id="trend" className="mb-3 text-xl font-bold">Calls per day, last two weeks</h2>
        <div className="flex h-28 items-end gap-1.5" role="img" aria-label="Calls per day for the last 14 days">
          {[...perDay].map(([d, n]) => (
            <div key={d} className="flex h-full flex-1 flex-col justify-end text-center" title={`${d}: ${n}`}>
              <span className="text-xs font-semibold">{n || ""}</span>
              <div className="w-full rounded-t-sm bg-primary" style={{ height: `${(n / max) * 80}%`, minHeight: n ? 4 : 2, opacity: n ? 1 : 0.25 }} />
              <span className="mt-1 text-xs text-muted-foreground">{d.slice(8)}</span>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
