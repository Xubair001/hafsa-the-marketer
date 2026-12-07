# Security and backups

What protects the shop today, what to do before launch, and how to back up and restore.

## What is in place

| Area | Protection |
|---|---|
| Passwords | Hashed by Django (PBKDF2), strength rules on sign-up, never returned by the API. |
| Guessing passwords | 5 wrong tries for one email locks it for 15 minutes (even for the right password). Sign-in and sign-up are also rate-limited per address (20/min). |
| Bots | Hidden "trap" field on sign-up and the contact form; rate limits on contact (5/min), order lookups (10/min), suggestions (90/min), checkout (30/min). |
| Sessions and CSRF | Cookie sessions, CSRF token on every change, `Secure` cookies in production, the API only trusts the shop's own address. |
| Admin area | Staff only, with three roles. Staff can handle orders and stock; managers change the catalogue, prices, coupons and pages; only owners manage the team and read the activity record. Every change made in the admin area is recorded (who, what, when). |
| Reviews | Only customers whose order containing the piece was delivered can review it (one review each), shown by first name and last initial only. Hidden trap field, rate limit (10/min), and staff can hide any review. |
| Uploads | Photos are decoded and re-encoded (never trusted by name), metadata stripped, size and format limited. Banner links cannot be scripts. |
| Data | Money in whole minor units, stock changed inside database transactions, soft deletion so past orders keep their details. Order confirmation pages need the unguessable order id and never show contact details to strangers. |
| Browser headers | Content-Security-Policy (only the shop's own scripts, styles and photos load; analytics hosts are allowed only when their ids are set), `nosniff`, no framing, strict referrer policy, camera/microphone/location off, HSTS in production. |
| Staff screens | People with the staff role see catalogue, price, coupon, delivery and page screens as view-only (fields and buttons off). The server enforces it either way. |
| Production settings | `manage.py check --deploy` reports no issues with `config.settings.prod`. |
| Dependencies | `pip-audit` and `pnpm audit --prod` report no known vulnerabilities (last run 2026-12-04). Re-run before launch and monthly. |

## Before launch (needs you or the hosting)

1. **Block the Django admin site** (`/admin/` on the API host) at the proxy or firewall. The shop's own admin area replaces it.
2. **Use HTTPS everywhere** and set `DJANGO_ALLOWED_HOSTS`, `CORS_ALLOWED_ORIGINS`, `CSRF_TRUSTED_ORIGINS` to the real addresses.
3. **Set real secrets**: `DJANGO_SECRET_KEY`, `REVALIDATE_SECRET`, database and Redis passwords. Never reuse the development ones.
4. **Extend the Content-Security-Policy** (`frontend/next.config.ts`) when the payment gateway is chosen: add its script, frame and connection hosts, or its checkout will be blocked. Scripts still allow inline code because Next writes small inline scripts into every page; a per-request nonce would make every page dynamic and slow.
5. **Put a CDN or firewall in front** (Cloudflare) for DDoS protection and a stronger bot challenge on sign-up and checkout.
6. **Cookie consent**: if you enable Google Analytics or the Meta pixel, add a consent notice if your lawyers require one.
7. **Run the backup job and a restore drill** (below) before the first real order.

## Backups

Two scripts in `tools/`:

```bash
# Nightly, from cron (02:00). Saves the database and the uploaded photos, keeps 14 days.
DATABASE_URL=postgres://user:pass@host:5432/hafsa MEDIA_DIR=/srv/hafsa/media \
BACKUP_DIR=/var/backups/hafsa KEEP_DAYS=14 ./tools/backup.sh

# Restore into an empty scratch database to check the backup works.
TARGET_DATABASE_URL=postgres://user:pass@host:5432/scratch ./tools/restore.sh /var/backups/hafsa/db-YYYYMMDD-HHMMSS.dump
```

- Copy `BACKUP_DIR` to a second place (another machine or a cloud bucket). A backup on the same machine does not survive losing the machine.
- Use a `pg_dump` / `pg_restore` of the same major version as the database. A newer client against an older server restores correctly but prints a harmless `transaction_timeout` warning.
- Backups contain customer data and are written readable by the owner only.
- Restore drill done on 2026-12-04: the demo database was dumped and restored into a scratch database; the product counts matched (121 and 121).
