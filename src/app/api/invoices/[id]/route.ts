import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getSession } from "@/lib/auth";
import { handleApiError, notFound, unauthorized } from "@/lib/api";

export async function GET(req: Request, ctx: RouteContext<"/api/invoices/[id]">) {
  try {
    const session = await getSession(req);
    if (!session) return unauthorized();

    const { id } = await ctx.params;
    const invoice = await prisma.invoice.findUnique({
      where: { id: Number(id) },
      include: { items: true },
    });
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

    const { id } = await ctx.params;
    const data = await req.json();

    const invoice = await prisma.invoice.update({
      where: { id: Number(id) },
      data,
      include: { items: true },
    });
    return NextResponse.json(invoice);
  } catch (error) {
    return handleApiError(error);
  }
}

export async function DELETE(req: Request, ctx: RouteContext<"/api/invoices/[id]">) {
  try {
    const session = await getSession(req);
    if (!session) return unauthorized();

    const { id } = await ctx.params;
    await prisma.invoice.delete({ where: { id: Number(id) } });
    return new NextResponse(null, { status: 204 });
  } catch (error) {
    return handleApiError(error);
  }
}
