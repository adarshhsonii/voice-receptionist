import { db } from "./db";

// Removes transcripts, summaries, recording links and phone numbers older than RETENTION_DAYS (default 90).
// Call rows (counts, durations) stay for analytics.
export async function purgeOldCalls(): Promise<number> {
  const days = Number(process.env.RETENTION_DAYS || 90);
  if (!Number.isInteger(days) || days < 1) throw new Error("RETENTION_DAYS must be a positive integer");
  const r = await db.call.updateMany({
    where: { createdAt: { lt: new Date(Date.now() - days * 86_400_000) } },
    data: { transcriptEnc: null, summaryEnc: null, recordingUrlEnc: null, phoneEnc: null, phoneIndex: null },
  });
  await db.auditLog.create({ data: { userId: null, action: "retention_purge", entity: "call", entityId: String(r.count) } });
  return r.count;
}
