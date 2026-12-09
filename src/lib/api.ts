import { NextResponse } from "next/server";

export function unauthorized() {
  return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
}

export function forbidden() {
  return NextResponse.json({ error: "Forbidden" }, { status: 403 });
}

export function notFound(what = "Resource") {
  return NextResponse.json({ error: `${what} not found` }, { status: 404 });
}

/** Central error handler so every route returns a consistent JSON error. */
export function handleApiError(error: unknown) {
  console.error("[api] unhandled error", error);
  const err = error instanceof Error ? error : new Error(String(error));
  return NextResponse.json(
    {
      error: err.message || "Internal Server Error",
      // Include details to make debugging easier from the browser console
      details: err.stack,
    },
    { status: 500 }
  );
}
