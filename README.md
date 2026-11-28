# BADRYAH — THE JOURNEY

A bilingual (English / Arabic) portfolio platform built around a 3D Earth that flies into a minimal map of
Saudi Arabia. Every experience, project, achievement, skill, location and journey chapter is managed from a
private CMS at `/admin` and stored in Supabase. Nothing on the public site is hard-coded portfolio content.

- **Public site:** `/en/...` and `/ar/...` (Arabic is fully right-to-left)
- **CMS:** `/admin` (single administrator, no public registration)

## Contents

1. [Stack](#stack)
2. [Quick start (local demo mode)](#quick-start-local-demo-mode)
3. [Environment variables](#environment-variables)
4. [Supabase setup](#supabase-setup)
5. [Provisioning the administrator](#provisioning-the-administrator)
6. [Content model and publishing](#content-model-and-publishing)
7. [Testing](#testing)
8. [Deployment (Vercel)](#deployment-vercel)
9. [Pushing to GitHub](#pushing-to-github)
10. [Project structure](#project-structure)
11. [Security notes](#security-notes)
12. [Credits and licences](#credits-and-licences)

## Stack

Next.js 16 (App Router, server actions) · React 19 · TypeScript · Tailwind CSS 4 · Supabase (Postgres, Auth,
Storage) · Three.js with React Three Fiber · GSAP · Framer Motion · next-intl · Zod · React Hook Form ·
Lucide · d3-geo · Vitest + PGlite · Playwright.

## Quick start (local demo mode)

Demo mode lets you run the whole site and CMS **without Supabase**. Data is stored in a local JSON file
(`.demo-data/db.json`) and uploaded files in `.demo-data/files/`. It is refused on Vercel production
deployments, and it is ignored whenever Supabase variables are set.

```bash
npm install
cp .env.example .env.local
# edit .env.local:
#   DEMO_MODE=true
#   DEMO_ADMIN_PASSWORD=choose-a-local-password   (8+ characters)
#   DEMO_SHOWCASE=true    # optional: fictional, clearly labelled entries to preview the map
npm run dev
```

Open <http://localhost:3000> (redirects to `/en`) and <http://localhost:3000/admin> (sign in with the demo
password).

On first start the demo store is seeded with the same placeholder content as `supabase/seed.sql`:

- 9 experience types with example custom fields (all editable or deletable),
- 7 skills (inactive until you turn them on),
- 2 **draft** sample experiences marked "Sample" (`sample-mawqfiplus`, `sample-himayatik`). They are never
  published automatically and have no location or coordinates.

`DEMO_SHOWCASE=true` additionally adds a few published entries labelled "Demo" at city-centre coordinates so
you can see pins, clustering and the guided journey. They are fictional and exist only in your local file.
To start over, stop the server and delete `.demo-data/`.

## Environment variables

| Variable | Where | Required | Purpose |
| --- | --- | --- | --- |
| `NEXT_PUBLIC_SITE_URL` | public | production | Canonical URLs, sitemap, Open Graph. No trailing slash. |
| `NEXT_PUBLIC_SUPABASE_URL` | public | production | Supabase project URL. |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | public | production | Supabase anon (publishable) key. Data is protected by RLS. |
| `MAPBOX_ACCESS_TOKEN` | server | optional | Enables place search in the location editor. Without it, use the map picker or type coordinates. |
| `DEMO_MODE` | server | demo only | `true` enables local demo mode when Supabase is not configured. |
| `DEMO_ADMIN_PASSWORD` | server | demo only | Demo administrator password (8+ characters). |
| `DEMO_SESSION_SECRET` | server | optional | HMAC secret for the demo session cookie. |
| `DEMO_SHOWCASE` | server | optional | Seeds fictional published entries in demo mode. |
| `DEMO_DATA_DIR` | server | optional | Folder for demo data (default `.demo-data`). |

The app **never uses the Supabase service-role key**. Do not add it to `.env.local` or Vercel.

When neither Supabase nor demo mode is configured, the public site renders empty states and the CMS login
explains what is missing. Nothing pretends to work.

## Supabase setup

1. Create a project at <https://supabase.com/dashboard>.
2. Apply the migrations in `supabase/migrations/` in order. Either:
   - **Supabase CLI:** `npx supabase login`, `npx supabase link --project-ref <ref>`, then `npx supabase db push`.
   - **SQL editor:** paste and run `20261127000100_schema.sql`, `20261127000200_rls.sql` and
     `20261127000300_storage.sql`, in that order.
3. Optional: run `supabase/seed.sql` in the SQL editor to add the placeholder types, inactive skills and the
   two draft samples. It is safe to re-run.
4. Copy the project URL and anon key (Project Settings → API) into `.env.local` (or Vercel), remove
   `DEMO_MODE`, and restart.

What the migrations create:

- **Tables:** `admin_users`, `experience_types`, `experience_type_fields` (dynamic fields), `locations`, `skills`,
  `media`, `experiences` (custom values in `custom_data` JSONB), join tables for skills, media and related
  experiences, `achievements`, `achievement_media`, `journey_stops`, `journey_stop_experiences`,
  `site_settings` (singleton) and `audit_logs`.
- **Row Level Security on every table.** Visitors can read only published experiences and achievements, active
  types, skills and journey stops, locations used by published content, and public media. Only the admin
  (`public.is_admin()`) can write anything or read drafts.
- **Database guarantees:** check constraints refuse publishing incomplete bilingual content, triggers keep
  `updated_at`, `published_at` and `submitted_at` correct, and `admin_users` can hold only one row.
- **Storage:** buckets `public-media` (public URLs) and `private-media` (admin-only signed URLs), with only
  the admin allowed to write. Files are limited to JPEG, PNG, WebP, AVIF, GIF (8 MB) and PDF (15 MB). SVG
  uploads are refused.

## Provisioning the administrator

There is no sign-up page. Create the single admin manually:

1. Supabase Dashboard → **Authentication → Providers → Email**: keep Email enabled and **turn off "Allow new
   users to sign up"**.
2. **Authentication → Users → Add user → Create new user** with your email and a strong password
   (tick "Auto confirm user").
3. SQL editor:

   ```sql
   insert into public.admin_users (user_id)
   select id from auth.users where email = 'you@example.com';
   ```

4. Sign in at `/admin/login`.

Any other account that signs in is rejected, because only the user in `admin_users` passes `is_admin()`.
To hand over admin rights, delete the row and insert the new user.

## Content model and publishing

- **Experience types** are dynamic. Each type defines fields (text, long text, number, date, URL, yes/no,
  single choice, multiple choice, file) with required flags, bilingual text, options, min/max and patterns.
  The experience editor renders and validates those fields on the server, so new types never need code.
- **Statuses:** Draft → In review → Published, plus Archived. **Saving never publishes.** Publishing is a
  separate, confirmed action, and it is blocked until the readiness checklist passes: both languages for
  title, summary and description, an active type, required custom fields, and a location with coordinates
  when "Show on map" is on.
- **Editing a published item** updates the live version immediately, and only if it stays publishable.
- Every change revalidates the public pages (tagged cache plus path revalidation), so no redeploy is needed.
- **Locations** are reusable. Coordinates are only ever entered by you: map picker, manual numbers, or
  optional Mapbox search that you confirm. Experiences without coordinates are simply not pinned.
- **Journey** chapters are ordered with drag and drop, or with the keyboard (Space to pick up, arrow keys to
  move) and the move buttons.
- The **preview** (`/admin/experiences/<id>/preview`) shows drafts with the public design, in either language.

Note: in Supabase mode, syncing an experience's skills, media and related links runs as separate statements
after the main row is saved, not as one transaction. If one fails, the editor shows the error and saving again
fixes it.

## Testing

```bash
npm run lint        # ESLint
npm run typecheck   # tsc --noEmit
npm test            # Vitest: unit + integration
npm run test:e2e    # Playwright (builds and starts the app in an isolated demo mode)
npm run check       # lint + typecheck + unit/integration + production build
```

- **Unit tests** (`tests/unit`): custom field definitions and values, entity schemas, publishing transitions
  and readiness, clustering, coordinate conversion, demo session tokens, and English/Arabic message parity.
- **Integration tests** (`tests/integration`): the real SQL migrations run inside PGlite (in-process
  Postgres) with stand-ins for Supabase's `auth` and `storage` schemas. They check RLS for visitors,
  non-admin users and the admin, the single-admin rule, publish constraints, timestamps and storage policies.
  A second suite runs the full content workflow against the demo repository.
- **End-to-end tests** (`tests/e2e`): admin login, creating a type with a custom field, a location and an
  experience, draft not public, preview, publish, appears on the public site and the map, edit, archive, gone.
  Also: visitors can't reach `/admin`, no registration, wrong password, Arabic RTL, language switching, SEO
  endpoints, WebGL fallback, and phone layout. They use `.demo-data-e2e/` and never touch your data. First
  run: `npx playwright install chromium`.

## Deployment (Vercel)

1. Push the repository to GitHub (see below) and import it in Vercel.
2. Set `NEXT_PUBLIC_SITE_URL`, `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY` and, optionally,
   `MAPBOX_ACCESS_TOKEN`. Do **not** set `DEMO_MODE` in production.
3. Supabase → Authentication → URL Configuration: set the Site URL to your domain.
4. `vercel.json` runs the server functions in Singapore (`sin1`), next to the Supabase project
   (`ap-southeast-1`). Every admin page talks to the database several times, so keeping both in the same
   region matters a lot for speed. If your Supabase project is elsewhere, change the region to match.
5. Deploy. Public pages are cached and refreshed on every CMS change. `/admin` is always dynamic and
   `noindex`.

## Pushing to GitHub

The project was created locally with git and has no remote yet:

```bash
# create an empty repository on GitHub first (no README or licence), then:
git remote add origin git@github.com:<you>/badryah.git
git branch -M main
git push -u origin main
```

## Project structure

```text
src/
  app/
    [locale]/            public pages (home, journey, experiences, projects, about, achievements, skills, contact)
    admin/               CMS (login + (cms) route group)
    api/demo-media/      serves uploaded files in demo mode (private files need an admin session)
    sitemap.ts robots.ts
  features/
    world/               globe (R3F), Saudi map (SVG), clustering, guided journey
    experiences/         public cards, detail and custom field display
    admin/               server actions, CMS components
    public/              header, footer, language switcher
  lib/
    data/                repository interface, Supabase + demo implementations, cached public bundle
    validation/          Zod schemas (messages are i18n keys)
    custom-fields/       dynamic field definitions and value validation
    auth/ supabase/ seo/ publishing.ts revalidate.ts env.ts
  messages/              en.json, ar.json
  proxy.ts               locale routing + admin session refresh
supabase/                migrations + seed
tests/                   unit, integration (PGlite), e2e (Playwright)
scripts/prepare-assets.mjs   regenerates Earth textures and Saudi geometry
```

## Security notes

- Every server action re-checks the admin session (`requireAdmin`) and re-validates input with Zod. The
  proxy redirect is a convenience, not the security boundary.
- RLS enforces the same rules in the database, so the anon key can't read drafts or write anything.
- Uploaded files are checked by content (magic bytes), not by extension.
- Security headers (`X-Frame-Options`, `nosniff`, `Referrer-Policy`, `Permissions-Policy`) are set in
  `next.config.ts`. Admin responses carry `X-Robots-Tag: noindex`.
- Demo mode is for local use only and is disabled on Vercel production.

## Credits and licences

- Earth textures: NASA Visible Earth "Blue Marble" and "Earth at Night" (public domain), via the
  `three-globe` package. Regenerate with `npm run assets`.
- Country outlines: Natural Earth (public domain), via `world-atlas`.
- Fonts: Space Grotesk, Inter and IBM Plex Sans Arabic (SIL Open Font License), self-hosted via Fontsource.
