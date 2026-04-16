-- Outfit template soft-delete + active-only signature uniqueness (PRD v3.1)

alter table public.outfit_templates
  add column if not exists deleted_at timestamptz;

drop index if exists outfit_templates_user_signature_unique;

create unique index if not exists outfit_templates_user_signature_unique
  on public.outfit_templates (user_id, items_signature)
  where deleted_at is null and items_signature <> '';
