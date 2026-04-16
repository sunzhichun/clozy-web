-- Convert clothing_items.color from free text to enum color_family
do $$ begin
  create type public.color_family as enum ('黑','白','红','咖','黄','绿','蓝','紫','其它');
exception
  when duplicate_object then null;
end $$;

alter table public.clothing_items
  alter column color drop default;

alter table public.clothing_items
  alter column color type public.color_family
  using (
    case
      when color in ('黑', 'black', 'Black') then '黑'::public.color_family
      when color in ('白', 'white', 'White') then '白'::public.color_family
      when color in ('红', 'red', 'Red') then '红'::public.color_family
      when color in ('咖', '棕', 'brown', 'Brown') then '咖'::public.color_family
      when color in ('黄', 'yellow', 'Yellow') then '黄'::public.color_family
      when color in ('绿', 'green', 'Green') then '绿'::public.color_family
      when color in ('蓝', 'blue', 'Blue') then '蓝'::public.color_family
      when color in ('紫', 'purple', 'Purple') then '紫'::public.color_family
      else '其它'::public.color_family
    end
  );

alter table public.clothing_items
  alter column color set default '其它'::public.color_family;

