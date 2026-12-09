import { NextResponse } from "next/server";
import { z } from "zod";
import { calculateTotal } from "@/lib/money";

/*
 * Request bodies are parsed with these schemas and only the parsed result is written to the
 * database. Each schema lists the fields a client may send; anything else (role, status,
 * userId, total, paidAt, ...) is dropped (F-05).
 */

/*
 * They also enforce the rules the browser forms only suggest (F-10): the API is called
 * directly by anyone, so every limit that matters is checked here.
 */

const text = (max: number) =>
  z.string().trim().min(1, "Required").max(max, `Use at most ${max} characters`);
const email = z.email("Enter a valid email address").max(254, "Use at most 254 characters");
const isoDate = z.iso.date("Use a date in YYYY-MM-DD format");
const hasCents = (value: number) => Math.abs(value * 100 - Math.round(value * 100)) < 1e-6;
const amount = (rules: z.ZodNumber) => rules.refine(hasCents, "Use at most 2 decimal places");

// bcrypt only uses the first 72 bytes of a password, so longer ones are rejected instead of cut.
const newPassword = z
  .string()
  .min(12, "Use at least 12 characters")
  .refine((value) => new TextEncoder().encode(value).length <= 72, "Use at most 72 bytes");

export const registerSchema = z.object({
  name: text(100),
  email,
  password: newPassword,
  companyName: z.string().trim().max(100, "Use at most 100 characters").nullish(),
});

export const loginSchema = z.object({
  email: z.string().max(254),
  password: z.string().max(1000),
});

export const lineItemSchema = z.object({
  description: text(500),
  quantity: amount(z.number().positive("Must be greater than 0").max(1_000_000)),
  unitPrice: amount(z.number().min(0, "Must not be negative").max(1_000_000_000)),
});

export const createInvoiceSchema = z.object({
  clientName: text(200),
  clientEmail: email,
  dueDate: isoDate,
  notes: z.string().max(2000, "Use at most 2000 characters").nullish(),
  items: z
    .array(lineItemSchema)
    .min(1, "Add at least one item")
    .max(100, "Use at most 100 items")
    // The total column is DECIMAL(12, 2).
    .refine((items) => calculateTotal(items) <= 9_999_999_999.99, "Invoice total is too large"),
});

export const updateInvoiceSchema = z.object({
  clientName: text(200).optional(),
  clientEmail: email.optional(),
  dueDate: isoDate.optional(),
  notes: z.string().max(2000, "Use at most 2000 characters").nullish(),
  // The only status change a user makes by hand. PAID is set by the payment webhook.
  status: z.literal("SENT").optional(),
});

/** Largest JSON body any endpoint accepts; anything bigger is refused before parsing. */
export const MAX_BODY_BYTES = 1_000_000;

const tooLarge = () => NextResponse.json({ error: "Request body is too large" }, { status: 413 });

const badRequest = (error: string, fields?: Record<string, string>) =>
  NextResponse.json({ error, ...(fields && { fields }) }, { status: 400 });

/** Reads the body as text, stopping as soon as it exceeds `max` bytes (null when it does). */
async function readLimited(req: Request, max: number): Promise<string | null> {
  if (Number(req.headers.get("content-length") ?? 0) > max) return null;
  if (!req.body) return "";
  const reader = req.body.getReader();
  const decoder = new TextDecoder();
  let size = 0;
  let text = "";
  for (;;) {
    const { done, value } = await reader.read();
    if (done) return text + decoder.decode();
    size += value.byteLength;
    if (size > max) {
      await reader.cancel();
      return null;
    }
    text += decoder.decode(value, { stream: true });
  }
}

/**
 * Reads and validates a JSON request body. Invalid JSON and invalid fields are client errors
 * (400 with one message per field), never a 500 with internals (F-11).
 */
export async function parseBody<T extends z.ZodType>(schema: T, req: Request) {
  const raw = await readLimited(req, MAX_BODY_BYTES);
  if (raw === null) return { error: tooLarge() };

  let body: unknown;
  try {
    body = JSON.parse(raw);
  } catch {
    return { error: badRequest("Request body must be valid JSON") };
  }
  const result = schema.safeParse(body);
  if (result.success) return { data: result.data as z.output<T> };
  const fields = Object.fromEntries(result.error.issues.map((i) => [i.path.join(".") || "body", i.message]));
  return { error: badRequest("Invalid request", fields) };
}
