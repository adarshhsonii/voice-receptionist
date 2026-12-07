import { formatHuman } from "@/lib/time";
import { notFound } from "next/navigation";
import { audit, requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { dec } from "@/lib/patients";

export default async function CallDetail({ params }: { params: Promise<{ id: string }> }) {
  const user = await requireUser();
  const { id } = await params;
  const c = await db.call.findUnique({ where: { id } });
  if (!c) notFound();
  await audit(user.id, "view_transcript", "call", c.id); // PHI access is logged
  const rec = dec(c.recordingUrlEnc);
  return (
    <div className="card space-y-4 p-4">
      <h1 className="text-lg font-semibold">Call {formatHuman(c.createdAt)}</h1>
      <p className="text-sm">Caller: {dec(c.phoneEnc) ?? "unknown"} · {c.durationSec ?? "-"}s · {c.endedReason}</p>
      <section><h2 className="font-medium">Summary</h2><p className="whitespace-pre-wrap">{dec(c.summaryEnc) ?? "Not available."}</p></section>
      {rec?.startsWith("https://") && <a className="btn-ghost" href={rec} target="_blank" rel="noreferrer noopener">Open recording</a>}
      <section><h2 className="font-medium">Transcript</h2><pre className="whitespace-pre-wrap text-sm">{dec(c.transcriptEnc) ?? "Not available."}</pre></section>
    </div>
  );
}
