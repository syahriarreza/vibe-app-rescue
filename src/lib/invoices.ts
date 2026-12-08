import { prisma } from "@/lib/db";
import { formatInvoiceNumber } from "@/lib/money";

export { calculateTotal } from "@/lib/money";

/** Next invoice number for a user: INV-0001, INV-0002, ... */
export async function nextInvoiceNumber(userId: number): Promise<string> {
  const count = await prisma.invoice.count({ where: { userId } });
  return formatInvoiceNumber(count + 1);
}
