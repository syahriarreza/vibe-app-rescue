# vibe-app-rescue

> [!CAUTION]
> **This version is deliberately insecure. Do not deploy it, and do not reuse its code.**
> It is the "before" half of a case study. The app was written on purpose with the mistakes that AI app builders typically make, so they can be audited and fixed in public. Every planted flaw is listed in [`docs/injected-flaws.md`](docs/injected-flaws.md). The secrets in `.env` are fake demo values.

**Invoice Tracker** is a small multi-user SaaS: freelancers and small businesses sign up, create invoices with line items, mark them as sent, and get them marked as paid when a (simulated) PayFlow payment webhook arrives. An admin page lists all accounts.

It looks and behaves like a typical app produced by Lovable, Bolt, v0 or Cursor: clean UI, TypeScript, passing tests, one-command Docker setup. Underneath, it leaks data, trusts the client and breaks under ordinary use.

## Stack

Next.js 16 (App Router, Route Handlers, `proxy.ts`) · React 19 · TypeScript · Tailwind CSS 4 · Prisma 7 with `@prisma/adapter-pg` · PostgreSQL 18 · Docker Compose · Vitest · Playwright. Exact versions are pinned in `package.json` and `package-lock.json`.

## Run it locally

Requirements: Docker with Compose v2 and Node.js 22.

```bash
npm run env:init        # creates .env from .env.example with fresh random secrets (never committed)
docker compose up -d --wait
```

This builds the app, starts PostgreSQL, applies migrations, seeds demo data and waits until both containers are healthy. Open <http://localhost:3410>. PostgreSQL is not published to the host.

Demo accounts (created by `prisma/seed.ts`):

| Email | Password | Role |
|-------|----------|------|
| `alice@example.com` | `alice-demo-pass` | user, 3 invoices |
| `bob@example.com` | `bob-demo-pass` | user, 2 invoices |
| `admin@example.com` | `admin-demo-pass` | admin |

Stop with `docker compose down` (add `-v` to delete the data).

## Tests

```bash
npm ci
npx playwright install chromium   # once
npm test                          # unit tests, then end-to-end tests
```

| Command | What it runs |
|---------|--------------|
| `npm run test:unit` | Vitest unit tests in `src/**/*.test.ts` (money math, invoice numbers, session tokens, webhook signatures) |
| `npm run test:e2e` | Playwright tests in `tests/e2e/`. Starts the stack with `docker compose up -d --build --wait` first; set `SKIP_COMPOSE=1` to use an already running app, `APP_URL` to point elsewhere. |
| `npm run test:exploits` | The exploit suite in `tests/exploits/`: one file per audit finding, attacking the running app over HTTP and in a real browser. It asserts the safe behaviour, so **every test fails on this version**. Not part of `npm test`. |
| `npm run lint`, `npm run typecheck` | ESLint and TypeScript |

The normal tests cover sign-up, login, logout, creating and searching invoices, the admin page and a signed payment webhook. They all pass. That is the point: passing tests do not mean the app is safe. The audit with all 13 findings is in [`docs/AUDIT.md`](docs/AUDIT.md).

## Layout

```
src/app/            pages (client components) and API route handlers under src/app/api
src/lib/            auth (JWT cookie), Prisma client, money helpers, webhook signatures
src/proxy.ts        CORS for /api/*
prisma/             schema, migrations, seed
tests/e2e/          Playwright tests
tests/exploits/     exploit suite, one file per audit finding
docs/               audit, injected flaws, raw scanner reports (scans/), exploit run output (evidence/)
```

## Case study

1. **Before** (git tag `before`): this version.
2. **Audit**: findings with severity, business impact and a test that proves each one.
3. **Fixes**: security, then reliability and production readiness.
4. **After**: the same app, with the exploit tests turned into passing regression tests.
