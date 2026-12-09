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

export const loginSchema = z.object({
  email: z.string(),
  password: z.string(),
});

const badRequest = (error: string, fields?: Record<string, string>) =>
  NextResponse.json({ error, ...(fields && { fields }) }, { status: 400 });

/**
 * Reads and validates a JSON request body. Invalid JSON and invalid fields are client errors
 * (400 with one message per field), never a 500 with internals (F-11).
 */
export async function parseBody<T extends z.ZodType>(schema: T, req: Request) {
  let body: unknown;
  try {
    body = JSON.parse(await req.text());
  } catch {
    return { error: badRequest("Request body must be valid JSON") };
  }
  const result = schema.safeParse(body);
  if (result.success) return { data: result.data as z.output<T> };
  const fields = Object.fromEntries(result.error.issues.map((i) => [i.path.join(".") || "body", i.message]));
  return { error: badRequest("Invalid request", fields) };
}
