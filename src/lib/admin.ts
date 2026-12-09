import { prisma } from "@/lib/db";
import { getSession } from "@/lib/auth";
import { forbidden, unauthorized } from "@/lib/api";

/**
 * Admin access is decided by the role stored in the database, not by a shared key or by the
 * role inside the session token, so demoting an admin takes effect on their next request.
 */
export async function requireAdmin(req: Request) {
  const session = await getSession(req);
  if (!session) return { error: unauthorized() };
  const user = await prisma.user.findUnique({ where: { id: session.userId }, select: { role: true } });
  if (user?.role !== "ADMIN") return { error: forbidden() };
  return { session };
}
