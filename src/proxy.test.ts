import { NextRequest } from "next/server";
import { describe, expect, it } from "vitest";
import { proxy } from "./proxy";

function request(method: string, path: string, headers: Record<string, string> = {}) {
  return new NextRequest(`http://localhost:3410${path}`, { method, headers: { host: "localhost:3410", ...headers } });
}

describe("proxy: CORS and CSRF for /api", () => {
  it("does not grant CORS to an unknown origin", () => {
    const res = proxy(request("OPTIONS", "/api/invoices", { origin: "https://evil.example" }));
    expect(res.headers.get("access-control-allow-origin")).toBeNull();
    expect(res.headers.get("access-control-allow-credentials")).toBeNull();
  });

  it("blocks a state-changing request sent from another site", () => {
    const res = proxy(request("POST", "/api/invoices", { origin: "https://evil.example" }));
    expect(res.status).toBe(403);
  });

  it("lets same-origin and non-browser requests through", () => {
    expect(proxy(request("POST", "/api/invoices", { origin: "http://localhost:3410" })).status).toBe(200);
    expect(proxy(request("DELETE", "/api/invoices/1")).status).toBe(200);
    expect(proxy(request("GET", "/api/invoices", { origin: "https://evil.example" })).status).toBe(200);
  });

  it("does not apply the CSRF check to signed webhooks", () => {
    expect(proxy(request("POST", "/api/webhooks/payflow", { origin: "https://evil.example" })).status).toBe(200);
  });
});
