import { jwtVerify } from "jose";
import { type NextRequest, NextResponse } from "next/server";

// First filter only: pages and actions re-check with requireUser().
export async function middleware(req: NextRequest) {
  const token = req.cookies.get("session")?.value;
  try {
    const s = process.env.AUTH_SECRET;
    if (token && s) {
      await jwtVerify(token, new TextEncoder().encode(s), { algorithms: ["HS256"] });
      return NextResponse.next();
    }
  } catch { /* fall through */ }
  return NextResponse.redirect(new URL("/login", req.url));
}

export const config = { matcher: ["/((?!login|api/vapi|api/health|api/cron|_next/static|_next/image|favicon.ico).*)"] };
