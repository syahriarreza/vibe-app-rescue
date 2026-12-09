import type { Prisma } from "@/generated/prisma/client";
import type { Session } from "@/lib/auth";
import { formatInvoiceNumber } from "@/lib/money";

export { calculateTotal } from "@/lib/money";

/**
 * Issues the next invoice number for a user: INV-0001, INV-0002, ... Call it inside the
 * transaction that creates the invoice. The UPDATE ... SET n = n + 1 RETURNING locks the user's
 * row, so concurrent creates get distinct numbers, and a deleted invoice's number is never
 * issued again (F-13).
 */
export async function nextInvoiceNumber(tx: Prisma.TransactionClient, userId: number): Promise<string> {
  const { lastInvoiceNumber } = await tx.user.update({
    where: { id: userId },
    data: { lastInvoiceNumber: { increment: 1 } },
    select: { lastInvoiceNumber: true },
  });
  return formatInvoiceNumber(lastInvoiceNumber);
}

/**
 * Filter for one invoice that belongs to the signed-in user. Every single-invoice query uses it,
 * so an invoice of another account behaves exactly like one that does not exist (F-04).
 * Returns null for an ID that is not a positive integer.
 */
export function ownInvoice(session: Session, rawId: string) {
  const id = Number(rawId);
  if (!Number.isSafeInteger(id) || id <= 0) return null;
  return { id, userId: session.userId };
}

type Money = { toNumber(): number };

/**
 * Prisma returns DECIMAL columns as Decimal objects. The API sends them as JSON numbers; values
 * with two decimals survive that exactly (30.3 serialises as 30.3).
 */
export function invoiceJson<T extends { total: Money; items?: { quantity: Money; unitPrice: Money }[] }>(invoice: T) {
  return {
    ...invoice,
    total: invoice.total.toNumber(),
    ...(invoice.items && {
      items: invoice.items.map((item) => ({
        ...item,
        quantity: item.quantity.toNumber(),
        unitPrice: item.unitPrice.toNumber(),
      })),
    }),
  };
}
