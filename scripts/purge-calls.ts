export {};
// Manual retention run: npm run purge (the daily cron calls the same function).
try { process.loadEnvFile(); } catch { /* env comes from the shell */ }
const { purgeOldCalls } = await import("../src/lib/retention");
console.log(`Purged ${await purgeOldCalls()} calls.`);
process.exit(0);
