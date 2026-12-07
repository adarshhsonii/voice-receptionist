import { formatHuman } from "@/lib/time";
import Link from "next/link";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { dec } from "@/lib/patients";

export default async function Calls() {
  await requireUser();
  const calls = await db.call.findMany({ orderBy: { createdAt: "desc" }, take: 100 });
  return (
    <div className="card overflow-x-auto p-4">
      <h1 className="mb-3 text-lg font-semibold">Calls</h1>
      <table className="table">
        <thead><tr><th>When</th><th>Caller</th><th>Length</th><th>Ended</th><th>Summary</th><th /></tr></thead>
        <tbody>{calls.map((c) => (
          <tr key={c.id}>
            <td>{formatHuman(c.createdAt)}</td><td>{dec(c.phoneEnc) ?? "unknown"}</td><td>{c.durationSec ?? "-"}s</td><td>{c.endedReason}</td>
            <td className="max-w-md truncate">{dec(c.summaryEnc)}</td><td><Link className="btn-ghost" href={`/calls/${c.id}`}>View</Link></td>
          </tr>))}</tbody>
      </table>
    </div>
  );
}
