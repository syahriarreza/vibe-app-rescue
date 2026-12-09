import { describe, expect, it, vi } from "vitest";
import { createSessionToken, getSession, verifySessionToken } from "./auth";

const user = { id: 7, email: "alice@example.com", role: "USER" as const };

describe("session tokens", () => {
  it("round-trips the user id, email and role", async () => {
    const token = await createSessionToken(user);
    expect(await verifySessionToken(token)).toEqual({ userId: 7, email: "alice@example.com", role: "USER" });
  });

  it("rejects a tampered token", async () => {
    const token = await createSessionToken(user);
    expect(await verifySessionToken(token.slice(0, -2) + "xx")).toBeNull();
  });

  it("reads the session from the cookie header", async () => {
    const token = await createSessionToken(user);
    const req = new Request("http://localhost/api/auth/me", {
      headers: { cookie: `theme=dark; session=${token}` },
    });
    expect((await getSession(req))?.userId).toBe(7);
  });

  it("reads the session from a bearer token", async () => {
    const token = await createSessionToken(user);
    const req = new Request("http://localhost/api/auth/me", {
      headers: { authorization: `Bearer ${token}` },
    });
    expect((await getSession(req))?.email).toBe("alice@example.com");
  });

  it("returns null without credentials", async () => {
    expect(await getSession(new Request("http://localhost/api/auth/me"))).toBeNull();
  });
});

describe("signing key", () => {
  it.each([["missing", ""], ["too short", "dev-secret-change-me"]])("refuses a %s JWT_SECRET", async (_label, value) => {
    vi.resetModules();
    vi.stubEnv("JWT_SECRET", value);
    try {
      const { getJwtSecret, createSessionToken: sign } = await import("./auth");
      expect(() => getJwtSecret()).toThrow(/JWT_SECRET/);
      await expect(sign(user)).rejects.toThrow(/JWT_SECRET/);
    } finally {
      vi.unstubAllEnvs();
    }
  });
});
