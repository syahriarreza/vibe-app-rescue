import { NextResponse, connection } from "next/server";
import { prisma } from "@/lib/db";
import { log } from "@/lib/log";

/**
 * Readiness: 200 only when the app can reach the database. Used by the Docker health check and
 * by load balancers; it reveals nothing beyond up/down.
 */
export async function GET() {
  await connection(); // always evaluated per request, never prerendered at build time
  try {
    await prisma.$queryRaw`SELECT 1`;
    return NextResponse.json({ status: "ok" }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    log("error", "health check failed", { error: (error as Error).message });
    return NextResponse.json({ status: "error" }, { status: 503, headers: { "Cache-Control": "no-store" } });
  }
}
