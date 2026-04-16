do $$
begin
  alter type public.color_family add value if not exists '灰' after '白';
exception
  when duplicate_object then null;
end
$$;
