# Clozy Chat Context

This file keeps a stable context for future chats in this workspace.

## Product positioning

- Clozy is a mobile-first virtual wardrobe PWA.
- User can manage clothing items, try outfits on a 2D avatar, and record OOTD on calendar.

## MVP boundaries

- Keep anonymous auth (Supabase) as default user system.
- Use preset avatar assets (no AI avatar generation in MVP).
- Use manual clothing metadata input (no auto-tagging in MVP).
- Use rule-based fitting slots and layering (no AI alignment in MVP).

## Current baseline in repo

- Scaffold and PWA base are present.
- Supabase helper clients and migration are present.
- Anonymous auth API route is present.
- Fitting/Wardrobe/Calendar core user flows are pending.

## Suggested startup prompt

When a new chat starts in this project, user can say:

"Continue Clozy MVP development from current state. First, summarize current progress and propose the next smallest deliverable."
