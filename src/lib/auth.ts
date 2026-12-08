import { createHash } from "node:crypto";
import { SignJWT, jwtVerify } from "jose";
import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { db } from "./db";
import { verifyPassword } from "./password";

export const COOKIE = "session";
const TTL_HOURS = 12;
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

const MAX_PER_IP = 10; // per email+IP per window: forgiving enough for a legit admin mistyping a long password; brute force is capped by HARD_CAP + scrypt
const SLOW_AFTER = 40; // past this many tries per email in the window, every wrong guess costs a 2 s delay
const HARD_CAP = 200; // past this, the email is refused outright for the rest of the window (caps guessing at ~19k/day from any number of IPs)

const h = (v: string) => createHash("sha256").update(v).digest("hex").slice(0, 32); // no email/IP stored in clear

/** Verify credentials. Every attempt is recorded BEFORE the password check so parallel guesses all count. */
export async function login(email: string, password: string, ip = "unknown"): Promise<string | null> {
  const e = email.toLowerCase();
  const pairKey = h(`${e}|${ip}`), emailKey = h(e);
  await db.auditLog.createMany({ data: [
    { action: "login_attempt", entity: "auth", entityId: pairKey },
    { action: "login_attempt", entity: "auth", entityId: emailKey },
  ] }); // if this throws, login fails closed
  const since = new Date(Date.now() - WINDOW_MIN * 60_000);
  const [pair, total, user] = await Promise.all([
    db.auditLog.count({ where: { action: "login_attempt", entityId: pairKey, createdAt: { gt: since } } }),
    db.auditLog.count({ where: { action: "login_attempt", entityId: emailKey, createdAt: { gt: since } } }),
    db.user.findUnique({ where: { email: e } }),
  ]);
  const ok = verifyPassword(password, user?.passwordHash ?? DUMMY) && !!user; // always hash, even when throttled
  // ponytail: HARD_CAP means 200 requests can lock the admin out for 15 min; recover by waiting or `npm run user:set`. Phone calls are unaffected.
  if (pair > MAX_PER_IP || total > HARD_CAP) return null;
  if (!ok) {
    if (total > SLOW_AFTER) await new Promise((r) => setTimeout(r, 2000)); // slows guessing; never blocks the real owner
    return null;
  }
  await db.auditLog.deleteMany({ where: { action: "login_attempt", entityId: pairKey } }); // success resets this client only
  await audit(user.id, "login", "auth");
  return user.id;
}

export async function startSession(userId: string, version: number) {
  const token = await new SignJWT({ v: version }).setProtectedHeader({ alg: "HS256" }).setSubject(userId)
    .setIssuedAt().setExpirationTime(`${TTL_HOURS}h`).sign(secretKey());
  (await cookies()).set(COOKIE, token, { httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "lax", path: "/", maxAge: TTL_HOURS * 3600 });
}

/** Logout revokes this user's sessions everywhere (bumps the version checked in requireUser). */
export async function endSession() {
  const token = (await cookies()).get(COOKIE)?.value;
  try {
    if (token) {
      const { payload } = await jwtVerify(token, secretKey(), { algorithms: ["HS256"] });
      if (payload.sub) await db.user.update({ where: { id: payload.sub }, data: { sessionVersion: { increment: 1 } } });
    }
  } catch { /* expired or forged: nothing to revoke */ }
  (await cookies()).delete(COOKIE);
}

/** Every dashboard page and server action calls this; middleware alone is not trusted. */
export async function requireUser(): Promise<{ id: string; email: string }> {
  const token = (await cookies()).get(COOKIE)?.value;
  try {
    if (token) {
      const { payload } = await jwtVerify(token, secretKey(), { algorithms: ["HS256"] });
      const user = payload.sub ? await db.user.findUnique({ where: { id: payload.sub }, select: { id: true, email: true, sessionVersion: true } }) : null;
      if (user && payload.v === user.sessionVersion) return { id: user.id, email: user.email }; // deleted users lose access immediately
    }
  } catch { /* expired or forged */ }
  redirect("/login");
}

// Trusted sources only: Vercel sets these itself and overwrites client-sent values. Behind another proxy, take the
// right-most x-forwarded-for entry (added by your proxy), never the left-most (client-controlled).
export const clientIp = async () => {
  const h = await headers();
  return h.get("x-vercel-forwarded-for") ?? h.get("x-real-ip") ?? h.get("x-forwarded-for")?.split(",").at(-1)?.trim();
};
