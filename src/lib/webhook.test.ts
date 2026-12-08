import { describe, expect, it } from "vitest";
import { signPayload, verifySignature } from "./webhook";

const secret = "whsec_test";
const payload = JSON.stringify({ id: "evt_1", type: "payment.succeeded", data: { invoiceId: 1, amount: 100 } });

describe("webhook signatures", () => {
  it("accepts a signature made with the shared secret", () => {
    expect(verifySignature(payload, signPayload(payload, secret), secret)).toBe(true);
  });

  it("rejects a payload that was changed after signing", () => {
    const signature = signPayload(payload, secret);
    expect(verifySignature(payload.replace("100", "1"), signature, secret)).toBe(false);
  });

  it("rejects a signature made with another secret", () => {
    expect(verifySignature(payload, signPayload(payload, "other"), secret)).toBe(false);
  });

  it("rejects a malformed signature", () => {
    expect(verifySignature(payload, "not-hex", secret)).toBe(false);
  });
});
