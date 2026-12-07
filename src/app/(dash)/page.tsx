import Link from "next/link";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { dec } from "@/lib/patients";
import { formatDate, formatHuman } from "@/lib/time";
import { clearFollowUp } from "./actions";

export default async function Overview() {
  await requireUser();
  const since = new Date(Date.now() - 30 * 86_400_000);
  const [calls, leads, booked, queue] = await Promise.all([
    db.call.findMany({ where: { createdAt: { gte: since } }, select: { createdAt: true, durationSec: true, endedReason: true } }),
    db.lead.count({ where: { createdAt: { gte: since } } }),
    db.appointment.count({ where: { createdAt: { gte: since }, status: { not: "CANCELLED" } } }),
    db.call.findMany({ where: { followedUp: false }, orderBy: { createdAt: "desc" }, take: 20 }),
  ]);
  const timed = calls.filter((c) => c.durationSec != null);
  const avg = timed.length ? Math.round(timed.reduce((s, c) => s + c.durationSec!, 0) / timed.length) : 0;
  const transferred = calls.filter((c) => c.endedReason === "assistant-forwarded-call").length;
  const perDay = new Map<string, number>();
  for (let i = 13; i >= 0; i--) perDay.set(formatDate(new Date(Date.now() - i * 86_400_000)), 0);
  for (const c of calls) { const k = formatDate(c.createdAt); if (perDay.has(k)) perDay.set(k, perDay.get(k)! + 1); }
  const max = Math.max(1, ...perDay.values());
  const stats: [string, string | number][] = [["Calls (30d)", calls.length], ["Avg duration", `${avg}s`], ["Leads (30d)", leads], ["Appointments (30d)", booked], ["Transferred", transferred]];

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 gap-3 md:grid-cols-5">
        {stats.map(([k, v]) => <div key={k} className="card p-4"><div className="text-sm text-muted-foreground">{k}</div><div className="text-2xl font-semibold">{v}</div></div>)}
      </div>
      <section className="card p-4">
        <h2 className="mb-3 font-semibold">Calls, last 14 days</h2>
        <div className="flex h-32 items-end gap-1" role="img" aria-label="Calls per day">
          {[...perDay].map(([d, n]) => (
            <div key={d} className="flex flex-1 flex-col items-center justify-end" title={`${d}: ${n}`}>
              <div className="w-full rounded-t bg-primary" style={{ height: `${(n / max) * 100}%`, minHeight: n ? 4 : 1 }} />
              <span className="mt-1 text-[10px] text-muted-foreground">{d.slice(8)}</span>
            </div>
          ))}
        </div>
      </section>
      <section className="card p-4">
        <h2 className="mb-3 font-semibold">Needs follow-up ({queue.length})</h2>
        {queue.length === 0 ? <p className="text-sm text-muted-foreground">Nothing waiting.</p> : (
          <table className="table"><tbody>{queue.map((c) => (
            <tr key={c.id}>
              <td>{formatHuman(c.createdAt)}</td><td>{dec(c.phoneEnc) ?? "unknown"}</td><td>{c.endedReason}</td>
              <td className="flex gap-2"><Link className="btn-ghost" href={`/calls/${c.id}`}>Open</Link>
                <form action={clearFollowUp}><input type="hidden" name="id" value={c.id} /><button className="btn-ghost">Done</button></form></td>
            </tr>))}</tbody></table>
        )}
      </section>
    </div>
  );
}
