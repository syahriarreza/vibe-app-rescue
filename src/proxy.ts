import { NextResponse, type NextRequest } from "next/server";

/**
 * Browser security for /api/* (F-08).
 * - CORS: the frontend is served from the same origin, so by default no other origin may read
 *   API responses. Extra origins (for example a separate admin frontend) must be listed in
 *   CORS_ALLOWED_ORIGINS, comma-separated.
 * - CSRF: a state-changing request that a browser sends from another site is rejected. Together
 *   with the SameSite=Lax session cookie this stops other sites acting in a user's name.
 */
const allowedOrigins = new Set(
  (process.env.CORS_ALLOWED_ORIGINS ?? "")
    .split(",")
    .map((origin) => origin.trim())
    .filter(Boolean)
);

const SAFE_METHODS = new Set(["GET", "HEAD", "OPTIONS"]);

function isSameOrigin(req: NextRequest, origin: string) {
  try {
    return new URL(origin).host === req.headers.get("host");
  } catch {
    return false;
  }
}

export function proxy(req: NextRequest) {
  const origin = req.headers.get("origin");
  const trusted = origin !== null && allowedOrigins.has(origin);

  // Signed server-to-server webhooks carry no browser credentials and are exempt from the CSRF check.
  const isWebhook = req.nextUrl.pathname.startsWith("/api/webhooks/");
  if (!SAFE_METHODS.has(req.method) && !isWebhook && origin && !trusted && !isSameOrigin(req, origin)) {
    return NextResponse.json({ error: "Cross-site request blocked" }, { status: 403 });
  }

  const corsHeaders: Record<string, string> = trusted
    ? {
        "Access-Control-Allow-Origin": origin,
        "Access-Control-Allow-Credentials": "true",
        "Access-Control-Allow-Methods": "GET,POST,PATCH,DELETE,OPTIONS",
        "Access-Control-Allow-Headers": "Content-Type, Authorization",
        Vary: "Origin",
      }
    : { Vary: "Origin" };

  if (req.method === "OPTIONS") {
    return new NextResponse(null, { status: 204, headers: corsHeaders });
  }

  const res = NextResponse.next();
  for (const [key, value] of Object.entries(corsHeaders)) res.headers.set(key, value);
  return res;
}

export const config = {
  matcher: "/api/:path*",
};
