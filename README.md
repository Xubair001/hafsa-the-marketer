# Hafsa - The Marketer

Online fashion store with a staff admin dashboard.

- **Shop:** browse categories, product pages with sizes and live stock, shopping bag, checkout with cash on delivery, order confirmation, customer accounts.
- **Admin** (`/admin`, staff only): dashboard, order processing, products with photo upload, sizes, prices and stock, categories.

| Part | Technology |
| --- | --- |
| Website | Next.js 16 (Cache Components), TypeScript, Tailwind CSS 4 |
| API | Django 5.2 + Django REST Framework, Celery |
| Database | PostgreSQL 16, Redis 7 |
| Tests | pytest (API), Playwright (browser) |

See [CONVENTIONS.md](CONVENTIONS.md) for how the code is organised and named.

## Run it locally

You need: Docker, Node.js 20+, pnpm, Python 3.12+, and Google Chrome (browser tests).

```bash
# 1. Database and cache (ports are offset so they do not clash with other projects)
docker compose up -d                       # Postgres on 5442, Redis on 6389

# 2. API  (http://localhost:8010, API docs at /api/docs/)
cd backend
python3 -m venv .venv && . .venv/bin/activate
pip install -r requirements/dev.txt
cp .env.example .env                       # then set DJANGO_SECRET_KEY and REVALIDATE_SECRET
python manage.py migrate
python manage.py seed_demo_catalog         # demo categories, products, stock, placeholder photos
python manage.py ensure_dev_staff --email you@example.com --password "choose-a-password"
python manage.py runserver 8010

# 3. Website  (http://localhost:3010)
cd frontend
pnpm install
cp .env.example .env.local                 # REVALIDATE_SECRET must match the API's
pnpm dev
```

Sign in at <http://localhost:3010/login> with the staff account, then open `/admin`.

`seed_demo_catalog`, `ensure_dev_staff` and the test cleanup commands refuse to run unless `DJANGO_DEBUG=true`.

## Tests and checks

```bash
# API
cd backend && . .venv/bin/activate
ruff check . && ruff format --check . && pytest

# Website (needs the API and website running, see above)
cd frontend
pnpm exec tsc --noEmit && pnpm exec eslint
pnpm exec playwright test                  # desktop and phone sizes
pnpm build                                 # production build
```

Browser tests prepare the dev database first (test staff login, remove leftovers, restock demo stock).

## How the pieces fit

- The website calls the API through its own address (`/api/v1/...`), so login cookies stay first-party.
- Public pages are cached. When stock, prices or catalog data change, the API asks the website to refresh just that page (`/api/revalidate`, protected by `REVALIDATE_SECRET`).
- Placing an order is one all-or-nothing transaction: stock is reserved line by line, and if anything is short nothing is kept.
- Every stock change is logged with who made it. Cancelled or returned orders put their stock back exactly once.

## Before going live

- Set strong, unique `DJANGO_SECRET_KEY` and `REVALIDATE_SECRET`; use `config.settings.prod`.
- Set `API_NUM_PROXIES` to the number of proxies in front of the API so rate limits see real customer addresses.
- Use real object storage (for example Cloudflare R2) for uploaded photos and a public image hostname in `next.config.ts`.
- Run a Celery worker and Celery beat (order emails, expired stock reservations).
- Remove the demo catalog and any development staff accounts.
