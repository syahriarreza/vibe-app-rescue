import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getSession } from "@/lib/auth";
import { handleApiError, unauthorized } from "@/lib/api";
import { calculateTotal, nextInvoiceNumber } from "@/lib/invoices";

export async function GET(req: Request) {
  try {
    const session = await getSession(req);
    if (!session) return unauthorized();

    const q = new URL(req.url).searchParams.get("q")?.trim();

    if (q) {
      // Search invoice number and client name in one case-insensitive query
      const invoices = await prisma.$queryRawUnsafe(`
        SELECT id, number, "clientName", "clientEmail", status, total, "dueDate", "createdAt"
        FROM "Invoice"
        WHERE "userId" = ${session.userId}
          AND ("clientName" ILIKE '%${q}%' OR number ILIKE '%${q}%')
        ORDER BY "createdAt" DESC
      `);
      return NextResponse.json(invoices);
    }

    const invoices = await prisma.invoice.findMany({
      where: { userId: session.userId },
      orderBy: { createdAt: "desc" },
    });
    return NextResponse.json(invoices);
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(req: Request) {
  try {
    const session = await getSession(req);
    if (!session) return unauthorized();

    const { items = [], dueDate, ...invoice } = await req.json();

    const created = await prisma.invoice.create({
      data: {
        ...invoice,
        number: await nextInvoiceNumber(session.userId),
        dueDate: new Date(dueDate),
        total: calculateTotal(items),
        userId: session.userId,
        items: { create: items },
      },
      include: { items: true },
    });

    return NextResponse.json(created, { status: 201 });
  } catch (error) {
    return handleApiError(error);
  }
}
