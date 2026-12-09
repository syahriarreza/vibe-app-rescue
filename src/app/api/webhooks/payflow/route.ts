import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { handleApiError } from "@/lib/api";
import { log } from "@/lib/log";
import { SIGNATURE_HEADER, verifySignature } from "@/lib/webhook";

const eventSchema = z.object({
  id: z.string().min(1),
  type: z.enum(["payment.succeeded", "payment.failed"]),
  data: z.object({ invoiceId: z.number().int().positive(), amount: z.number() }),
});

const toCents = (amount: number) => Math.round(amount * 100);

export async function POST(req: Request) {
  try {
    const secret = process.env.PAYFLOW_WEBHOOK_SECRET;
    if (!secret) {
      log("error", "PAYFLOW_WEBHOOK_SECRET is not set; rejecting all webhook events");
      return NextResponse.json({ error: "Webhook not configured" }, { status: 503 });
    }

    // Every event must be signed, including test events: use PayFlow's test secret locally.
    const rawBody = await req.text();
    const signature = req.headers.get(SIGNATURE_HEADER);
    if (!signature || !verifySignature(rawBody, signature, secret)) {
      return NextResponse.json({ error: "Invalid signature" }, { status: 401 });
    }

    let json: unknown;
    try {
      json = JSON.parse(rawBody);
    } catch {
      return NextResponse.json({ error: "Invalid event" }, { status: 400 });
    }
    const parsed = eventSchema.safeParse(json);
    if (!parsed.success) return NextResponse.json({ error: "Invalid event" }, { status: 400 });
    const event = parsed.data;

    if (await prisma.webhookEvent.findUnique({ where: { id: event.id } })) {
      return NextResponse.json({ received: true, duplicate: true });
    }

    if (event.type === "payment.succeeded") {
      const invoice = await prisma.invoice.findUnique({
        where: { id: event.data.invoiceId },
        select: { total: true },
      });
      if (!invoice) return NextResponse.json({ error: "Unknown invoice" }, { status: 404 });
      if (toCents(event.data.amount) !== toCents(invoice.total)) {
        log("warn", "webhook amount does not match invoice total", {
          eventId: event.id,
          invoiceId: event.data.invoiceId,
          amount: event.data.amount,
        });
        return NextResponse.json({ error: "Amount does not match the invoice total" }, { status: 422 });
      }
    }

    // Record the event ID and apply it atomically: a concurrent replay fails on the primary key and changes nothing.
    await prisma.$transaction(async (tx) => {
      await tx.webhookEvent.create({ data: { id: event.id, type: event.type } });
      if (event.type === "payment.succeeded") {
        await tx.invoice.updateMany({
          where: { id: event.data.invoiceId, status: { not: "PAID" } },
          data: { status: "PAID", paidAt: new Date() },
        });
      }
    });

    return NextResponse.json({ received: true });
  } catch (error) {
    return handleApiError(error);
  }
}
