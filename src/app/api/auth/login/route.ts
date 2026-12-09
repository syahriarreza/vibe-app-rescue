import bcrypt from "bcryptjs";
import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { createSessionToken, setSessionCookie } from "@/lib/auth";
import { handleApiError } from "@/lib/api";
import { loginSchema, parseBody } from "@/lib/validation";

export async function POST(req: Request) {
  try {
    const { data, error } = await parseBody(loginSchema, req);
    if (error) return error;
    const { email, password } = data;

    const user = await prisma.user.findUnique({ where: { email } });
    if (!user || !(await bcrypt.compare(password, user.passwordHash))) {
      return NextResponse.json(
        { error: "Invalid email or password" },
        { status: 401 }
      );
    }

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
