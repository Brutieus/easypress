# Easy Press

Heat-press recipe vault for **sublimation** and **DTF** shops.

**Heat pressing made easy. The right setting every time.**

## Features

- Company accounts, invite codes, roles (owner / member / viewer)
- Private recipes + company libraries
- Temps, times, pressure, peel, pre-press / second press, media
- °F / °C toggle, PWA-ready UI

## Stack

| Layer | Local (default) | Production |
|-------|-----------------|------------|
| App | Next.js (App Router) | Vercel / any Node host |
| Database | **SQLite** (`data/presslog.db`) | **PostgreSQL** via `DATABASE_URL` |
| Uploads | **Local disk** (`data/uploads`) | **Cloudflare R2** (S3 API) |

Driver selection is automatic from environment variables.

## Quick start (local)

```bash
cd presslog
cp .env.example .env.local
# AUTH_SECRET is enough for local; leave DATABASE_URL empty for SQLite
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

Local data:

- `data/presslog.db` — SQLite
- `data/uploads/` — media files

## Environment

See **`.env.example`** for the full list.

| Variable | Purpose |
|----------|---------|
| `AUTH_SECRET` | Session cookie signing (**required in production**) |
| `DATABASE_URL` | If set → Postgres; if empty → SQLite |
| `DB_DRIVER` | Optional override: `sqlite` \| `postgres` |
| `STORAGE_DRIVER` | `local` \| `r2` (default: local unless R2 bucket set) |
| `R2_ACCOUNT_ID` / `R2_ACCESS_KEY_ID` / `R2_SECRET_ACCESS_KEY` / `R2_BUCKET` | Cloudflare R2 |
| `R2_PUBLIC_URL` | Optional public CDN base |
| `APP_URL` | Public site URL |

## Production (Vercel + Neon + R2)

1. Create a **Postgres** database (Neon recommended for serverless).
2. Create an **R2** bucket + API token (Object Read & Write).
3. Generate Postgres schema:

```bash
# With DATABASE_URL set in the shell:
npx drizzle-kit generate
npx drizzle-kit push
# or: npm run db:migrate
```

4. In Vercel project settings, set:

```
AUTH_SECRET=...
DATABASE_URL=postgresql://...
DB_DRIVER=postgres
STORAGE_DRIVER=r2
R2_ACCOUNT_ID=...
R2_ACCESS_KEY_ID=...
R2_SECRET_ACCESS_KEY=...
R2_BUCKET=...
APP_URL=https://your-domain.vercel.app
```

> **Note:** Postgres schema + connection are in place (`schema.pg.ts`, dual `getDb()`).  
> Most query helpers still use the SQLite sync API (`.get()` / `.run()`).  
> Dual-driver helpers live in `src/lib/db/ops.ts` (`qOne` / `qMany` / `qExec`) for migrating remaining queries.  
> Local SQLite + local/R2 storage is fully supported today.

5. Deploy. Do **not** rely on the `data/` folder on Vercel (ephemeral disk).

### Uploads on Vercel

With `STORAGE_DRIVER=r2`, the browser uploads **directly to R2** (presigned URL), avoiding serverless body size limits. Local mode still posts files through `/api/recipes/[id]/media`.

## Scripts

| Command | Description |
|---------|-------------|
| `npm run dev` | Development server |
| `npm run build` / `npm start` | Production build & serve |
| `npm run db:generate` | Generate Drizzle migrations (uses `DATABASE_URL` if set) |
| `npm run db:migrate` | Apply Postgres migrations when `DATABASE_URL` is set |
| `npm run db:push` | Push schema to DB (drizzle-kit push) |
| `npm run icons` | Regenerate PWA icons |

## Multi-tenant

All company data is scoped by `organization_id`. Private recipes use `organization_id = null` and are only visible to the creator. That model is unchanged across SQLite and Postgres.

## Architecture notes

- **DB:** `src/lib/db/index.ts` picks SQLite or Postgres from env; SQLite auto-migrates on boot for local DX.
- **Storage:** `src/lib/storage/*` — `local` filesystem or R2.
- **Schema:** `schema.ts` (SQLite) + `schema.pg.ts` (Postgres); runtime proxy selects the active dialect tables.
