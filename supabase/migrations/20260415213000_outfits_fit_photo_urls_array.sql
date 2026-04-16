-- OOTD fit photos (multi-image) support, keep single-url backward compatibility

alter table public.outfits
  add column if not exists fit_photo_urls text[] not null default '{}'::text[];

update public.outfits
set fit_photo_urls = array[fit_photo_url]
where fit_photo_url is not null
  and cardinality(fit_photo_urls) = 0;
