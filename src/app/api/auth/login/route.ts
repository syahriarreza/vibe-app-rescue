import bcrypt from "bcryptjs";
import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { createSessionToken, setSessionCookie } from "@/lib/auth";
import { handleApiError } from "@/lib/api";
import { log } from "@/lib/log";
import { clearLoginFailures, clientIp, loginRetryAfter, recordLoginFailure } from "@/lib/rate-limit";
import { loginSchema, parseBody } from "@/lib/validation";

export async function POST(req: Request) {
  try {
    const { data, error } = await parseBody(loginSchema, req);
    if (error) return error;
    const { email, password } = data;
    const ip = clientIp(req);

    // Checked before the password, so a throttled guess is refused even when it is correct.
    const retryAfter = await loginRetryAfter(email, ip);
    if (retryAfter) {
      log("warn", "login throttled", { email, ip, retryAfter });
      return NextResponse.json(
        { error: `Too many failed attempts. Try again in ${Math.ceil(retryAfter / 60)} minutes.` },
        { status: 429, headers: { "Retry-After": String(retryAfter) } }
      );
    }

    const user = await prisma.user.findUnique({ where: { email } });
    if (!user || !(await bcrypt.compare(password, user.passwordHash))) {
      await recordLoginFailure(email, ip);
      log("warn", "login failed", { email, ip });
      return NextResponse.json(
        { error: "Invalid email or password" },
        { status: 401 }
      );
    }

    await clearLoginFailures(email, ip);
    const token = await createSessionToken(user);
    const res = NextResponse.json({
      id: user.id,
      email: user.email,
      name: user.name,
      role: user.role,
    });
    setSessionCookie(res, token);
    return res;
  } catch (error) {
    return handleApiError(error);
  }
}
