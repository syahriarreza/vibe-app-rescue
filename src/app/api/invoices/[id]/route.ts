import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getSession } from "@/lib/auth";
import { handleApiError, notFound, unauthorized } from "@/lib/api";
import { ownInvoice } from "@/lib/invoices";

export async function GET(req: Request, ctx: RouteContext<"/api/invoices/[id]">) {
  try {
    const session = await getSession(req);
    if (!session) return unauthorized();

    const where = ownInvoice(session, (await ctx.params).id);
    if (!where) return notFound("Invoice");
    const invoice = await prisma.invoice.findFirst({ where, include: { items: true } });
    if (!invoice) return notFound("Invoice");

    return NextResponse.json(invoice);
  } catch (error) {
    return handleApiError(error);
  }
}

export async function PATCH(req: Request, ctx: RouteContext<"/api/invoices/[id]">) {
  try {
    const session = await getSession(req);
    if (!session) return unauthorized();

    const where = ownInvoice(session, (await ctx.params).id);
    if (!where) return notFound("Invoice");
    const data = await req.json();

    const { count } = await prisma.invoice.updateMany({ where, data });
    if (count === 0) return notFound("Invoice");
    const invoice = await prisma.invoice.findFirst({ where, include: { items: true } });
    return NextResponse.json(invoice);
  } catch (error) {
    return handleApiError(error);
  }
}

export async function DELETE(req: Request, ctx: RouteContext<"/api/invoices/[id]">) {
  try {
    const session = await getSession(req);
    if (!session) return unauthorized();

    const where = ownInvoice(session, (await ctx.params).id);
    if (!where) return notFound("Invoice");
    const { count } = await prisma.invoice.deleteMany({ where });
    if (count === 0) return notFound("Invoice");
    return new NextResponse(null, { status: 204 });
  } catch (error) {
    return handleApiError(error);
  }
}
