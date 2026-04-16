-- Outfit templates + OOTD binding (PRD v3.0)

create table if not exists public.outfit_templates (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  name text not null default '',
  seasons public.season[] not null default '{}'::public.season[],
  item_ids uuid[] not null default '{}'::uuid[],
  items_signature text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint outfit_templates_season_all_exclusive check (
    not (seasons @> array['All'::public.season] and cardinality(seasons) > 1)
  )
);

create index if not exists outfit_templates_user_id_idx
  on public.outfit_templates (user_id);

create unique index if not exists outfit_templates_user_signature_unique
  on public.outfit_templates (user_id, items_signature)
  where items_signature <> '';

alter table public.outfits
  add column if not exists template_id uuid references public.outfit_templates (id) on delete restrict,
  add column if not exists updated_at timestamptz not null default now();

-- Backfill: reuse one template per (user_id, items_signature), then link outfits.
do $$
declare
  r record;
  tid uuid;
  sig text;
begin
  for r in
    select id, user_id, outfit_date, item_ids
    from public.outfits
    where template_id is null
  loop
    if cardinality(r.item_ids) = 0 then
      sig := '';
    else
      select string_agg(x::text, '|' order by x)
        into sig
      from (select distinct unnest(r.item_ids) as x) s;
    end if;

    select t.id
      into tid
    from public.outfit_templates t
    where t.user_id = r.user_id
      and t.items_signature is not distinct from coalesce(sig, '')
    limit 1;

    if tid is null then
      insert into public.outfit_templates (
        user_id,
        name,
        seasons,
        item_ids,
        items_signature
      )
      values (
        r.user_id,
        '迁移穿搭-' || r.outfit_date::text,
        '{}'::public.season[],
        r.item_ids,
        coalesce(sig, '')
      )
      returning id into tid;
    end if;

    update public.outfits
    set template_id = tid,
        updated_at = now()
    where id = r.id;
  end loop;
end $$;

alter table public.outfits
  alter column template_id set not null;

alter table public.outfit_templates enable row level security;

drop policy if exists "outfit_templates_select_own" on public.outfit_templates;
create policy "outfit_templates_select_own"
on public.outfit_templates
for select
to authenticated
using (user_id = auth.uid());

drop policy if exists "outfit_templates_insert_own" on public.outfit_templates;
create policy "outfit_templates_insert_own"
on public.outfit_templates
for insert
to authenticated
with check (user_id = auth.uid());

drop policy if exists "outfit_templates_update_own" on public.outfit_templates;
create policy "outfit_templates_update_own"
on public.outfit_templates
for update
to authenticated
using (user_id = auth.uid())
with check (user_id = auth.uid());

drop policy if exists "outfit_templates_delete_own" on public.outfit_templates;
create policy "outfit_templates_delete_own"
on public.outfit_templates
for delete
to authenticated
using (user_id = auth.uid());
