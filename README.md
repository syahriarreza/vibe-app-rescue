# vibe-app-rescue

**Case study: taking an AI-built app from "works in the demo" to "safe in production".**

Invoice Tracker is a small multi-user SaaS built the way Lovable, Bolt, v0 and Cursor build apps: Next.js, TypeScript, Prisma, PostgreSQL, Docker, a clean UI and a test suite that passes. It was audited, every finding was proven with an attack test, and then everything was fixed, one commit per finding.

> **About this app.** Invoice Tracker is a reference app built for this case study, not a client project. Its flaws copy mistakes that are common in AI-built apps and were planted on purpose (listed in [`docs/injected-flaws.md`](docs/injected-flaws.md)); the audit and the fixes were done the same way as for a client.

| | Before (tag `before`) | After (`main`) |
|---|---|---|
| Attacks from the audit that still work | **25 of 25** | **0 of 25** |
| Findings open | 13 (4 critical, 4 high, 5 medium) | 0 |
| `npm audit` | 3 high | 0 |
| Secrets in the public JavaScript (Gitleaks) | 1 | 0 |
| Container user | root | `node` (non-root) |
| CI | none | lint, types, tests, attack suite, audit, secret scan |

## The problem with vibe-coded apps

AI app builders are very good at the happy path. The code type-checks, the demo works and the generated tests pass. What they get wrong is everything a demo never exercises: who is allowed to see which record, what happens when someone calls the API directly instead of using the form, which values end up in the browser, and how the app behaves with real money, real load and real attackers.

The `before` version of this app has exactly those mistakes. Its own tests all pass. Standard scanners (npm audit, Semgrep with 264 rules, Gitleaks) found none of the access-control, injection or business-logic flaws; Gitleaks caught only the leaked secrets (in git and in the public JavaScript).

## What the audit found

Full report with business impact and proof for each finding: [`docs/AUDIT.md`](docs/AUDIT.md).

| ID | Finding | Severity | Fixed in |
|----|---------|----------|----------|
| F-01 | SQL injection in invoice search: any user could dump every account's email and password hash | Critical | `ec6cc2f` |
| F-02 | Sessions signed with a default secret: anyone could log in as anyone, including the admin | Critical | `5062358` |
| F-03 | Admin API key shipped in the public JavaScript: anonymous download of all accounts | Critical | `744ae2e` |
| F-04 | No ownership check: any user could read, change or delete any invoice (IDOR) | Critical | `8965338` |
| F-05 | Mass assignment: sign up as admin, create invoices already "paid", move invoices between accounts | High | `be76340` |
| F-06 | Unsigned "payment received" webhooks accepted: invoices marked paid without payment | High | `f081f7c` |
| F-07 | Secrets committed to git | High | `6aa9f15` |
| F-08 | Any website could read a logged-in user's data (CORS reflection + `SameSite=None`) | High | `2f64f93` |
| F-09 | Unlimited password guessing | Medium | `ad23afb` |
| F-10 | Server accepted anything the form would reject (negative amounts, invalid emails, 1-character passwords) | Medium | `8bff00b` |
| F-11 | Error responses leaked queries and stack traces | Medium | `cd65d25` |
| F-12 | Money as floating point: $10.10 + $20.20 stored as 30.299999999999997 | Medium | `1343d9d` |
| F-13 | Invoice numbering broke after a delete and under concurrent use | Medium | `bf6445c` |

## What was fixed

**Security.** Parameterised queries and a lint rule that bans raw SQL strings; a required, strong session secret (the server refuses to start without one); admin access decided by the role in the database, not by a shared key; every invoice query scoped to its owner; request bodies parsed against allow-listed schemas; webhooks require a valid signature, are de-duplicated and must match the invoice amount; secrets out of git and rotated; no cross-site API access, `SameSite=Lax` cookies and a cross-site request check.

**Reliability.** Server-side validation with field-level messages and a body size limit; login throttling stored in the database; generic error responses with a request ID and structured JSON logs; exact decimal money; atomic, never-reused invoice numbers.

**Production readiness.** Security headers; a multi-stage Docker image that runs as a non-root user with a health check; migrations in a separate one-shot step and demo data only in the demo stack; a production Compose file with secrets from the environment, a read-only filesystem and dropped capabilities; a CI workflow with actions pinned by commit SHA; Dependabot with a 7-day cooldown.

What was deliberately left out, and why, is listed in the audit (for example per-session revocation and a script-src Content Security Policy).

## Proof

**The attacks, before and after.** Each finding has an automated attack in `tests/exploits/` (25 tests, over HTTP and in a real browser). The suite asserts the safe behaviour, so a test fails while the hole is open. `npm run compare` runs the same suite against the `before` tag and against the current code:

| | Tests | Attacks stopped |
|---|---:|---:|
| `before` | 25 | 0 |
| `main` | 25 | 25 |

Per finding: [`docs/evidence/before-after.md`](docs/evidence/before-after.md). Full runs: [`exploits-before.txt`](docs/evidence/exploits-before.txt), [`exploits-after.txt`](docs/evidence/exploits-after.txt).

**The normal tests still pass.** `npm test` runs 42 unit tests and 6 end-to-end browser tests (the `before` version had 15 unit tests, also passing). Every fix was checked against both suites.

**Scanners, same versions and rules as the audit.** Raw reports in [`docs/scans/`](docs/scans/) and [`docs/scans/after/`](docs/scans/after/).

| Scanner | Before | After |
|---------|--------|-------|
| npm audit | 3 high (`effect` ReDoS via the Prisma CLI) | 0 |
| Semgrep 1.187.0 (264 rules before, 265 after) | 2: container runs as root; no npm minimum release age | 1: no npm minimum release age (accepted: npm 10 has no such setting; mitigated with `npm ci` and a Dependabot cooldown) |
| Gitleaks, public JavaScript | 1 (admin key) | 0 |
| Gitleaks, git history | 2 (`.env`) | The same 2 old values plus the old admin key quoted in the audit evidence: all 3 rotated or deleted, and the F-07 attack tests prove they no longer work |

## Run it

Requirements: Docker with Compose v2 and Node.js 22.

```bash
npm ci
npx playwright install chromium   # once, for the browser tests
npm run env:init                  # .env with fresh random secrets (never committed)
docker compose up -d --wait       # app on http://localhost:3410
```

Demo accounts (demo stack only): `alice@example.com` / `alice-demo-pass`, `bob@example.com` / `bob-demo-pass`, `admin@example.com` / `admin-demo-pass`.

| Command | What it does |
|---------|--------------|
| `npm test` | Unit tests, then end-to-end tests (starts the stack) |
| `npm run test:exploits` | The 25 attack tests against the running app |
| `npm run compare` | Attack suite against `before` and against the current code, one after the other |
| `npm run lint`, `npm run typecheck` | ESLint and TypeScript |

Production configuration (secrets from an env file kept outside git, app on `127.0.0.1:3420` behind a TLS proxy):

```bash
docker compose -f compose.prod.yml --env-file /path/to/prod.env up -d --build --wait
```

The variables it needs are listed at the top of `compose.prod.yml`.

## Layout

```
src/app/            pages and API route handlers (src/app/api)
src/lib/            auth, validation, rate limiting, money, logging, webhook signatures
src/proxy.ts        CORS and cross-site request check for /api
prisma/             schema, migrations, demo seed
tests/e2e/          end-to-end tests (Playwright)
tests/exploits/     attack suite, one file per finding
scripts/            env:init, compare
docs/               audit, planted flaws (injected-flaws.md), scanner reports, test evidence
```

## Have an AI-built app like this?

This repository shows the service end to end on an app built to look like a real client project. The same work applies to apps made with Lovable, Bolt, v0, Cursor, Replit or Copilot:

- **Audit.** Security and reliability review of the code, configuration, git history and dependencies, with every finding ranked by business impact and proven by an attack that runs again after the fix.
- **Fix.** Small, reviewable commits, one per finding, without rewriting the app or changing what it does for users.
- **Production setup.** Hardened Docker image, migrations, secrets handling, health checks, logging and a CI pipeline that keeps the attacks from coming back.
- **Handover.** An audit report your team, investors or customers can read, plus the before/after evidence.
