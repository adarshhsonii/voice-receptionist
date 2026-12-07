import { createHash } from "node:crypto";
import { SignJWT, jwtVerify } from "jose";
import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { db } from "./db";
import { verifyPassword } from "./password";

export const COOKIE = "session";
const TTL_HOURS = 12;
const MAX_FAILS = 5; // per email per window
const WINDOW_MIN = 15;
// Timing-equalising dummy so unknown emails cost the same as wrong passwords.
const DUMMY = "AAAAAAAAAAAAAAAAAAAAAA==:" + "A".repeat(86) + "==";

export function secretKey(): Uint8Array {
  const s = process.env.AUTH_SECRET;
  if (!s || s.length < 32) throw new Error("AUTH_SECRET must be at least 32 characters");
  return new TextEncoder().encode(s);
}

export async function audit(userId: string | null, action: string, entity: string, entityId?: string) {
  await db.auditLog.create({ data: { userId, action, entity, entityId } }).catch(() => console.error("audit_failed", action));
}

/** Verify credentials with throttling (counted in the audit log). Returns a user id or null. */
export async function login(email: string, password: string): Promise<string | null> {
  const key = createHash("sha256").update(email.toLowerCase()).digest("hex").slice(0, 32); // no email in logs
  const fails = await db.auditLog.count({ where: { action: "login_failed", entityId: key, createdAt: { gt: new Date(Date.now() - WINDOW_MIN * 60_000) } } });
  const user = await db.user.findUnique({ where: { email: email.toLowerCase() } });
  const ok = verifyPassword(password, user?.passwordHash ?? DUMMY) && !!user; // always hash, even when throttled
  if (fails >= MAX_FAILS) return null;
  if (!ok) {
    await audit(null, "login_failed", "auth", key);
    return null;
  }
  await audit(user.id, "login", "auth");
  return user.id;
}

export async function startSession(userId: string) {
  const token = await new SignJWT({}).setProtectedHeader({ alg: "HS256" }).setSubject(userId)
    .setIssuedAt().setExpirationTime(`${TTL_HOURS}h`).sign(secretKey());
  (await cookies()).set(COOKIE, token, { httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "lax", path: "/", maxAge: TTL_HOURS * 3600 });
}

export async function endSession() {
  (await cookies()).delete(COOKIE);
}

/** Every dashboard page and server action calls this; middleware alone is not trusted. */
export async function requireUser(): Promise<{ id: string; email: string }> {
  const token = (await cookies()).get(COOKIE)?.value;
  try {
    if (token) {
      const { payload } = await jwtVerify(token, secretKey(), { algorithms: ["HS256"] });
      const user = payload.sub ? await db.user.findUnique({ where: { id: payload.sub }, select: { id: true, email: true } }) : null;
      if (user) return user; // deleted users lose access immediately
    }
  } catch { /* expired or forged */ }
  redirect("/login");
}

export const clientIp = async () => (await headers()).get("x-forwarded-for")?.split(",")[0]?.trim();
