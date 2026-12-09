import { randomUUID } from "node:crypto";
import { NextResponse } from "next/server";
import { log } from "@/lib/log";

export function unauthorized() {
  return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
}

export function forbidden() {
  return NextResponse.json({ error: "Forbidden" }, { status: 403 });
}

export function notFound(what = "Resource") {
  return NextResponse.json({ error: `${what} not found` }, { status: 404 });
}

/**
 * Central handler for unexpected errors. The client gets a generic message and a request ID;
 * the details (message, stack, query) go to the server log under the same ID (F-11).
 */
export function handleApiError(error: unknown) {
  const requestId = randomUUID();
  const err = error instanceof Error ? error : new Error(String(error));
  log("error", "unhandled API error", { requestId, error: err.message, stack: err.stack });
  return NextResponse.json({ error: "Something went wrong", requestId }, { status: 500 });
}
