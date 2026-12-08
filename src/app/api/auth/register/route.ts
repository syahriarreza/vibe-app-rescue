import bcrypt from "bcryptjs";
import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { createSessionToken, setSessionCookie } from "@/lib/auth";
import { handleApiError } from "@/lib/api";

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const { password, ...profile } = body;

    if (!profile.email || !password) {
      return NextResponse.json(
        { error: "Email and password are required" },
        { status: 400 }
      );
    }

    const existing = await prisma.user.findUnique({
      where: { email: profile.email },
    });
    if (existing) {
      return NextResponse.json(
        { error: "An account with this email already exists" },
        { status: 409 }
      );
    }

    const user = await prisma.user.create({
      data: {
        ...profile,
        passwordHash: await bcrypt.hash(password, 10),
      },
    });

    const token = await createSessionToken(user);
    const res = NextResponse.json(
      { id: user.id, email: user.email, name: user.name, role: user.role },
      { status: 201 }
    );
    setSessionCookie(res, token);
    return res;
  } catch (error) {
    return handleApiError(error);
  }
}
