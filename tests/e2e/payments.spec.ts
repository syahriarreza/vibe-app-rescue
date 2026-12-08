import "dotenv/config";
import { createHmac } from "node:crypto";
import { expect, test } from "@playwright/test";

const secret = process.env.PAYFLOW_WEBHOOK_SECRET ?? "";

test("a signed PayFlow payment marks the invoice as paid", async ({ page, request }) => {
  const email = `payer-${Date.now()}@example.com`;
  const register = await page.request.post("/api/auth/register", {
    data: { name: "Pat Payee", email, password: "correct-horse-battery" },
  });
  expect(register.status()).toBe(201);

  const created = await page.request.post("/api/invoices", {
    data: {
      clientName: "Globex",
      clientEmail: "ap@globex.example",
      dueDate: "2027-02-15",
      items: [{ description: "Website maintenance", quantity: 1, unitPrice: 300 }],
    },
  });
  expect(created.status()).toBe(201);
  const invoice = await created.json();
  expect(invoice.status).toBe("DRAFT");

  const body = JSON.stringify({
    id: `evt_${Date.now()}`,
    type: "payment.succeeded",
    data: { invoiceId: invoice.id, amount: 300 },
  });
  const webhook = await request.post("/api/webhooks/payflow", {
    data: body,
    headers: {
      "content-type": "application/json",
      "x-payflow-signature": createHmac("sha256", secret).update(body).digest("hex"),
    },
  });
  expect(webhook.status()).toBe(200);

  await page.goto(`/invoices/${invoice.id}`);
  await expect(page.getByTestId("invoice-status")).toHaveText("PAID");
});

test("a webhook with a wrong signature is rejected", async ({ request }) => {
  const body = JSON.stringify({ id: "evt_bad", type: "payment.succeeded", data: { invoiceId: 1, amount: 1 } });
  const res = await request.post("/api/webhooks/payflow", {
    data: body,
    headers: { "content-type": "application/json", "x-payflow-signature": "00".repeat(32) },
  });
  expect(res.status()).toBe(401);
});
