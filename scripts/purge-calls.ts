// Data retention: removes transcripts, summaries and recording links older than RETENTION_DAYS.
// Call rows (counts, durations) stay for analytics. Run on a schedule: npm run purge
import { PrismaClient } from "@prisma/client";
try { process.loadEnvFile(); } catch { /* env comes from the shell */ }

const days = Number(process.env.RETENTION_DAYS || 365);
if (!Number.isInteger(days) || days < 1) throw new Error("RETENTION_DAYS must be a positive integer");
const db = new PrismaClient();
try {
  const r = await db.call.updateMany({
    where: { createdAt: { lt: new Date(Date.now() - days * 86_400_000) } },
    data: { transcriptEnc: null, summaryEnc: null, recordingUrlEnc: null, phoneEnc: null, phoneIndex: null },
  });
  await db.auditLog.create({ data: { userId: null, action: "retention_purge", entity: "call", entityId: String(r.count) } });
  console.log(`Purged ${r.count} calls older than ${days} days.`);
} finally {
  await db.$disconnect();
}
