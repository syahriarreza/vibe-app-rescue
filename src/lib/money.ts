export type LineItemInput = {
  description: string;
  quantity: number;
  unitPrice: number;
};

/*
 * Money is exact (F-12): amounts are stored as DECIMAL with two decimals and all arithmetic is
 * done in integer cents (BigInt for the multiplication, so large values cannot lose precision).
 * Quantities have at most two decimals; a line is rounded half away from zero to the cent.
 */

/** Whole cents of an amount with at most two decimals, e.g. 10.1 -> 1010. */
export function toCents(amount: number): number {
  return Math.round(Number(amount) * 100);
}

function lineCents(item: LineItemInput): bigint {
  const hundredths = BigInt(Math.round(Number(item.quantity) * 100));
  const product = hundredths * BigInt(toCents(item.unitPrice));
  const half = BigInt(50);
  return (product < 0 ? product - half : product + half) / BigInt(100);
}

/** Amount of one line in dollars, exact to the cent. */
export function lineTotal(item: LineItemInput): number {
  return Number(lineCents(item)) / 100;
}

/** Invoice total in dollars, exact to the cent: 10.10 + 20.20 is 30.3, not 30.299999999999997. */
export function calculateTotal(items: LineItemInput[]): number {
  return Number(items.reduce((sum, item) => sum + lineCents(item), BigInt(0))) / 100;
}

/** Sum of amounts in dollars, added in cents. */
export function sumMoney(amounts: number[]): number {
  return amounts.reduce((sum, amount) => sum + toCents(amount), 0) / 100;
}

export function formatInvoiceNumber(sequence: number): string {
  return `INV-${String(sequence).padStart(4, "0")}`;
}

export function formatMoney(amount: number): string {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
  }).format(amount);
}
