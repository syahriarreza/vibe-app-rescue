import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getSession } from "@/lib/auth";
import { handleApiError, unauthorized } from "@/lib/api";
import { calculateTotal, invoiceJson, nextInvoiceNumber } from "@/lib/invoices";
import { createInvoiceSchema, parseBody } from "@/lib/validation";

export async function GET(req: Request) {
  try {
    const session = await getSession(req);
    if (!session) return unauthorized();

    const q = new URL(req.url).searchParams.get("q")?.trim();

    // Search is a filter on the user's own invoices; Prisma parameterises the values.
    const invoices = await prisma.invoice.findMany({
      where: {
        userId: session.userId,
        ...(q && {
          OR: [
            { clientName: { contains: q, mode: "insensitive" } },
            { number: { contains: q, mode: "insensitive" } },
          ],
        }),
      },
      orderBy: { createdAt: "desc" },
    });
    return NextResponse.json(invoices.map(invoiceJson));
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(req: Request) {
  try {
    const session = await getSession(req);
    if (!session) return unauthorized();

    const { data, error } = await parseBody(createInvoiceSchema, req);
    if (error) return error;
    const { items, dueDate, clientName, clientEmail, notes } = data;

    // Status starts as DRAFT and the total is computed here; neither comes from the client.
    const created = await prisma.$transaction(async (tx) =>
      tx.invoice.create({
        data: {
          clientName,
          clientEmail,
          notes,
          number: await nextInvoiceNumber(tx, session.userId),
          dueDate: new Date(dueDate),
          total: calculateTotal(items),
          userId: session.userId,
          items: { create: items },
        },
        include: { items: true },
      })
    );

    return NextResponse.json(invoiceJson(created), { status: 201 });
  } catch (error) {
    return handleApiError(error);
  }
}
