# Supabase setup (Clozy MVP)

## 1) Create a Supabase project

In the Supabase dashboard, create a project and locate:

- Project URL
- `anon` public key

## 2) Configure local environment

Copy `clozy-web/.env.local.example` to `clozy-web/.env.local` and fill values:

- `NEXT_PUBLIC_SUPABASE_URL`
- `NEXT_PUBLIC_SUPABASE_ANON_KEY`

## 3) Enable Anonymous Sign-Ins

In Supabase dashboard:

Authentication → Providers → **Anonymous** → enable.

This matches PRD decision: **anonymous user sessions**.

## 4) Apply database schema + RLS

Run the SQL migration files **in order** (Supabase SQL editor or CLI):

1. `clozy-web/supabase/migrations/20260407120000_init.sql`
2. `clozy-web/supabase/migrations/20260415180000_outfit_templates.sql` — adds `outfit_templates`, `outfits.template_id` (OOTD 必绑模板，PRD v3.0)，并回填已有 `outfits` 行。

**`20260407120000_init.sql` creates:**

- `public.profiles`
- `public.clothing_items` (soft delete via `deleted_at`)
- `public.outfits` (`unique (user_id, outfit_date)`)
- RLS policies for authenticated users (including anonymous users once signed in)
- Storage bucket `clothing` + object policies scoped to `/<user_id>/...` paths

**`20260415180000_outfit_templates.sql` adds:**

- `public.outfit_templates`（名称、季节、单品集合、签名去重）
- `public.outfits.template_id`（必填，外键指向模板）

## 5) Storage upload path convention

Upload objects to bucket `clothing` using keys like:

`<USER_UUID>/<ITEM_UUID>.png`

This matches the storage policies in the migration.

## 6) Bootstrap anonymous session (dev helper)

The app includes a route:

- `POST /api/auth/anonymous`

Call once after env vars are configured to ensure a session cookie exists.

## 7) Session refresh (Next.js)

The repo uses `proxy.ts` (Next.js 16 “proxy” convention) to refresh the Supabase session cookie on navigations.
