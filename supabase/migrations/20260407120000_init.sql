-- Clozy MVP schema + RLS (Supabase / Postgres)
-- Apply in Supabase SQL editor or via supabase CLI migrations.

-- Extensions
create extension if not exists "pgcrypto";

-- Enums
do $$ begin
  create type public.clothing_category as enum (
    'Tops',
    'Bottoms',
    'Outerwear',
    'Shoes',
    'Dresses',
    'others'
  );
exception
  when duplicate_object then null;
end $$;

do $$ begin
  create type public.season as enum (
    'Spring',
    'Summer',
    'Autumn',
    'Winter',
    'All'
  );
exception
  when duplicate_object then null;
end $$;

do $$ begin
  create type public.color_family as enum (
    '黑',
    '白',
    '红',
    '咖',
    '黄',
    '绿',
    '蓝',
    '紫',
    '其它'
  );
exception
  when duplicate_object then null;
end $$;

-- Profiles
create table if not exists public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  avatar_url text,
  height_cm integer,
  weight_kg integer,
  created_at timestamptz not null default now()
);

alter table public.profiles enable row level security;

drop policy if exists "profiles_select_own" on public.profiles;
create policy "profiles_select_own"
on public.profiles
for select
to authenticated
using (id = auth.uid());

drop policy if exists "profiles_insert_own" on public.profiles;
create policy "profiles_insert_own"
on public.profiles
for insert
to authenticated
with check (id = auth.uid());

drop policy if exists "profiles_update_own" on public.profiles;
create policy "profiles_update_own"
on public.profiles
for update
to authenticated
using (id = auth.uid())
with check (id = auth.uid());

-- Clothing items
create table if not exists public.clothing_items (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  image_url text not null,
  name text not null default '',
  category public.clothing_category not null,
  sub_category text not null default '',
  seasons public.season[] not null default '{}'::public.season[],
  color public.color_family not null default '其它',
  custom_tags text[] not null default '{}'::text[],
  wearing_count integer not null default 0,
  deleted_at timestamptz,
  created_at timestamptz not null default now(),
  constraint clothing_items_wearing_count_non_negative check (wearing_count >= 0),
  constraint clothing_items_season_all_exclusive check (
    not (seasons @> array['All'::public.season] and cardinality(seasons) > 1)
  )
);

create index if not exists clothing_items_user_id_idx on public.clothing_items (user_id);
create index if not exists clothing_items_deleted_at_idx on public.clothing_items (deleted_at);

alter table public.clothing_items enable row level security;

drop policy if exists "clothing_items_select_own" on public.clothing_items;
create policy "clothing_items_select_own"
on public.clothing_items
for select
to authenticated
using (user_id = auth.uid());

drop policy if exists "clothing_items_insert_own" on public.clothing_items;
create policy "clothing_items_insert_own"
on public.clothing_items
for insert
to authenticated
with check (user_id = auth.uid());

drop policy if exists "clothing_items_update_own" on public.clothing_items;
create policy "clothing_items_update_own"
on public.clothing_items
for update
to authenticated
using (user_id = auth.uid())
with check (user_id = auth.uid());

drop policy if exists "clothing_items_delete_own" on public.clothing_items;
create policy "clothing_items_delete_own"
on public.clothing_items
for delete
to authenticated
using (user_id = auth.uid());

-- Outfits
create table if not exists public.outfits (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  outfit_date date not null,
  item_ids uuid[] not null default '{}'::uuid[],
  created_at timestamptz not null default now(),
  constraint outfits_user_date_unique unique (user_id, outfit_date)
);

create index if not exists outfits_user_id_idx on public.outfits (user_id);
create index if not exists outfits_outfit_date_idx on public.outfits (outfit_date);

alter table public.outfits enable row level security;

drop policy if exists "outfits_select_own" on public.outfits;
create policy "outfits_select_own"
on public.outfits
for select
to authenticated
using (user_id = auth.uid());

drop policy if exists "outfits_insert_own" on public.outfits;
create policy "outfits_insert_own"
on public.outfits
for insert
to authenticated
with check (user_id = auth.uid());

drop policy if exists "outfits_update_own" on public.outfits;
create policy "outfits_update_own"
on public.outfits
for update
to authenticated
using (user_id = auth.uid())
with check (user_id = auth.uid());

drop policy if exists "outfits_delete_own" on public.outfits;
create policy "outfits_delete_own"
on public.outfits
for delete
to authenticated
using (user_id = auth.uid());

-- Auto-create profile row for new users (including anonymous users)
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id)
  values (new.id)
  on conflict (id) do nothing;

  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
after insert on auth.users
for each row execute function public.handle_new_user();

-- Storage bucket for clothing PNGs (create via SQL)
insert into storage.buckets (id, name, public)
values ('clothing', 'clothing', true)
on conflict (id) do nothing;

-- Storage policies: users can only manage files under their user id prefix
drop policy if exists "clothing_storage_select_own" on storage.objects;
create policy "clothing_storage_select_own"
on storage.objects
for select
to authenticated
using (
  bucket_id = 'clothing'
  and name like (auth.uid()::text || '/%')
);

drop policy if exists "clothing_storage_insert_own" on storage.objects;
create policy "clothing_storage_insert_own"
on storage.objects
for insert
to authenticated
with check (
  bucket_id = 'clothing'
  and name like (auth.uid()::text || '/%')
);

drop policy if exists "clothing_storage_update_own" on storage.objects;
create policy "clothing_storage_update_own"
on storage.objects
for update
to authenticated
using (
  bucket_id = 'clothing'
  and name like (auth.uid()::text || '/%')
)
with check (
  bucket_id = 'clothing'
  and name like (auth.uid()::text || '/%')
);

drop policy if exists "clothing_storage_delete_own" on storage.objects;
create policy "clothing_storage_delete_own"
on storage.objects
for delete
to authenticated
using (
  bucket_id = 'clothing'
  and name like (auth.uid()::text || '/%')
);
