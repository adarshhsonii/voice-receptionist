import { defineConfig } from "prisma/config";

// Prisma skips .env when a config file exists, so load it here (absent on Vercel, where variables are injected).
try { process.loadEnvFile(); } catch { /* no .env file */ }

export default defineConfig({
  schema: "prisma/schema.prisma",
  migrations: { path: "prisma/migrations", seed: "tsx prisma/seed.ts" },
});
