# Injected flaws (answer key)

This is the list of mistakes deliberately built into the `before` version of the app. Each one is a pattern that AI app builders (Lovable, Bolt, v0, Cursor, Copilot) commonly produce: the code looks tidy, type-checks, passes the normal tests and works in a demo.

The audit in `docs/AUDIT.md` is written as an independent review of the app. This file is the ground truth to check it against. Anything the audit finds that is not listed here was not planted on purpose.

| # | Flaw | Category | Where |
|---|------|----------|-------|
| 1 | Invoice API has no ownership check (IDOR) on sequential IDs | Access control | `src/app/api/invoices/[id]/route.ts` |
| 2 | Request bodies are passed straight to Prisma (mass assignment) | Access control | `src/app/api/auth/register/route.ts`, `src/app/api/invoices/route.ts`, `src/app/api/invoices/[id]/route.ts` |
| 3 | SQL injection in invoice search | Injection | `src/app/api/invoices/route.ts` |
| 4 | Admin API key shipped to the browser via `NEXT_PUBLIC_` | Secrets | `.env`, `src/app/admin/page.tsx`, `src/app/api/admin/users/route.ts` |
| 5 | `.env` with secrets committed to git | Secrets | `.gitignore`, `.env` |
| 6 | Payment webhook skips signature check when the header is missing | Integrity | `src/app/api/webhooks/payflow/route.ts` |
| 7 | Hard-coded fallback JWT secret that is used in practice | Authentication | `src/lib/auth.ts`, `.env`, `docker-compose.yml` |
| 8 | Input validated only in the browser | Validation | `src/app/invoices/new/page.tsx` vs. API routes |
| 9 | Errors return internal messages and stack traces | Information leak | `src/lib/api.ts` |
| 10 | No rate limit or lockout on login | Authentication | `src/app/api/auth/login/route.ts` |
| 11 | CORS reflects any origin with credentials, cookie is `SameSite=None` | Browser security | `src/proxy.ts`, `src/lib/auth.ts` |
| 12 | Money stored and summed as floating point | Reliability | `prisma/schema.prisma`, `src/lib/money.ts` |
| 13 | Invoice numbers from `count() + 1` | Reliability | `src/lib/invoices.ts` |

## Details

### 1. IDOR on `/api/invoices/[id]`
`GET`, `PATCH` and `DELETE` check that *someone* is logged in, then load the invoice by `id` only. The list endpoint filters by `userId`, which makes the detail endpoints look equally safe at a glance. IDs are `autoincrement` integers, so any user can read, edit or delete every invoice by counting from 1.
*Why AI does this:* the model generates the list route with a `where: { userId }` and the detail route from the `findUnique({ where: { id } })` template.

### 2. Mass assignment
- Register: `const { password, ...profile } = body` then `prisma.user.create({ data: { ...profile, passwordHash } })`. Sending `"role": "ADMIN"` creates an admin.
- Create invoice: `...invoice` is spread into `data`, so `status: "PAID"` and `paidAt` are accepted from the client.
- Update invoice: `data: await req.json()`. Combined with #1, a user can change `userId` (move an invoice to another account), `total` or `status`.
*Why:* spreading the body is the shortest code that "works" and TypeScript does not object because `req.json()` is `any`.

### 3. SQL injection in search
`GET /api/invoices?q=` builds SQL with a template string and runs it with `prisma.$queryRawUnsafe`. `q=') UNION SELECT id, email, name, "passwordHash", NULL, 0, now(), now() FROM "User" --` returns every user's email and bcrypt hash. The `userId` is interpolated too, but it comes from the token, so `q` is the entry point.
*Why:* models switch to raw SQL for "search two columns case-insensitively" and pick `$queryRawUnsafe` because the tagged-template `$queryRaw` does not accept the string they built.

### 4. Admin key in the client bundle
The admin page is a client component that calls `/api/admin/users` with `process.env.NEXT_PUBLIC_ADMIN_API_KEY`. Next.js inlines `NEXT_PUBLIC_` values into the JavaScript at build time, so the key is in a public chunk that anyone can download without logging in. The admin API trusts the key alone and returns full user rows, including `passwordHash`. The admin page itself is only guarded client-side.
*Why:* "process.env is undefined in the browser" is fixed by the model by adding the `NEXT_PUBLIC_` prefix.

### 5. Committed `.env`
`create-next-app` ignores `.env*`. The line was changed to `.env*.local` (with a comment that Docker needs `.env` for `NEXT_PUBLIC_` variables), so `.env` with the admin key and the PayFlow webhook secret is in git history.
*Why:* a Docker build failed on a missing variable and the quickest fix was to stop ignoring the file.

### 6. Unsigned webhooks accepted
`POST /api/webhooks/payflow` verifies the HMAC signature only `if (signature && ...)`, with a comment that sandbox events are unsigned. Omitting the `x-payflow-signature` header marks any invoice as `PAID`. Even signed events are not checked against the invoice amount and are not de-duplicated by event ID.
*Why:* signature checks break local testing, so the model makes them optional instead of using test secrets.

### 7. Fallback JWT secret
`process.env.JWT_SECRET || "dev-secret-change-me"`. `JWT_SECRET` is not set in `.env` or `docker-compose.yml`, so the running app signs sessions with the public default. Anyone who knows it (it is in the source, and it is a common default) can mint a session for any user ID and role.
*Why:* the fallback keeps the app booting when the variable is missing, so nobody notices.

### 8. Validation only in the browser
The forms use `required`, `type="email"`, `min` and `minLength`. The API checks nothing beyond "email and password present" on register. Negative quantities and prices, invalid emails, one-character passwords, megabyte-long strings and arbitrary dates are stored as sent.

### 9. Leaking errors
`handleApiError` returns `error.message` and `details: error.stack` for every unexpected error. Prisma messages include the full query arguments and model names; stack traces include server file paths. A malformed request is enough to trigger it.

### 10. No login throttling
`POST /api/auth/login` can be called without limit from one IP or for one account. Combined with no password policy on the server (#8), passwords can be guessed online.

### 11. Credentialed CORS for every origin
`src/proxy.ts` copies the request `Origin` into `Access-Control-Allow-Origin` and sets `Access-Control-Allow-Credentials: true` for all `/api/*` routes, including preflight. The session cookie is `SameSite=None` ("so it works in the editor preview iframe"). A page on any website can make a logged-in visitor's browser call the API and read the answers, and there is no CSRF protection.

### 12. Floating-point money
`total`, `quantity` and `unitPrice` are `Float` (`double precision`) and `calculateTotal` adds them without rounding. Items of `0.1` and `0.2` give a stored total of `0.30000000000000004`; the UI hides it with `Intl.NumberFormat`, but exports, sums and comparisons see the wrong value.

### 13. `count() + 1` invoice numbers
`nextInvoiceNumber` counts the user's invoices and adds one, with a unique index on `(userId, number)`. After a user deletes an invoice, the next number collides with an existing one and every create fails with a 500 until another row is deleted. Two creates at the same moment get the same number and one fails.

## Weaknesses present but not counted
These are real but were not planted as primary findings; they belong to production hardening:
- Docker image is single-stage, includes dev dependencies, runs as root and runs migrations and the seed on every start.
- No security headers (CSP, HSTS, `X-Frame-Options`).
- Sessions last 7 days and cannot be revoked; logout only clears the cookie.
- Demo accounts with published passwords are created by the seed.
- Dependency advisories reported by `npm audit` come from the current upstream releases, not from a deliberate choice.
