## Clozy Web (MVP scaffold)

This folder is the **Next.js + TypeScript** app for Clozy (PWA).

### Prereqs

- Node.js (LTS recommended)

### Dev

```bash
npm install
npm run dev
```

Open `http://localhost:3000`.

### Supabase (step 2)

1. Copy `.env.local.example` → `.env.local` and fill in Supabase URL + anon key.
2. Enable **Anonymous** sign-ins in the Supabase dashboard.
3. Run the SQL in `supabase/migrations/20260407120000_init.sql`.

Details: `docs/supabase.md`.

### PWA notes

- Web app manifest is defined in `app/manifest.ts`.
- Service worker generation is enabled via `@ducanh2912/next-pwa` in `next.config.ts` (disabled in `development`).

### Icons

Placeholder icons are generated into:

- `public/icons/icon-192.png`
- `public/icons/icon-512.png`
- `public/apple-touch-icon.png`

Regenerate:

```bash
npm run gen:icons
```

### Repo layout (step 1)

- `app/` — Next.js App Router routes + global styles
- `components/` — shared UI components
- `features/` — feature modules (fitting/wardrobe/calendar)
- `lib/` — clients/helpers (Supabase, etc.)
- `types/` — shared TypeScript types
- `supabase/migrations/` — SQL migrations for schema + RLS

### Product docs

Product requirements live next to this folder at `D:\AI\Clozy\Clozy-PRD-MVP-v2.md`.

### GitHub + Vercel release SOP (beginner friendly)

Use this flow for every code change so version control and deployment stay stable.

#### 0) Start in project root

Make sure terminal path is `D:\AI\Clozy\clozy-web`.

#### 1) Sync latest `main`

```bash
git checkout main
git pull origin main
```

#### 2) Create a feature branch

```bash
git checkout -b fix/your-change-name
```

Branch naming tips:
- `feat/...` for new feature
- `fix/...` for bug fix
- `docs/...` for docs-only changes

#### 3) Implement and test locally

At minimum, verify:
- app opens locally
- your changed flow works
- no obvious console/runtime errors
- check both mobile and desktop simulator views

#### 4) Commit your changes

```bash
git status
git add .
git commit -m "fix: short description of your change"
```

#### 5) Push branch to GitHub

```bash
git push -u origin fix/your-change-name
```

#### 6) Open Pull Request on GitHub

- Base branch: `main`
- Compare branch: your feature branch
- Review changed files before merging

#### 7) Validate Vercel preview deployment

After PR is created, Vercel generates a preview URL automatically.
Test key flows in preview before merge (onboarding, wardrobe, fitting, calendar).

#### 8) Merge PR to `main` (production release)

After preview checks pass, merge the PR. Vercel will auto-deploy production from `main`.

#### 9) Post-release smoke check (3-5 min)

Quickly verify production:
- app opens and anonymous entry works
- this release's feature is live
- no obvious regressions

#### 10) Optional local cleanup

```bash
git checkout main
git pull origin main
git branch -d fix/your-change-name
```

### Important file rules for this project

- Never commit: `.env.local`, `.next/`, local caches/logs
- Must commit when used by product: `public/starter/*` preset assets
- Keep `.env.local.example` updated with variable names only (no real secrets)

If you add a new env var:
1. add it to local `.env.local`
2. add the same key/value in Vercel project settings
3. add key (empty value) to `.env.local.example`
