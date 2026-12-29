# Putting the site online (Cloudflare)

This runs on Cloudflare Workers, next to your other sites, for example at `recruitment.revolutionmacro.com`. It takes about 20 minutes.

## What you need

- Your Cloudflare account and access to this GitHub repository.
- **Workers Paid** ($5 a month). Password hashing needs more CPU time than the free plan allows.
- A PostgreSQL database. A free [Neon](https://neon.com) project is the easiest; copy its connection string and keep the `sslmode=require` on the end, so the connection is encrypted.
- A [Resend](https://resend.com) API key and a verified sender address. Without them, nobody can confirm an account or apply.

## 1. Connect the repository

Cloudflare dashboard → **Workers & Pages → Create → Import a repository**, pick this repository, then set:

| Setting | Value |
|---|---|
| Project name | `revolution-careers` |
| Root directory | `website` |
| Build command | `npm run cf:build` |
| Deploy command | `npm run cf:deploy` |

## 2. Add the settings

Make a random secret. Run this anywhere with Node and keep the result somewhere safe:

```
node -e "console.log(require('crypto').randomBytes(32).toString('base64url'))"
```

Under **Settings → Build → Variables and secrets** add `DATABASE_URL`. This lets each deploy set up and update the database tables.

Under **Settings → Variables and Secrets** add:

| Name | Value |
|---|---|
| `DATABASE_URL` | the same connection string (as a secret) |
| `AUTH_SECRET` | the random secret (as a secret) |
| `SITE_URL` | `https://recruitment.revolutionmacro.com` |
| `RESEND_API_KEY` | your Resend key (as a secret) |
| `EMAIL_FROM` | for example `Revolution Macro <recruitment@revolutionmacro.com>` |

Optional, for a Discord ping when something comes in: `SUPPORT_WEBHOOK_URL` for new tickets and `BUGS_WEBHOOK_URL` for bugs, both as secrets. In Discord: **Channel settings → Integrations → Webhooks**. Only the ticket number and a link are posted.

Then **Deployments → Retry deployment**.

## 3. Add the address

**Settings → Domains & Routes → Add → Custom domain**, and enter `recruitment.revolutionmacro.com`.

## 4. Make your admin account

On your own computer, with [Node 22](https://nodejs.org) or newer:

```
git clone <this repository>
cd <the folder>/website
npm install
```

Create a file named `.env` containing `DATABASE_URL=` followed by your connection string, then run:

```
npm run admin:create -- you@example.com "Your Name"
```

Sign in on the site with the password it prints, turn on two-step sign-in under **Account → Security**, then open `/admin/careers`. Delete `.env` when you are done.

## 5. Discord sign-in for staff

1. Open the [Discord developer portal](https://discord.com/developers/applications) and press **New Application**. No bot is needed.
2. Under **OAuth2**, add the redirect `https://recruitment.revolutionmacro.com/auth/discord/callback`. Copy the client ID and client secret.
3. In Discord, turn on **User settings → Advanced → Developer Mode**. Then right-click the server to copy its ID, and each staff role under **Server settings → Roles** to copy theirs.
4. In Cloudflare add:

| Name | Value |
|---|---|
| `DISCORD_CLIENT_ID` | the client ID |
| `DISCORD_CLIENT_SECRET` | the client secret (as a secret) |
| `DISCORD_GUILD_ID` | the server ID |
| `DISCORD_ROLES` | role ID = staff role, highest first, separated by commas |

For example: `111111111111111111=founder-ceo, 222222222222222222=head-of-staff, 333333333333333333=support-staff`

Staff roles you can use: `founder-ceo` (Owner), `lead-developer`, `head-of-operations`, `head-of-staff`, `admin`, `head-moderator`, `sr-moderator`, `moderator`, `trial-mod`, `head-support-staff`, `sr-support-staff`, `support-staff`, `head-bss-helper`, `bss-helper`, `community-manager`, `junior-developer`.

5. Sign in with the admin account from step 4, open **Account → Security** and press **Continue with Discord** to connect it.

Staff need two-factor authentication on in Discord to open tickets. Send them to `https://recruitment.revolutionmacro.com/staff`, and share `https://recruitment.revolutionmacro.com/help` with everyone else.

## Updating

Push to the branch Cloudflare is watching. It builds and deploys by itself.

## Before telling people about it

See the checklist in [README.md](README.md). The legal pages are still drafts.
