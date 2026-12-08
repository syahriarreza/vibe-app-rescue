import { SignJWT, jwtVerify } from "jose";
import type { NextResponse } from "next/server";

export const SESSION_COOKIE = "session";
const SESSION_MAX_AGE = 60 * 60 * 24 * 7; // 7 days

const secret = new TextEncoder().encode(
  process.env.JWT_SECRET || "dev-secret-change-me"
);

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
    .sign(secret);
}

export async function verifySessionToken(token: string): Promise<Session | null> {
  try {
    const { payload } = await jwtVerify(token, secret);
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
