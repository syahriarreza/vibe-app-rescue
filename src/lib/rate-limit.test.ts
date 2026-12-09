import { describe, expect, it } from "vitest";
import { clientIp } from "./rate-limit";

const req = (headers: Record<string, string>) => new Request("http://localhost/api/auth/login", { headers });

describe("clientIp", () => {
  it("uses the address added by the nearest proxy (right-most entry)", () => {
    expect(clientIp(req({ "x-forwarded-for": "6.6.6.6, 203.0.113.7" }))).toBe("203.0.113.7");
  });

  it("falls back to a shared bucket without the header", () => {
    expect(clientIp(req({}))).toBe("unknown");
  });
});
