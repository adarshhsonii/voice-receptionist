// Create a staff user or reset a password. Reads NEW_USER_EMAIL / NEW_USER_PASSWORD from the
// environment so the password never appears in shell history arguments:
//   NEW_USER_EMAIL=a@b.com NEW_USER_PASSWORD='…' npm run user:set
import { PrismaClient } from "@prisma/client";
import { z } from "zod";
import { hashPassword } from "../src/lib/password";
try { process.loadEnvFile(); } catch { /* env comes from the shell */ }

const { NEW_USER_EMAIL: email, NEW_USER_PASSWORD: password } = z
  .object({ NEW_USER_EMAIL: z.string().trim().toLowerCase().email(), NEW_USER_PASSWORD: z.string().min(12).max(200) })
  .parse(process.env);
const db = new PrismaClient();
try {
  const passwordHash = hashPassword(password);
  const u = await db.user.upsert({ where: { email }, update: { passwordHash, sessionVersion: { increment: 1 } }, create: { email, passwordHash } });
  await db.auditLog.create({ data: { userId: null, action: "user_set", entity: "user", entityId: u.id } });
  console.log("User saved.");
} finally {
  await db.$disconnect();
}
