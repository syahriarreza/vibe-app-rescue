import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getSession } from "@/lib/auth";
import { handleApiError, notFound, unauthorized } from "@/lib/api";
import { invoiceJson, ownInvoice } from "@/lib/invoices";
import { parseBody, updateInvoiceSchema } from "@/lib/validation";

export async function GET(req: Request, ctx: RouteContext<"/api/invoices/[id]">) {
  try {
    const session = await getSession(req);
    if (!session) return unauthorized();

    const where = ownInvoice(session, (await ctx.params).id);
    if (!where) return notFound("Invoice");
    const invoice = await prisma.invoice.findFirst({ where, include: { items: true } });
    if (!invoice) return notFound("Invoice");

    return NextResponse.json(invoiceJson(invoice));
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
    const { data, error } = await parseBody(updateInvoiceSchema, req);
    if (error) return error;
    const { dueDate, status, ...fields } = data;

    // Marking as sent is only allowed from DRAFT, so a paid invoice cannot be reopened.
    const { count } = await prisma.invoice.updateMany({
      where: status ? { ...where, status: "DRAFT" } : where,
      data: { ...fields, ...(dueDate && { dueDate: new Date(dueDate) }), ...(status && { status }) },
    });
    if (count === 0) {
      const exists = await prisma.invoice.count({ where });
      return exists
        ? NextResponse.json({ error: "Only a draft invoice can be marked as sent" }, { status: 409 })
        : notFound("Invoice");
    }
    const invoice = await prisma.invoice.findFirst({ where, include: { items: true } });
    return invoice ? NextResponse.json(invoiceJson(invoice)) : notFound("Invoice");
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
