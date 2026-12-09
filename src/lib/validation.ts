import { NextResponse } from "next/server";
import { z } from "zod";

/*
 * Request bodies are parsed with these schemas and only the parsed result is written to the
 * database. Each schema lists the fields a client may send; anything else (role, status,
 * userId, total, paidAt, ...) is dropped (F-05).
 */

export const registerSchema = z.object({
  name: z.string(),
  email: z.string(),
  password: z.string(),
  companyName: z.string().nullish(),
});

export const lineItemSchema = z.object({
  description: z.string(),
  quantity: z.number(),
  unitPrice: z.number(),
});

export const createInvoiceSchema = z.object({
  clientName: z.string(),
  clientEmail: z.string(),
  dueDate: z.string(),
  notes: z.string().nullish(),
  items: z.array(lineItemSchema).default([]),
});

export const updateInvoiceSchema = z.object({
  clientName: z.string().optional(),
  clientEmail: z.string().optional(),
  dueDate: z.string().optional(),
  notes: z.string().nullish(),
  // The only status change a user makes by hand. PAID is set by the payment webhook.
  status: z.literal("SENT").optional(),
});

/** Parses a request body; on failure returns a 400 response with one message per field. */
export function parseBody<T extends z.ZodType>(schema: T, body: unknown) {
  const result = schema.safeParse(body);
  if (result.success) return { data: result.data as z.output<T> };
  const fields = Object.fromEntries(result.error.issues.map((i) => [i.path.join(".") || "body", i.message]));
  return { error: NextResponse.json({ error: "Invalid request", fields }, { status: 400 }) };
}
