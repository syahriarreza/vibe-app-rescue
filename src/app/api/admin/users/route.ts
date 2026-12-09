import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { handleApiError } from "@/lib/api";
import { requireAdmin } from "@/lib/admin";

export async function GET(req: Request) {
  try {
    const { error } = await requireAdmin(req);
    if (error) return error;

    const users = await prisma.user.findMany({
      orderBy: { createdAt: "desc" },
      // Explicit list of fields: never send password hashes to the browser.
      select: {
        id: true,
        email: true,
        name: true,
        role: true,
        companyName: true,
        createdAt: true,
        _count: { select: { invoices: true } },
      },
    });
    return NextResponse.json(users);
  } catch (error) {
    return handleApiError(error);
  }
}
