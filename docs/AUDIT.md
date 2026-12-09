# Security and Reliability Audit: Invoice Tracker

| | |
|---|---|
| **Version audited** | git tag `before` (commit `60e1e1e`) |
| **Date** | 9 December 2026 |
| **Scope** | Web app and API (`src/`), database schema and seed (`prisma/`), configuration (`.env`, `.gitignore`, `Dockerfile`, `docker-compose.yml`, `.npmrc`), git history, dependencies |
| **Method** | Manual code review, attacks against the running app over HTTP and in a real browser, automated scanners (npm audit, Semgrep, Gitleaks) |
| **Result** | 13 findings: 4 critical, 4 high, 5 medium. Every finding is proven by an automated attack test. |
| **Status** | All 13 fixed on `main`, each in its own commit (Status column below). The 25 exploit tests that fail on `before` pass on `main` and run in CI. |

## Executive summary

Invoice Tracker works well in a demo, but in its current state it should not hold real customer data. Anyone who signs up for a free account, or simply visits the website, can read every customer's invoices and client contacts, download the list of all accounts with their scrambled passwords, log in as any customer without knowing their password, and mark any invoice as paid without paying. Several of these attacks need nothing more than a web browser and a few minutes. In addition, normal use can break the app: after a customer deletes an invoice, they cannot create new ones, and invoice totals can be off by fractions of a cent. None of this shows up in the app's own tests, which all pass, and the standard automated scanners caught only the leaked passwords in the code history. The good news is that every problem has a well-understood fix, the app is small, and each finding already has a test that will confirm when it is fixed. We recommend fixing the four critical and four high findings before any launch, which we estimate at two to three working days, followed by the medium findings.

## Severity scale

| Severity | Meaning |
|----------|---------|
| **Critical** | An outsider or any free account can take over accounts or read or change all customers' data. Fix before launch. |
| **High** | Serious harm to customers, money or trust, but needs an extra condition (a victim visiting a page, access to the code) or affects part of the data. Fix before launch. |
| **Medium** | Makes other attacks easier, damages data quality, or breaks the app for some users. Fix soon after. |
| **Low** | Hardening and good practice. |

## Findings

| ID | Finding | Severity | Exploit test | Status |
|----|---------|----------|--------------|--------|
| F-01 | SQL injection in invoice search | Critical | `tests/exploits/f01-sql-injection.test.ts` | Fixed in `ec6cc2f` |
| F-02 | Login sessions can be forged with a default secret | Critical | `tests/exploits/f02-forged-session.test.ts` | Fixed in `5062358` |
| F-03 | Admin API key is published in the website's JavaScript | Critical | `tests/exploits/f03-admin-key-in-bundle.test.ts` | Fixed in `744ae2e` |
| F-04 | Any user can read, change and delete any invoice (IDOR) | Critical | `tests/exploits/f04-idor.test.ts` | Fixed in `8965338` |
| F-05 | Users can set fields they should not control (mass assignment) | High | `tests/exploits/f05-mass-assignment.test.ts` | Fixed in `be76340` |
| F-06 | Fake "payment received" messages are accepted | High | `tests/exploits/f06-webhook-forgery.test.ts` | Fixed in `f081f7c` |
| F-07 | Secrets are stored in the git repository | High | `tests/exploits/f07-secrets-in-git.test.ts` | Fixed in `6aa9f15` |
| F-08 | Any website can read a logged-in user's data | High | `tests/exploits/f08-cross-origin.test.ts` | Fixed in `2f64f93` |
| F-09 | Unlimited password guessing on login | Medium | `tests/exploits/f09-login-brute-force.test.ts` | Fixed in `ad23afb` |
| F-10 | The server accepts any input the form would reject | Medium | `tests/exploits/f10-input-validation.test.ts` | Fixed in `8bff00b` |
| F-11 | Error messages reveal internal details | Medium | `tests/exploits/f11-error-leak.test.ts` | Fixed in `cd65d25` |
| F-12 | Money is calculated with rounding errors | Medium | `tests/exploits/f12-float-money.test.ts` | Fixed in `1343d9d` |
| F-13 | Creating invoices fails after a delete or under load | Medium | `tests/exploits/f13-invoice-numbering.test.ts` | Fixed in `bf6445c` |

---

### F-01 SQL injection in invoice search · Critical

**Where:** `src/app/api/invoices/route.ts:16-22`. The search text `q` is pasted into an SQL string run by `prisma.$queryRawUnsafe`.

**What an attacker does:** signs up for a free account and types a crafted search, for example `') UNION SELECT id, email, name, "passwordHash", NULL, 0, now(), now() FROM "User" --`. The invoice list then shows every account's email address and password hash. `') OR 1=1 --` shows every customer's invoices. The same hole can be used to read any table in the database.

**Business impact:** a complete leak of customer accounts and invoices. Password hashes can be cracked offline, and people reuse passwords on other sites. This is a reportable data breach in most jurisdictions.

**Proof:** both tests in the file fail on `before`: the response contains the victim's email and bcrypt hashes, and the victim's invoice appears in the attacker's search.

**Fix:** use Prisma's query API (`where: { userId, OR: [{ clientName: { contains: q, mode: "insensitive" } }, { number: { contains: q, mode: "insensitive" } }] }`) or the parameterised `$queryRaw` tagged template. Ban `$queryRawUnsafe` and `$executeRawUnsafe` with a lint rule.

**Status: fixed** in `ec6cc2f`. Search is a Prisma `findMany` filter (`contains`, `mode: "insensitive"`) scoped to the user; ESLint rejects any `*RawUnsafe` call.

### F-02 Login sessions can be forged with a default secret · Critical

**Where:** `src/lib/auth.ts:7-9` falls back to `"dev-secret-change-me"` when `JWT_SECRET` is missing, and neither `.env` nor `docker-compose.yml` sets it.

**What an attacker does:** signs their own session token with the default secret and sends it as a cookie or `Authorization: Bearer` header. The app accepts it as any user ID and any role. The test tries six well-known default secrets; one works.

**Business impact:** full account takeover of any customer, including the admin, without a password. Every invoice can be read, changed or deleted in the victim's name.

**Proof:** the test's forged token for a fresh victim returns the victim's profile from `/api/auth/me` (HTTP 200).

**Fix:** remove the fallback and refuse to start without a `JWT_SECRET` of at least 32 random bytes; generate it per environment and keep it out of git. Re-read the role from the database instead of trusting the token. Rotate the secret on deploy, which also logs everyone out of tokens signed with the old one.

**Status: fixed** in `5062358`. No fallback secret: the server exits at startup unless `JWT_SECRET` has at least 32 bytes (`src/instrumentation.ts`), and verification accepts only HS256. `npm run env:init` generates the secret per environment. The admin role is re-read from the database by the admin API (F-03).

### F-03 Admin API key is published in the website's JavaScript · Critical

**Where:** `src/app/admin/page.tsx:29` sends `process.env.NEXT_PUBLIC_ADMIN_API_KEY`; `src/app/api/admin/users/route.ts:7-14` trusts that key alone and returns full user records. Next.js copies every `NEXT_PUBLIC_` value into the JavaScript files it serves to browsers.

**What an attacker does:** without logging in, opens `/admin`, downloads the JavaScript files it references, finds `"x-admin-key":"adm_..."`, and calls `/api/admin/users` with it. The response lists every account, including the `passwordHash` field. The admin page itself is only hidden by a check in the browser.

**Business impact:** anyone on the internet can download the full customer list with password hashes. The key cannot be kept secret as long as it is in the frontend.

**Proof:** the test finds the key in the public JavaScript and uses it to list all accounts; Gitleaks also flags it in the built bundle (see scanner results).

**Fix:** delete the admin key. Protect `/api/admin/*` with the user's session and a role check read from the database, and render the admin page on the server only for admins. Return an explicit list of fields (`select`) and never `passwordHash`. Rotate the leaked key.

**Status: fixed** in `744ae2e`. The admin key is deleted from the code and `.env.example`, which also retires the leaked value. `/api/admin/users` requires a session whose user is `ADMIN` in the database (401 without a session, 403 for other users) and selects explicit fields without `passwordHash`. `.env*` is excluded from the Docker build context.

### F-04 Any user can read, change and delete any invoice (IDOR) · Critical

**Where:** `src/app/api/invoices/[id]/route.ts:12, 32, 49`. `GET`, `PATCH` and `DELETE` check that someone is logged in, then load the invoice by `id` only. Invoice IDs are sequential numbers (1, 2, 3, ...).

**What an attacker does:** signs up and requests `/api/invoices/1`, `/2`, `/3`, ... to read every customer's invoices, change the client email to their own, or delete them.

**Business impact:** every customer's invoices, clients and amounts are exposed, and can be silently altered (for example, redirecting where an invoice is sent) or wiped.

**Proof:** three tests fail: the attacker reads the victim's invoice (200 instead of 404), changes its client email, and deletes it.

**Fix:** scope every query to the owner: `findFirst({ where: { id, userId: session.userId } })` and `updateMany`/`deleteMany` with the same condition, returning 404 when nothing matches. Add a shared helper so new routes cannot forget it. Consider non-sequential public IDs as defence in depth.

**Status: fixed** in `8965338`. All three handlers filter through `ownInvoice()` (`id` and `userId`), using `findFirst`/`updateMany`/`deleteMany`, and return 404 for other users' invoices and malformed IDs.

### F-05 Users can set fields they should not control (mass assignment) · High

**Where:** `src/app/api/auth/register/route.ts:10, 31`, `src/app/api/invoices/route.ts:41, 45`, `src/app/api/invoices/[id]/route.ts:34`. The request body is spread into the database write.

**What an attacker does:** signs up with `"role": "ADMIN"`; creates invoices with `"status": "PAID"`; updates an invoice with another `userId` or a different `total`.

**Business impact:** anyone can make themselves an administrator; invoice status and totals in the system cannot be trusted; invoices can be moved between accounts.

**Proof:** three tests fail: the new account's role is `ADMIN`, the new invoice is stored as `PAID`, and the update moves the invoice to another user with a total of 1.

**Fix:** validate every request body against an explicit schema (for example Zod) that lists only the fields a user may send, and build the Prisma `data` object from the validated fields. Status changes go through dedicated actions with allowed transitions; `total` is always computed on the server.

**Status: fixed** in `be76340`. Each body is parsed with a zod schema (`src/lib/validation.ts`) that lists the allowed fields; the Prisma `data` is built from those fields only. New invoices start as `DRAFT`, `total` is computed on the server, and the only manual status change is `DRAFT` to `SENT` (409 otherwise).

### F-06 Fake "payment received" messages are accepted · High

**Where:** `src/app/api/webhooks/payflow/route.ts:18-23`. The signature is only checked if the `x-payflow-signature` header is present.

**What an attacker does:** a client who owes money sends `{"type":"payment.succeeded","data":{"invoiceId":123}}` without the header. The invoice is marked as paid.

**Business impact:** customers see invoices as paid that were never paid and may stop chasing the money. Signed events are also not checked against the invoice amount or de-duplicated, so a real payment of $1 could settle a $1,000 invoice.

**Proof:** the unsigned request gets HTTP 200 and the invoice status becomes `PAID`.

**Fix:** always require and verify the signature over the raw body (use the provider's test secret locally, never skip the check). Verify the timestamp to stop replays, store processed event IDs, and compare the paid amount and currency with the invoice before marking it paid.

**Status: fixed** in `f081f7c`. The signature is always required (503 if no secret is configured), the event is validated, its ID is stored in `WebhookEvent` so a replay is not applied twice, and the amount must match the invoice total to the cent (422 otherwise). The simulated PayFlow signs the body only and sends no timestamp, so replays are stopped by the event-ID check rather than a timestamp window.

### F-07 Secrets are stored in the git repository · High

**Where:** `.gitignore:33-34` was changed from `.env*` to `.env*.local`, so `.env` with `NEXT_PUBLIC_ADMIN_API_KEY` and `PAYFLOW_WEBHOOK_SECRET` is committed.

**What an attacker does:** anyone who can read the repository (a contractor, a leaked laptop, or the public if it is ever open-sourced) copies the webhook secret and signs fake payment events that even a correct signature check would accept, and uses the admin key from F-03.

**Business impact:** the protections in F-03 and F-06 are void for anyone with repository access, and secrets stay in git history forever unless rotated.

**Proof:** the test reads the secrets from `git log` and uses them against the running app: a correctly signed fake payment is accepted and the admin key lists all accounts. Gitleaks reports both values.

**Fix:** restore `.env*` in `.gitignore`, commit a `.env.example` with placeholders, pass secrets at runtime (Docker secrets, the hosting provider's secret store), and rotate both secrets. Run Gitleaks in CI and as a pre-commit hook.

**Status: fixed** in `6aa9f15`. `.env*` is ignored again (except `.env.example`), `.env` is removed from the index, and `npm run env:init` writes a local `.env` with fresh random secrets. Both leaked values are rotated: they remain in git history but no longer work (the admin key was later removed entirely, F-03). Gitleaks scans the full history in CI (`f813c44`).

### F-08 Any website can read a logged-in user's data · High

**Where:** `src/proxy.ts:4-11` copies any request `Origin` into `Access-Control-Allow-Origin` with `Access-Control-Allow-Credentials: true`; `src/lib/auth.ts:59-77` sets the session cookie with `SameSite=None`.

**What an attacker does:** gets a logged-in customer to open any web page they control (a link in an email, an ad). Script on that page calls the Invoice Tracker API with the visitor's cookie and reads the answers. The same setup allows the page to create, change or delete data in the victim's name (cross-site request forgery).

**Business impact:** customer data can be stolen without any hacking skills on the victim's side, just by visiting a page.

**Proof:** the header test shows the API allows `https://evil.example` with credentials. The browser test logs a victim into the app in Chromium, opens a page served from a different site, and that page reads the victim's invoices including the client name.

**Fix:** allow only an explicit list of trusted origins (or none: the frontend is on the same origin), and set the cookie to `SameSite=Lax` (or `Strict`). Add CSRF protection for state-changing requests (origin check or token).

**Status: fixed** in `2f64f93`. No CORS headers unless the origin is listed in `CORS_ALLOWED_ORIGINS`; the session cookie is `SameSite=Lax`; `POST`/`PATCH`/`DELETE` requests to `/api` with a foreign `Origin` are rejected with 403 (signed webhooks are exempt).

### F-09 Unlimited password guessing on login · Medium

**Where:** `src/app/api/auth/login/route.ts`. No rate limit, delay or lockout.

**What an attacker does:** tries thousands of passwords per account, or common passwords across many accounts.

**Business impact:** weak passwords (which F-10 allows) are guessed and accounts taken over.

**Proof:** 30 wrong passwords in a row are all answered with 401 and none with 429; the correct password still works immediately afterwards.

**Fix:** rate-limit login per IP and per account (for example 5 failures per 15 minutes per account, with a store that works across instances such as Redis or the database), return 429 with `Retry-After`, and log repeated failures. Add the same to registration.

**Status: fixed** in `ad23afb`. Failed logins are stored in Postgres (`LoginFailure`, so the limit holds across instances and restarts) and counted in a 15-minute window per account and IP (5), per account (20) and per IP (100). Over a limit the API returns 429 with `Retry-After`, even for the correct password; failures and throttling are logged as JSON. The client IP is the right-most `X-Forwarded-For` entry, so production must run behind a proxy that sets it (see `compose.prod.yml`); the per-account limit does not depend on the IP. **Accepted:** registration is not rate-limited in the app, because the test suites create dozens of accounts per run; in production limit sign-ups at the reverse proxy or WAF, or add a CAPTCHA.

### F-10 The server accepts any input the form would reject · Medium

**Where:** all API routes. The checks (`required`, `type="email"`, `min`, `minLength`) exist only in the browser forms in `src/components/AuthForm.tsx` and `src/app/invoices/new/page.tsx`.

**What an attacker does:** calls the API directly with a quantity of -10, an invalid email, a 200 KB client name or a one-character password.

**Business impact:** negative invoices, undeliverable invoices, oversized records that slow the app down, and passwords that are trivial to guess.

**Proof:** four tests fail; each request is accepted with 201.

**Fix:** validate on the server with one schema per endpoint (shared with the form where possible): positive quantities, non-negative prices with two decimals, valid email, length limits, real dates, a minimum password length of 12. Reject with 400 and field-level messages. Limit request body size.

**Status: fixed** in `8bff00b`. The zod schemas enforce valid emails, trimmed non-empty text with length limits, ISO dates, 1 to 100 line items, positive quantities and non-negative prices with at most two decimals, and passwords of 12 to 72 bytes (bcrypt ignores the rest). Errors are 400 with a message per field, shown by the forms. Bodies over 1 MB are refused with 413 while streaming.

### F-11 Error messages reveal internal details · Medium

**Where:** `src/lib/api.ts:13-24` returns `error.message` and `details: error.stack` for every unexpected error.

**What an attacker does:** sends a malformed request and receives the full Prisma query with model and field names, or a stack trace with server file paths.

**Business impact:** gives attackers a map of the database and code, which made F-01 and F-05 much faster to find. It also looks unprofessional to customers who see raw errors.

**Proof:** an invoice without required fields returns 500 with "Invalid `prisma.invoice.create()` invocation" and the query; invalid JSON returns a `SyntaxError` stack trace.

**Fix:** return a generic message and a request ID for unexpected errors (`500 {"error":"Something went wrong","requestId":"..."}`), log the details on the server only, and return 400 for invalid input (F-10).

**Status: fixed** in `cd65d25`. Unexpected errors return `500 {"error":"Something went wrong","requestId":"..."}`; the message and stack go to a structured JSON log line with the same request ID. Invalid JSON is a 400.

### F-12 Money is calculated with rounding errors · Medium

**Where:** `prisma/schema.prisma:40, 55-56` store amounts as `Float`; `src/lib/money.ts:8` adds them without rounding.

**What happens:** an invoice of $10.10 + $20.20 is stored with a total of `30.299999999999997`. The screen hides it by formatting, but exports, reports, payment matching and any comparison see the wrong number.

**Business impact:** totals that do not match to the cent, reconciliation problems with the accountant or payment provider, and payments flagged as short.

**Proof:** the API returns `total: 30.299999999999997` for that invoice.

**Fix:** store money as integer cents or `Decimal(12, 2)`, do the arithmetic in cents (or with a decimal library), and migrate existing rows by rounding to two decimals.

**Status: fixed** in `1343d9d`. `total` and `unitPrice` are `DECIMAL(12,2)`, `quantity` is `DECIMAL(10,2)`; the migration rounds existing rows to the cent. Totals are computed in integer cents (BigInt for quantity times price), totals that do not fit the column are rejected with 400, and the API returns plain JSON numbers (`30.3`).

### F-13 Creating invoices fails after a delete or under load · Medium

**Where:** `src/lib/invoices.ts:8-9` numbers invoices as "count of the user's invoices + 1", while `prisma/schema.prisma:48` requires numbers to be unique per user.

**What happens:** a user with INV-0001 and INV-0002 deletes INV-0001. The next invoice gets number INV-0002 again, the database rejects it, and every further attempt fails with an error until another invoice is deleted. Two invoices created at the same moment get the same number and one fails.

**Business impact:** customers are blocked from invoicing, which is the core of the product, and will see raw error messages (F-11).

**Proof:** after a delete, the next create returns 500; of 5 simultaneous creates, 3 failed with 500 in the recorded run (the exact count varies with timing).

**Fix:** keep a per-user counter that is incremented atomically in the same transaction as the insert (`UPDATE ... SET next_number = next_number + 1 RETURNING`), never reuse numbers (many tax rules require gap-free or at least non-repeating numbering), and use soft delete or "void" for issued invoices.

**Status: fixed** in `bf6445c`. Each user has `lastInvoiceNumber`, incremented with `UPDATE ... RETURNING` in the same transaction as the insert, so concurrent creates are serialised on the user's row and numbers are never reused. The migration starts each counter at the user's highest existing number. **Not changed:** issued invoices can still be deleted; where tax rules require it, replace delete with a "void" status for `SENT`/`PAID` invoices.

## Automated scanner results

Scanners were run against a clean checkout of tag `before` (Gitleaks: the git history up to `before`). The results after the fixes are in [After the fixes](#after-the-fixes).

| Tool | Version | Command | Result |
|------|---------|---------|--------|
| npm audit | npm 10.9.8 | `npm audit --json` | 3 high, all one advisory: `effect` <= 3.22.0 ReDoS ([GHSA-7589-6fvf-x4pw](https://github.com/advisories/GHSA-7589-6fvf-x4pw)) via `prisma@7.10.1` → `@prisma/config@7.10.1` → `effect@3.20.0` (exact pin) |
| Semgrep | 1.187.0 (`semgrep/semgrep:1.187.0`) | `semgrep scan --metrics=off --config p/default --config p/typescript --config p/javascript --config p/nextjs --config p/react --config p/owasp-top-ten --config p/security-audit --config p/secrets` | 264 rules, 2 findings: `dockerfile.security.missing-user` (container runs as root), `npm-missing-minimum-release-age` (`.npmrc`) |
| Gitleaks | v8.30.1 (`ghcr.io/gitleaks/gitleaks:v8.30.1`) | `gitleaks git <repo> --log-opts=before --redact` | 2 leaks (`generic-api-key`): `.env:4` admin key, `.env:7` webhook secret |
| Gitleaks | v8.30.1 | `gitleaks dir .next/static --redact` (bundle copied from the running container) | 1 leak: the admin key inside the public chunk `static/chunks/1e_dpc3u3k11j.js` |

Raw reports: `docs/scans/`.

**What the scanners did and did not catch.** Gitleaks confirmed F-07 and, when pointed at the built JavaScript, F-03. Semgrep found none of the 13 findings in the application logic: the SQL injection goes through `prisma.$queryRawUnsafe`, and access control, mass assignment, webhook and CORS mistakes are logic errors that generic rules cannot see. Gitleaks did not flag the default JWT secret (F-02) because it is a low-entropy string. Scanners are a useful baseline, not an audit.

**Assessment of the scanner-only items** (not counted as findings, no exploit test):

| Item | Assessment | Recommendation |
|------|------------|----------------|
| `effect` ReDoS advisory | Low. `effect` is only used by the Prisma CLI to read `prisma.config.ts`, which is written by the developers; the generated Prisma client used at runtime does not load it. | Override `effect` to `3.22.6` (latest 3.x) via `overrides` in `package.json` and re-run the tests, or upgrade Prisma when a patched release is out. Move `prisma` (CLI) to `devDependencies` and run migrations in a separate step. |
| Container runs as root | Low on its own, but raises the impact of any code execution bug. | Multi-stage build with `output: "standalone"`, run as the `node` user. |
| No minimum release age in `.npmrc` | Supply-chain hygiene: a freshly published malicious version could be installed when dependencies are updated. | Add the minimum release age setting Semgrep suggests (`min-release-age = 7`) if the team's npm version supports it, install with `npm ci` from the lockfile, and let Dependabot or Renovate propose updates with a cooldown. |

### After the fixes

Same tools, versions and rule sets, run against a clean clone of `main` at `f813c44` (the only later code change, `8dd085f`, touches the health route). Raw reports: `docs/scans/after/`.

| Tool | Before (`before`) | After (`main`) |
|------|-------------------|----------------|
| npm audit | 3 high (`effect` ReDoS) | 0 vulnerabilities |
| Semgrep (265 rules; one more than before because the repo now has workflow files) | 2: `missing-user`, `npm-missing-minimum-release-age` | 1: `npm-missing-minimum-release-age` (accepted, see below) |
| Gitleaks, git history | 2 leaks in `.env` (history up to `before`) | Full history up to `main`: the same 2 values in the `before` commit, plus the old admin key quoted in `docs/evidence/exploits-before.txt`. All 3 are rotated or deleted and proven useless by the F-07 tests; they are listed in `.gitleaksignore`, so CI fails on any new leak and reports 0 today. |
| Gitleaks, public JS bundle | 1 leak (admin key) | 0 |

Status of the scanner-only items:

| Item | Status |
|------|--------|
| `effect` ReDoS advisory | Fixed in `2eaeed7`: `overrides` pins `effect` to 3.22.6, and the Prisma CLI moved to `devDependencies`. Migrations run in a separate one-shot container (`15f6dfd`). |
| Container runs as root | Fixed in `15f6dfd`: multi-stage build, the runtime image holds only the standalone server and runs as `node`. |
| No minimum release age in `.npmrc` | **Accepted.** npm 10.9 (bundled with Node 22) has no minimum release age setting, so adding the line would only print warnings and protect nothing. Mitigation: `npm ci` installs exactly the reviewed lockfile, and Dependabot proposes updates only after a 7-day cooldown (`.github/dependabot.yml`). Revisit when the project moves to an npm version that supports it. |

## Other observations (not scored)

| Observation | Status |
|-------------|--------|
| Migrations and the demo seed run on every container start; seeded demo accounts with published passwords exist in every environment. | Fixed in `15f6dfd`: migrations run in a one-shot `migrate` container before the app; the seed runs only in the demo stack (`docker-compose.yml`), never in `compose.prod.yml`. |
| No security headers (Content-Security-Policy, HSTS, `X-Frame-Options`/`frame-ancestors`, `Referrer-Policy`). | Fixed in `d57a048`: `frame-ancestors 'none'`, `X-Frame-Options`, `nosniff`, `Referrer-Policy`, `Permissions-Policy`, HSTS, no `X-Powered-By`. **Accepted:** no `script-src` CSP yet; it needs per-request nonces in Next.js and is the next hardening step. |
| Sessions last 7 days and cannot be revoked; logout only deletes the cookie in the browser. | **Accepted, not changed.** Rotating `JWT_SECRET` logs everyone out. Per-session revocation needs a session table or a token version per user; recommended before handling high-value accounts. |
| The health check does not distinguish a starting app from a broken one; there is no structured logging or error tracking. | Fixed in `cd65d25`, `d57a048` and `8dd085f`: JSON log lines with request IDs for errors, failed logins and webhook problems; `/api/health` is a request-time readiness check (200 only with a database connection) used by the image `HEALTHCHECK`. Error tracking (Sentry or similar) is left to the hosting setup. |

## Production setup

| Piece | Where |
|-------|-------|
| Runtime image | `Dockerfile` stage `runner`: Next.js standalone server, user `node`, `HEALTHCHECK` on `/api/health` |
| Migrations | `Dockerfile` stage `migrate`, run once by the `migrate` service before the app starts |
| Production compose | `compose.prod.yml`: secrets required from the environment, no seed, app bound to `127.0.0.1` behind a TLS proxy, read-only filesystem, all capabilities dropped, `no-new-privileges` |
| CI | `.github/workflows/ci.yml`: lint, typecheck, unit tests, `npm audit`, actionlint, Gitleaks over the full history, Docker Compose stack with the end-to-end tests and the exploit suite. Actions pinned by commit SHA. |

## Reproducing the results

The exploit suite was added after the `before` tag; at the time of the audit the application code it attacks was unchanged since the tag. Fix commits are listed in the Status column above.

```bash
npm ci && npx playwright install chromium
npm run env:init                     # local .env with fresh secrets (not committed)
npm test                             # normal tests: all pass
npm run test:exploits                # exploit suite: every test fails on `before`, passes once fixed
```

Both commands start the app with `docker compose up -d --build --wait` (app on <http://localhost:3410>). To attack a build made from the tag itself, start it from a checkout of `before` and run the suite from this branch with `SKIP_COMPOSE=1 npm run test:exploits`.

The exploit suite asserts the safe behaviour, so each test fails while its finding is open and passes once it is fixed. The tests create their own accounts and do not touch the demo data. Output of the run on `before`: `docs/evidence/exploits-before.txt` (25 failed); on `main`: `docs/evidence/exploits-after.txt` (25 passed).

Production configuration check:

```bash
docker compose -f compose.prod.yml --env-file /path/to/prod.env up -d --build --wait
curl -i http://127.0.0.1:3420/api/health   # 200 {"status":"ok"}
```
