import { prisma } from "@/lib/db";

/**
 * Login throttling (F-09). Failed attempts are counted in a sliding 15-minute window under three
 * keys, and a login is refused while any key is over its limit:
 * - account + IP (5): stops guessing one account from one address without affecting anyone else;
 * - account (20): caps guessing one account from many addresses or spoofed X-Forwarded-For values;
 * - IP (100): caps trying common passwords across many accounts from one address.
 */
export const LOGIN_WINDOW_MS = 15 * 60 * 1000;

const limits = (email: string, ip: string) => [
  { key: `account-ip:${email}|${ip}`, max: 5 },
  { key: `account:${email}`, max: 20 },
  { key: `ip:${ip}`, max: 100 },
];

const normalize = (email: string) => email.trim().toLowerCase();

/**
 * Client address for rate limiting: the right-most X-Forwarded-For entry, i.e. the address the
 * nearest proxy saw. Next.js only fills the header when the client did not send one, so in
 * production run the app behind a reverse proxy that sets it; the per-account limit does not
 * depend on the address at all.
 */
export function clientIp(req: Request): string {
  const forwarded = req.headers.get("x-forwarded-for")?.split(",").map((part) => part.trim()).filter(Boolean);
  return forwarded?.at(-1) ?? "unknown";
}

/** Seconds until the next attempt is allowed, or null when the login may be attempted now. */
export async function loginRetryAfter(email: string, ip: string): Promise<number | null> {
  const since = new Date(Date.now() - LOGIN_WINDOW_MS);
  let wait = 0;
  for (const { key, max } of limits(normalize(email), ip)) {
    const recent = await prisma.loginFailure.findMany({
      where: { key, createdAt: { gte: since } },
      orderBy: { createdAt: "desc" },
      take: max,
      select: { createdAt: true },
    });
    if (recent.length < max) continue;
    // Allowed again once the oldest of the last `max` failures leaves the window.
    const freeAt = recent[max - 1].createdAt.getTime() + LOGIN_WINDOW_MS;
    wait = Math.max(wait, Math.ceil((freeAt - Date.now()) / 1000));
  }
  return wait > 0 ? wait : null;
}

export async function recordLoginFailure(email: string, ip: string) {
  const keys = limits(normalize(email), ip).map(({ key }) => ({ key }));
  await prisma.$transaction([
    prisma.loginFailure.deleteMany({ where: { createdAt: { lt: new Date(Date.now() - LOGIN_WINDOW_MS) } } }),
    prisma.loginFailure.createMany({ data: keys }),
  ]);
}

/** A successful login clears the failures of this account (the per-IP count is kept). */
export async function clearLoginFailures(email: string, ip: string) {
  const [accountIp, account] = limits(normalize(email), ip);
  await prisma.loginFailure.deleteMany({ where: { key: { in: [accountIp.key, account.key] } } });
}
