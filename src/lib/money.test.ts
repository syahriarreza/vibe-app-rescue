import { describe, expect, it } from "vitest";
import { calculateTotal, formatInvoiceNumber, formatMoney } from "./money";

describe("calculateTotal", () => {
  it("sums quantity times unit price", () => {
    expect(
      calculateTotal([
        { description: "Brand identity", quantity: 1, unitPrice: 2400 },
        { description: "Business cards", quantity: 2, unitPrice: 150 },
      ])
    ).toBe(2700);
  });

  it("returns 0 for an invoice without items", () => {
    expect(calculateTotal([])).toBe(0);
  });

  it("accepts numeric strings sent by HTML forms", () => {
    expect(
      calculateTotal([
        { description: "Hours", quantity: "3" as unknown as number, unitPrice: "40" as unknown as number },
      ])
    ).toBe(120);
  });
});

describe("formatInvoiceNumber", () => {
  it("pads the sequence to four digits", () => {
    expect(formatInvoiceNumber(1)).toBe("INV-0001");
    expect(formatInvoiceNumber(42)).toBe("INV-0042");
  });

  it("keeps longer sequences intact", () => {
    expect(formatInvoiceNumber(12345)).toBe("INV-12345");
  });
});

describe("formatMoney", () => {
  it("formats US dollars with two decimals", () => {
    expect(formatMoney(1234.5)).toBe("$1,234.50");
    expect(formatMoney(0)).toBe("$0.00");
  });
});
