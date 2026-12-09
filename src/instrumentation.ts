/** Runs once when the server starts, before it accepts requests. */
export async function register() {
  if (process.env.NEXT_RUNTIME !== "nodejs") return;
  const { getJwtSecret } = await import("@/lib/auth");
  try {
    getJwtSecret();
  } catch (error) {
    // Fail fast: a server without a signing key must not start (F-02).
    const { log } = await import("@/lib/log");
    log("error", "refusing to start", { error: (error as Error).message });
    process.exit(1);
  }
}
