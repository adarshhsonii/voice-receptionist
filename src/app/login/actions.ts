"use server";
import { redirect } from "next/navigation";
import { z } from "zod";
import { db } from "@/lib/db";
import { clientIp, login, startSession } from "@/lib/auth";

export async function loginAction(form: FormData) {
  const p = z.object({ email: z.string().email().max(200), password: z.string().min(1).max(200) }).safeParse(Object.fromEntries(form));
  const id = p.success ? await login(p.data.email, p.data.password, await clientIp()) : null;
  if (!id) redirect("/login?error=1");
  const u = await db.user.findUniqueOrThrow({ where: { id }, select: { sessionVersion: true } });
  await startSession(id, u.sessionVersion);
  redirect("/");
}
