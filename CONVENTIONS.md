# Engineering Conventions: Hafsa - The Marketer

Rules every change follows. Based on the HackSoft Django Styleguide, PEP 8 / PEP 257, the Next.js App Router
docs and the Airbnb / Google TypeScript guides.

## 1. Architecture: modular, layered, no mixing

The repo is a monorepo:

```
backend/    Django + DRF API (Python)
frontend/   Next.js storefront and admin (TypeScript)
```

### Backend: one app per business domain, strict layers

```
backend/apps/<domain>/
  models/          Data and DB constraints ONLY. No business logic, no HTTP.
  selectors.py     READ queries (return querysets / objects). No writes.
  services.py      WRITE logic and use cases (the "controller" layer). Own the transactions.
  serializers.py   Input validation and output shape. No business logic.
  views.py         Thin HTTP layer: parse request -> call selector/service -> return response.
  urls.py          Routes for the domain.
  filters.py       django-filter classes.
  permissions.py   Access rules.
  tasks.py         Celery tasks (call services; contain no logic of their own).
  admin.py         Django admin registration.
  exceptions.py    Domain-specific errors.
  tests/           test_models.py, test_selectors.py, test_services.py, test_views.py
```

Dependency direction (never reverse): `views -> services / selectors -> models`.

- A view never queries the database directly and never contains business rules.
- A model never imports from services, selectors or views.
- A service never imports from views or serializers.
- One domain talks to another only through the other domain's `services` / `selectors` (public API), never by
  reaching into its models directly for writes.
- Cross-cutting code lives in `apps/core` (base models, pagination, exceptions, permissions, utilities).

Domains: `core`, `accounts`, `catalog`, `inventory`, `cart`, `orders`, `payments`, `shipping`, `coupons`, `content`,
`notifications`, `search`.

### Frontend: feature modules

```
frontend/src/
  app/            Routes, layouts, loading/error boundaries ONLY (thin).
  features/<x>/   components/, hooks/, api/, types.ts, utils.ts  (one folder per feature)
  components/ui/  Shared, presentational building blocks.
  lib/            API client, formatting, constants, config.
```

- Server Components by default; add `"use client"` only where interaction needs it.
- Data fetching lives in `features/*/api`, never inline in components.
- Components render; hooks hold state logic; `api` talks to the backend. No mixing.

## 2. Naming

| Thing | Convention | Example |
| --- | --- | --- |
| Python module / package / folder | `snake_case` | `order_items.py` |
| Python class | `PascalCase` | `ProductVariant` |
| Python function / variable | `snake_case`, verb for functions | `reserve_stock()` |
| Constant | `UPPER_SNAKE_CASE` | `RESERVATION_TTL_MINUTES` |
| Service function | `<verb>_<noun>` | `create_order`, `cancel_order` |
| Selector function | `get_<noun>` / `list_<noun>` | `list_products_for_category` |
| Serializer | `<Noun><Purpose>Serializer` | `ProductDetailSerializer` |
| DB table / column | `snake_case`, plural table via Django default | `catalog_product` |
| TS component file | `PascalCase.tsx` | `ProductCard.tsx` |
| TS hook | `useCamelCase` | `useCart` |
| TS util / non-component file | `kebab-case.ts` | `format-price.ts` |
| TS type / interface | `PascalCase`, no `I` prefix | `ProductSummary` |
| TS variable / function | `camelCase` | `getProductBySlug` |
| Route folder (Next.js) | `kebab-case` | `app/collections/[slug]` |
| URL (API) | plural nouns, `kebab-case`, versioned | `/api/v1/product-categories/` |
| Git branch | `feature/<short-name>`, `fix/<short-name>` | `feature/catalog-api` |
| Commit | Conventional Commits | `feat(catalog): add product list endpoint` |

Names say what a thing is or does. No abbreviations (`qty`, `tmp`, `data2`), no generic names (`utils.py` dumping
ground, `helpers`, `manager`).

## 3. Backend rules

- Django ORM is the only data layer. Use `select_related` / `prefetch_related`; no N+1 queries.
- Money is stored as integer minor units plus an ISO currency code. Never floats.
- Stock changes happen only inside `services` in `transaction.atomic()` with `select_for_update()`.
- Every external call (payments, courier, SMS) sits behind an adapter interface in the domain's `services` layer.
- Type hints on all public functions. Docstrings on services and selectors (what, not how).
- Public IDs in URLs are slugs or UUIDs, never raw sequential IDs for customer data (orders).
- Settings come from environment variables (`django-environ`); no secrets in code.
- Lint and format with `ruff`; tests with `pytest`. A change is not done until tests and lint pass.
- Migrations are committed, reviewed, and never edited after merge.

## 4. Frontend rules

- TypeScript `strict` mode; no `any` (use `unknown` and narrow).
- Accessibility: semantic HTML, labelled controls, keyboard support, AA contrast.
- Images through `next/image`; fonts through `next/font`; no layout shift.
- Styling via Tailwind v4. Design tokens (the cream palette, fonts, radii) are defined once in the `@theme` block of
  `src/app/globals.css`; components use the generated utilities (`bg-surface`, `text-ink`) and never raw hex values.
- Public catalog data is fetched with `use cache` + `cacheLife` + `cacheTag`; per-user data streams behind `<Suspense>`.
- Tailwind runs through `@tailwindcss/postcss` (the experimental Turbopack loader breaks `next/font`).
- Forms validate on both client and server; the server is the source of truth.
- Lint with ESLint, format with Prettier; `pnpm lint` and `pnpm build` must pass.

## 5. Workflow

- Work on `dev` (or `feature/*` branches merged into `dev`); never commit to `main` directly.
- Small, focused commits using Conventional Commits.
- Each phase ends with: tests passing, lint clean, a short note of what was built and how it was verified.
