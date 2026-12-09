# Revelation Electricals

Electrical services booking platform and appliance shop for a Ghanaian electrical business.
Customers book electricians, order appliances, pay with Mobile Money or card through Paystack,
message the business and follow their bookings and orders. One administrator runs the business
from `/admin`.

Built with Next.js 15 (App Router, server actions), TypeScript, Tailwind CSS v4 and SQLite through
Node's built-in `node:sqlite`. No native addons, no external database service.

## Requirements

- Node.js 22.5 or newer (Node 24 recommended; `node:sqlite` is built in)
- npm or bun
- A Paystack account with Ghanaian Mobile Money and card channels enabled (for payments)

## Install

```bash
npm install
cp .env.example .env.local     # then edit the values
npm run build
npm start                      # http://127.0.0.1:3000
```

For development: `npm run dev`.

## Create the administrator

There is no public administrator registration. Choose one of these:

1. Open `/admin-setup` in the browser while no administrator exists and create the account.
   The page stops working after the first administrator is created.
2. Or set `ADMIN_EMAIL` and `ADMIN_PASSWORD` in `.env.local` before the first start. The account
   is created automatically when no administrator exists.
3. Or run `node scripts/create-admin.mjs <email> <password> [name]` while the server is stopped
   or running. The script creates the account, or gives an existing account the administrator role.

Use a long, unique password. Nobody can reset the administrator password except through the
forgot-password flow, which needs email delivery configured.

## Environment variables

| Variable | Required | Purpose |
| --- | --- | --- |
| `NEXT_PUBLIC_SITE_URL` | Yes | Public URL, no trailing slash. Used for payment callbacks. |
| `PAYSTACK_SECRET_KEY` | For payments | Server-only Paystack secret key. |
| `NEXT_PUBLIC_PAYSTACK_PUBLIC_KEY` | Optional | Public key, only needed if you add inline checkout later. |
| `ADMIN_EMAIL`, `ADMIN_PASSWORD` | Optional | Creates the first administrator on startup. |
| `NEXT_PUBLIC_VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`, `VAPID_SUBJECT` | For push | Browser push notifications. Generate with `npx web-push generate-vapid-keys`. |
| `RESEND_API_KEY`, `EMAIL_FROM` | Optional | Email notifications and password reset links. |
| `DATABASE_PATH` | Optional | SQLite file. Default `./data/app.db`. |
| `UPLOAD_DIR` | Optional | Private booking photos. Default `./data/uploads`. |

Never put the Paystack secret key in a `NEXT_PUBLIC_` variable.

## Paystack setup

1. Add `PAYSTACK_SECRET_KEY` and `NEXT_PUBLIC_SITE_URL`.
2. In the Paystack dashboard, set the webhook URL to `https://your-domain/api/paystack/webhook`.
3. Test with test keys and Paystack test cards and Mobile Money numbers.
4. Payments are marked paid only after the server verifies the transaction with Paystack, from
   both the browser return (`/payment/callback`) and the webhook (`/api/paystack/webhook`).
   Webhook deliveries are signed with HMAC SHA512 and stored once (duplicates are ignored).

## Business configuration

Contact details, hero text, about text, FAQs, delivery areas, collection points, appointment
hours, announcements and payment options are edited in **Admin → Site content**. They start empty
on purpose: the site does not invent a phone number or address. Add them before going live.

Starter content (12 services, 6 products, categories) is seeded so the catalogue is usable, and
can be edited or removed in the admin area.

## PWA

- `public/manifest.webmanifest` and `public/sw.js` are registered automatically.
- Install from the browser menu, or `/install` for per-device instructions.
- Static assets and the offline page are cached. Account, checkout, payment, message and
  administrator pages are never cached, and payment always needs a connection.
- Push needs VAPID keys and user permission. iOS requires iOS 16.4+ and the installed app;
  in-app notifications always work.

## Data and backups

SQLite keeps everything in `data/app.db` (plus `-wal` and `-shm` files) and uploads in
`data/uploads`. Back up both. The app expects a single Node instance with a persistent disk:
it is not suited to serverless hosting and cannot share SQLite across several servers.

## Scripts

| Command | Purpose |
| --- | --- |
| `npm run dev` | Development server |
| `npm run build` | Production build (also type-checks) |
| `npm start` | Production server |
| `npm run typecheck` | TypeScript check |
| `node scripts/smoke.mjs` | HTTP smoke test against a running server (creates and removes test rows) |
| `node scripts/make-icons.mjs` | Regenerate PNG app icons from the brand mark |

## Security notes

- Sessions are random tokens stored hashed in SQLite, sent as `httpOnly`, `SameSite=Lax` cookies
  (`Secure` in production).
- Passwords use scrypt with a per-user salt.
- Every administrator page and action calls a server-side `requireAdmin()` gate.
- Every customer query is scoped to the signed-in user.
- Prices, totals, stock and payment status are always recalculated or verified on the server.
- Uploads are private, size-limited, type-checked and served only to the booking owner or an admin.
- Rate limits protect login, registration, booking, contact and messaging.

See `docs/IMPLEMENTATION_REPORT.md` for the full build and test report.
