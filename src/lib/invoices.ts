import { prisma } from "@/lib/db";
import type { Session } from "@/lib/auth";
import { formatInvoiceNumber } from "@/lib/money";

export { calculateTotal } from "@/lib/money";

/** Next invoice number for a user: INV-0001, INV-0002, ... */
export async function nextInvoiceNumber(userId: number): Promise<string> {
  const count = await prisma.invoice.count({ where: { userId } });
  return formatInvoiceNumber(count + 1);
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
