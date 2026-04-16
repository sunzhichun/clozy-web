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
