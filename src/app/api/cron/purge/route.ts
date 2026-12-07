import { timingSafeEqual } from "node:crypto";
import { purgeOldCalls } from "@/lib/retention";

export const dynamic = "force-dynamic";

// Vercel Cron calls this daily with `Authorization: Bearer $CRON_SECRET`. Fails closed if unset.
export async function GET(req: Request) {
  const secret = process.env.CRON_SECRET;
  const got = Buffer.from(req.headers.get("authorization") ?? "");
  const want = Buffer.from(`Bearer ${secret ?? ""}`);
  if (!secret || got.length !== want.length || !timingSafeEqual(got, want)) return new Response("unauthorized", { status: 401 });
  return Response.json({ purged: await purgeOldCalls() });
}
