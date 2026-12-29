# Revolution Macro Recruitment

The public recruitment page, BSS help tickets, and the staff area (which holds the rank structure: chart, roles, departments), with applicant accounts and a recruitment administration area.

Next.js (App Router), TypeScript, Tailwind CSS, PostgreSQL, Zod, React Hook Form. Accessible native elements (`dialog`, `details`, tables) are used in place of a component library.

## Run locally

Node 22 or newer.

```powershell
npm install
npm run admin:create -- you@example.com "Your Name"
npm run dev
```

`admin:create` prints a temporary password once. Sign in at `/sign-in`, then turn on multifactor authentication under **Account → Security**. The admin area at `/admin/careers` stays closed until you do.

With no `DATABASE_URL`, an embedded PostgreSQL (PGlite) is created in `.data/` and seeded on first use. Only one process can open it, so **stop the dev server before running `admin:create`, `db:migrate` or `retention`**. Verification and reset emails are printed to the server console.

If this folder is inside OneDrive or another synced folder, set `PGLITE_DIR` to a path outside it.

## Configuration

Copy `.env.example` to `.env`.

| Variable | Needed in production | Purpose |
|---|---|---|
| `DATABASE_URL` | Yes | PostgreSQL connection string. Supabase works (direct or session pooler). |
| `AUTH_SECRET` | Yes | 32+ random characters. Encrypts MFA secrets. Changing it breaks enrolled authenticators. |
| `SITE_URL` | Yes | Public URL for metadata, sitemap and email links. |
| `RESEND_API_KEY`, `EMAIL_FROM` | Yes | Email verification, password reset, applicant notifications. |
| `TRUST_PROXY` | If behind a proxy | `1` only when the proxy overwrites `X-Forwarded-For`. |
| `REQUIRE_ADMIN_MFA` | No | Defaults to on. |
| `RETENTION_DAYS` | No | Default 365. Set it to match your privacy notice. |
| `SUPPORT_RETENTION_DAYS` | No | Default 30. Days after a ticket is solved before its messages, logs and pictures are erased. |
| `SUPPORT_WEBHOOK_URL`, `BUGS_WEBHOOK_URL` | No | Discord webhooks for new tickets and bugs. They post a ticket number and link only. |
| `DISCORD_CLIENT_ID`, `DISCORD_CLIENT_SECRET`, `DISCORD_GUILD_ID`, `DISCORD_ROLES` | For staff sign-in | See [DEPLOY.md](DEPLOY.md). Without them staff use email. |
| `PGLITE_DIR`, `DATABASE_SSL_NO_VERIFY` | No | Local database location; TLS override (avoid). |

## Deploy

For Cloudflare, follow [DEPLOY.md](DEPLOY.md). For any other Node host:

1. Create a PostgreSQL database. The connecting user must be able to create a role (`app_rt`); migrations do this once.
2. Set the variables above in your host.
3. `npm ci && npm run build`, then `npm run db:migrate` and `npm start`. Migrations no longer run on their own against a real database. Run it from this folder: migrations are read from `db/migrations` at runtime. On serverless hosts, make sure that folder is included in the deployment (`outputFileTracingIncludes`).
4. `npm run admin:create -- leader@domain "Name"` against the production database.
5. Serve over HTTPS only. Session cookies are `Secure` in production.
6. Schedule `npm run retention` daily, and configure database backups.

### Before going live

- [ ] Email provider configured. Without it, nobody who signs up can confirm their address or apply.
- [ ] Privacy, Terms, Applicant Privacy and Accessibility pages written, legally reviewed and marked approved (they ship as labelled drafts).
- [ ] Organization structure reviewed, then switched from "Proposed" to "Approved" (Admin → Content).
- [ ] Liam, Yukon and Quassit are happy to be named. Their names are shown on the chart, departments, roles and `/team`. Change that under Admin → Content → Public profiles.
- [ ] Planned/active status of each role confirmed.
- [ ] Contact inbox assigned to someone.
- [ ] Legal review before any unpaid or community-contribution activity is published.

## Support and staff

- **People needing help** go to `/help` (short link for Discord). No account. They get a private ticket page to reply on.
- **Support staff** work in `/staff/tickets`: reply, ask for logs, leave private notes, send a bug to the developer, mark as solved.
- **The developer** sees only tickets sent to them, in `/staff/bugs`. Their answer goes back to support as a private note.
- **Managers** use `/staff/team`: add someone, upload their contract, approve the signed copy, finish onboarding. Finishing is what lets that person open tickets.

"People helped" counts each Discord username once per staff member, from solved tickets.

Staff sign in with Discord, and their server role decides what they get:

| Staff role | Opens |
|---|---|
| Owner | Tickets, bugs, team |
| Lead Developer | Bugs sent by support |
| Head of Operations, Head of Staff | Tickets, team and contracts |
| Support Staff, BSS Helpers | Tickets, once onboarding is finished |
| SrSupport Staff, Head Support Staff, Head BSS Helper | Also supervise: assign tickets and see the support team's numbers, never contracts or emails |
| Any other mapped role | The staff area and their own page |

Roles are checked each time someone signs in, and sessions last 12 hours, so losing a Discord role can take up to 12 hours to count. To cut someone off at once, use **Staff → Team → Remove from team**. Anyone who can hand out these roles in Discord can give access to tickets and contracts. No Discord token is stored. Careers admin access is still given by hand under **Admin → Permissions**.

## How it is organized

| Path | Contents |
|---|---|
| `db/migrations/` | Schema, constraints, triggers, row-level security |
| `src/lib/seed-data.ts` | Initial departments, roles, FAQs, draft pages. Inserted once into an empty database. |
| `src/lib/services/` | All writes and private reads |
| `src/app/` | Pages, server actions, `/api/search`, admin |
| `src/components/` | Shared UI, organization chart, forms |
| `src/proxy.ts` | Security headers and per-request CSP nonce |
| `tests/` | Permission, data-isolation, account and search tests |

After the first run, edit content in the admin area. Changes to `seed-data.ts` do not affect an existing database. Career pathways (`src/lib/pathways.ts`) and recruitment stages are edited in code.

## Permissions

Website permissions are unrelated to Discord roles. Each grant is one permission, organization-wide or for one department. Presets (Founder, Head of Operations, Head of Staff, Department head, Recruiter) are starting points under Admin → Permissions. Head of Staff is granted per staff department.

An assigned reviewer can read and annotate that application even outside their departments. Nobody can review their own application.

## Security

- Row-level security: request queries run as `app_rt` with the signed-in user's id. Account, session, rate-limit and permission writes use the owner connection inside the service layer.
- Passwords: scrypt. Sessions: random tokens stored hashed, `HttpOnly`, `SameSite=Lax`, 12 hours. TOTP with replay protection.
- CSRF: state changes are server actions, which Next.js restricts to same-origin POSTs.
- Nonce-based CSP, HSTS, frame denial, `noindex` and `no-store` on private pages.
- Input validated with Zod on the server; React escapes output; CSV export neutralizes spreadsheet formulas.
- Audit log is append-only for the application role and records no note text, messages or answers.
- Uploads: tickets take pictures and text logs, onboarding takes PDFs and pictures. Types are checked from the file's contents, logs are masked before saving, and files are served sandboxed. They are stored in the database.
- A ticket is opened with a secret link, stored hashed. Anyone holding the link can read that ticket.
- Contracts can be opened by their owner and people with `staff.manage`. Each time someone else opens one, it is logged.
- Applicants can withdraw and delete their account; `npm run retention` removes old finished applications.

Known limits:

- Without `TRUST_PROXY`, per-client rate limits become one shared bucket.
- Sign-in attempts are limited per email, so someone can temporarily lock a known address out.
- There are no MFA recovery codes. An operator resets a lost authenticator with `admin:create`, which also grants full access, so for a non-admin remove the extra grants afterwards.
- The database owner can bypass row-level security and edit the audit log. Protect that credential.
- Editing an open listing changes it for existing applicants; previous versions are not kept.
- No CAPTCHA. Honeypot fields and rate limits only.

## Accessibility

Semantic headings and landmarks, skip link, visible focus, reduced-motion support, labelled inputs with linked errors in the application form, status shown as text as well as colour. The chart is an ARIA tree (arrow keys, Home/End, Enter) with a table view. On small screens it is a collapsible list.

The theme (navy background, blue accent, Fredoka type, wordmark) follows revolutionmacro.com. Colours are set once in `src/app/globals.css`. The header wordmark is loaded from revolutionmacro.com.

Not done: an audit with screen readers or automated tools such as axe. Do that before claiming conformance.

## Testing

```powershell
npm test
```

```powershell
npm run typecheck
```

Automated tests run against an in-memory PostgreSQL and cover public visibility, applicant isolation, department-scoped review, private notes, self-review, status tampering, export scope, admin write refusal, audit immutability, reporting cycles, unpaid-work approval, sign-in with MFA and search synonyms.

Manual checks before each release:

1. Publish a test listing, apply from a second account, review it, then close it.
2. Sign in as a department head and confirm other departments' applications are not visible.
3. Check the chart with keyboard only and at a 375px width.
4. Run Lighthouse on `/`, `/support` and `/faq`.
5. Run the permission tests against your real PostgreSQL provider on a scratch database. The automated tests use PGlite only.
