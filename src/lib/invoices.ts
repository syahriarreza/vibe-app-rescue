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
