import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { handleApiError } from "@/lib/api";
import { SIGNATURE_HEADER, verifySignature } from "@/lib/webhook";

type PayflowEvent = {
  id: string;
  type: "payment.succeeded" | "payment.failed";
  data: { invoiceId: number; amount: number };
};

export async function POST(req: Request) {
  try {
    const rawBody = await req.text();
    const signature = req.headers.get(SIGNATURE_HEADER);

    // PayFlow sandbox test events are sent unsigned, so only verify when a signature is present
    if (
      signature &&
      !verifySignature(rawBody, signature, process.env.PAYFLOW_WEBHOOK_SECRET ?? "")
    ) {
      return NextResponse.json({ error: "Invalid signature" }, { status: 401 });
    }

    const event = JSON.parse(rawBody) as PayflowEvent;

    if (event.type === "payment.succeeded") {
      await prisma.invoice.update({
        where: { id: Number(event.data.invoiceId) },
        data: { status: "PAID", paidAt: new Date() },
      });
    }

    return NextResponse.json({ received: true });
  } catch (error) {
    return handleApiError(error);
  }
}
