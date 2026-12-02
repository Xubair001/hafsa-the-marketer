# Hafsa - The Marketer

[![CI](https://github.com/Xubair001/hafsa-the-marketer/actions/workflows/ci.yml/badge.svg?branch=dev)](https://github.com/Xubair001/hafsa-the-marketer/actions/workflows/ci.yml)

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

## Automated checks (GitHub Actions)

Every push to `main` or `dev`, and every pull request into them, runs [`.github/workflows/ci.yml`](.github/workflows/ci.yml).
See the results on the repository's **Actions** tab; a red cross on a commit or pull request means something needs fixing.

| Job | What it proves |
| --- | --- |
| **API** | Code style (ruff), no model change is missing its migration, production settings pass Django's security checks, the API documentation is complete, and all API tests pass against a real PostgreSQL and Redis |
| **Website** | TypeScript types and lint are clean |
| **Browser tests** (desktop and phone, in parallel) | The production build of the website, talking to a real API and database, passes every browser test: shopping, checkout, accounts, admin, search, wishlist, contact, and the crawler that checks no link leads to a 404 |

The browser jobs only start once the API and website jobs pass. If a browser test fails, download the **browser-desktop-report** or **browser-phone-report** file from the run: it holds the HTML report, screenshots, traces and the API and website logs.

Run the same checks yourself before pushing: the commands under "Tests and checks" above are exactly what CI runs.

Dependency updates arrive as pull requests from Dependabot ([`.github/dependabot.yml`](.github/dependabot.yml)); CI tells you whether each one is safe to merge.

### Recommended repository settings (done once, in GitHub)

1. **Settings > Branches > Add rule** for `main`: require a pull request, and require the status checks **API**, **Website** and **Browser tests (desktop)** / **(phone)** to pass before merging.
2. **Settings > Actions > General**: keep "Workflow permissions" on read-only.

## Preview site (GitHub Pages)

[`.github/workflows/pages.yml`](.github/workflows/pages.yml) publishes a read-only copy of the shop to GitHub Pages **every time `dev` changes** (and on demand from the Actions tab).
Open it at `https://<owner>.github.io/<repository>/`; the exact address is shown on the finished run.

GitHub Pages hosts static files only, so the workflow builds the demo shop, saves every page as a file (`frontend/scripts/preview/snapshot.mjs`) and uploads that.
You can browse categories, scroll the lists and open every piece. The bag, checkout, accounts, search, filters and admin need the live servers, so the preview switches them off and says so.

One-time setup in GitHub: **Settings > Pages > Source: GitHub Actions**, and under **Settings > Environments > github-pages** allow the `dev` branch to deploy.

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
