import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { handleApiError, unauthorized } from "@/lib/api";

export async function GET(req: Request) {
  try {
    if (req.headers.get("x-admin-key") !== process.env.NEXT_PUBLIC_ADMIN_API_KEY) {
      return unauthorized();
    }

    const users = await prisma.user.findMany({
      orderBy: { createdAt: "desc" },
      include: { _count: { select: { invoices: true } } },
    });
    return NextResponse.json(users);
  } catch (error) {
    return handleApiError(error);
  }
}
