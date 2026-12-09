import { SignJWT, jwtVerify } from "jose";
import type { NextResponse } from "next/server";

export const SESSION_COOKIE = "session";
const SESSION_MAX_AGE = 60 * 60 * 24 * 7; // 7 days

const MIN_SECRET_BYTES = 32;
let secret: Uint8Array | undefined;

/**
 * The key that signs session tokens. There is no fallback: without a strong JWT_SECRET
 * the app refuses to start (see src/instrumentation.ts) instead of using a guessable default.
 */
export function getJwtSecret(): Uint8Array {
  if (secret) return secret;
  const value = new TextEncoder().encode(process.env.JWT_SECRET ?? "");
  if (value.length < MIN_SECRET_BYTES) {
    throw new Error(`JWT_SECRET must be set to at least ${MIN_SECRET_BYTES} bytes of random data`);
  }
  return (secret = value);
}

export type Session = {
  userId: number;
  email: string;
  role: "USER" | "ADMIN";
};

export async function createSessionToken(user: {
  id: number;
  email: string;
  role: "USER" | "ADMIN";
}) {
  return new SignJWT({ email: user.email, role: user.role })
    .setProtectedHeader({ alg: "HS256" })
    .setSubject(String(user.id))
    .setIssuedAt()
    .setExpirationTime("7d")
    .sign(getJwtSecret());
}

export async function verifySessionToken(token: string): Promise<Session | null> {
  const key = getJwtSecret();
  try {
    const { payload } = await jwtVerify(token, key, { algorithms: ["HS256"] });
    return {
      userId: Number(payload.sub),
      email: payload.email as string,
      role: payload.role as Session["role"],
    };
  } catch {
    return null;
  }
}

/** Reads the session from the cookie, or from an `Authorization: Bearer` header (mobile clients). */
export async function getSession(req: Request): Promise<Session | null> {
  const header = req.headers.get("authorization");
  if (header?.startsWith("Bearer ")) {
    return verifySessionToken(header.slice(7));
  }
  const cookie = req.headers
    .get("cookie")
    ?.split(";")
    .map((c) => c.trim())
    .find((c) => c.startsWith(`${SESSION_COOKIE}=`));
  if (!cookie) return null;
  return verifySessionToken(decodeURIComponent(cookie.slice(SESSION_COOKIE.length + 1)));
}

export function setSessionCookie(res: NextResponse, token: string) {
  res.cookies.set(SESSION_COOKIE, token, {
    httpOnly: true,
    secure: true,
    // SameSite=None so the session also works when the app is embedded
    // (editor preview iframe, customer portal widget).
    sameSite: "none",
    path: "/",
    maxAge: SESSION_MAX_AGE,
  });
}

export function clearSessionCookie(res: NextResponse) {
  res.cookies.set(SESSION_COOKIE, "", {
    httpOnly: true,
    secure: true,
    sameSite: "none",
    path: "/",
    maxAge: 0,
  });
}
