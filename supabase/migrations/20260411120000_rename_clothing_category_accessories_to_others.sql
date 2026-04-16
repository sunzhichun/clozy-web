-- Rename enum label: Accessories -> others (align with app; UI label remains 「其它」)
alter type public.clothing_category rename value 'Accessories' to 'others';
