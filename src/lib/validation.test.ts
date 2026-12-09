import { describe, expect, it } from "vitest";
import { MAX_BODY_BYTES, createInvoiceSchema, parseBody, registerSchema } from "./validation";

const invoice = {
  clientName: "Globex",
  clientEmail: "ap@globex.example",
  dueDate: "2027-03-31",
  items: [{ description: "Consulting", quantity: 2, unitPrice: 150.5 }],
};
const fieldsWithErrors = (result: { success: boolean; error?: { issues: { path: PropertyKey[] }[] } }) =>
  result.error?.issues.map((i) => i.path.join(".")) ?? [];

describe("createInvoiceSchema", () => {
  it("accepts a valid invoice", () => {
    expect(createInvoiceSchema.safeParse(invoice).success).toBe(true);
  });

  it.each([
    ["negative quantity", { items: [{ description: "x", quantity: -10, unitPrice: 100 }] }, "items.0.quantity"],
    ["negative price", { items: [{ description: "x", quantity: 1, unitPrice: -1 }] }, "items.0.unitPrice"],
    ["fractions of a cent", { items: [{ description: "x", quantity: 1, unitPrice: 10.005 }] }, "items.0.unitPrice"],
    ["no items", { items: [] }, "items"],
    ["invalid email", { clientEmail: "not-an-email" }, "clientEmail"],
    ["oversized client name", { clientName: "A".repeat(201) }, "clientName"],
    ["blank client name", { clientName: "   " }, "clientName"],
    ["invalid date", { dueDate: "2027-02-30" }, "dueDate"],
  ])("rejects %s", (_label, override, field) => {
    expect(fieldsWithErrors(createInvoiceSchema.safeParse({ ...invoice, ...override }))).toContain(field);
  });
});

describe("registerSchema", () => {
  const account = { name: "Erin", email: "erin@example.com", password: "correct-horse-battery" };

  it("accepts a valid sign-up", () => {
    expect(registerSchema.safeParse(account).success).toBe(true);
  });

  it.each([
    ["a short password", "1"],
    ["a password longer than bcrypt's 72 bytes", "é".repeat(37)],
  ])("rejects %s", (_label, password) => {
    expect(fieldsWithErrors(registerSchema.safeParse({ ...account, password }))).toContain("password");
  });
});

describe("parseBody size limit", () => {
  it("refuses bodies over the limit with 413", async () => {
    const body = JSON.stringify({ clientName: "A".repeat(MAX_BODY_BYTES) });
    const { error } = await parseBody(createInvoiceSchema, new Request("http://localhost/api", { method: "POST", body }));
    expect(error?.status).toBe(413);
  });
});
