import { afterEach, describe, expect, it, vi } from "vitest";
import { z } from "zod";
import { handleApiError } from "./api";
import { parseBody } from "./validation";

afterEach(() => vi.restoreAllMocks());

describe("handleApiError", () => {
  it("returns a generic message and a request ID, and logs the details", async () => {
    const logged = vi.spyOn(console, "error").mockImplementation(() => {});
    const res = handleApiError(new Error("Invalid `prisma.invoice.create()` invocation"));
    const body = await res.json();

    expect(res.status).toBe(500);
    expect(body).toEqual({ error: "Something went wrong", requestId: expect.any(String) });
    expect(JSON.parse(logged.mock.calls[0][0] as string)).toMatchObject({
      level: "error",
      requestId: body.requestId,
      error: "Invalid `prisma.invoice.create()` invocation",
    });
  });
});

describe("parseBody", () => {
  const schema = z.object({ name: z.string() });
  const post = (body: string) => new Request("http://localhost/api", { method: "POST", body });

  it("answers invalid JSON with 400", async () => {
    const { error } = await parseBody(schema, post("{not json"));
    expect(error?.status).toBe(400);
    expect(await error?.json()).toEqual({ error: "Request body must be valid JSON" });
  });

  it("answers invalid fields with 400 and a message per field", async () => {
    const { error } = await parseBody(schema, post("{}"));
    expect(error?.status).toBe(400);
    expect((await error?.json()).fields).toHaveProperty("name");
  });
});
