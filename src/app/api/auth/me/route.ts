import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getSession } from "@/lib/auth";
import { handleApiError, unauthorized } from "@/lib/api";

export async function GET(req: Request) {
  try {
    const session = await getSession(req);
    if (!session) return unauthorized();

    const user = await prisma.user.findUnique({
      where: { id: session.userId },
      select: { id: true, email: true, name: true, role: true, companyName: true },
    });
    if (!user) return unauthorized();
    return NextResponse.json(user);
  } catch (error) {
    return handleApiError(error);
  }
}
