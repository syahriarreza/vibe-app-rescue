import { createHmac, timingSafeEqual } from "node:crypto";

export const SIGNATURE_HEADER = "x-payflow-signature";

/** PayFlow signs the raw request body with HMAC-SHA256 (hex). */
export function signPayload(payload: string, secret: string): string {
  return createHmac("sha256", secret).update(payload).digest("hex");
}

export function verifySignature(
  payload: string,
  signature: string,
  secret: string
): boolean {
  const expected = Buffer.from(signPayload(payload, secret), "hex");
  const received = Buffer.from(signature, "hex");
  if (expected.length !== received.length) return false;
  return timingSafeEqual(expected, received);
}
